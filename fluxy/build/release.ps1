# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# Release or roll back the application in one command.
#
#   ./fluxy/build/release.ps1                  build main's latest commit (if not built yet) and roll it out
#   ./fluxy/build/release.ps1 -Commit <sha>    the same for a given commit
#   ./fluxy/build/release.ps1 -Rollback        go back to the upstream Zammad image
#
# Run from the repository root on the operator machine (gcloud and terraform signed in).
# Project and region are read from fluxy/infra/terraform.tfvars, which is never committed.
# The plan is shown and applied as shown; anything beyond an image change on the
# application service and its init job stops the release before apply.

[CmdletBinding()]
param(
  [string]$Commit,
  [switch]$Rollback
)

# Native tools write progress to stderr; failures are caught by exit codes, not by stream type.
$ErrorActionPreference = 'Continue'
$repoUrl = 'https://github.com/Fluxy-One/fluxy-supportpl'
$infra = Join-Path $PSScriptRoot '..\infra'
$tfvars = Join-Path $infra 'terraform.tfvars'
$allowed = @('google_cloud_run_v2_service.support', 'google_cloud_run_v2_job.init')

function Read-TfVar([string]$name, [string]$default) {
  $line = Select-String -Path $tfvars -Pattern "^\s*$name\s*=\s*`"([^`"]*)`"" | Select-Object -First 1
  if (-not $line -and $PSBoundParameters.ContainsKey('default')) { return $default }
  if (-not $line) { throw "$name is missing in terraform.tfvars" }
  $line.Matches[0].Groups[1].Value
}

function Set-ImageTag([string]$tag) {
  $text = [IO.File]::ReadAllText($tfvars)
  if ($text -match '(?m)^\s*zammad_own_image_tag\s*=') {
    $text = $text -replace '(?m)^(\s*zammad_own_image_tag\s*=\s*)"[^"]*"', "`$1`"$tag`""
  } else {
    $text = $text.TrimEnd() + "`nzammad_own_image_tag = `"$tag`"`n"
  }
  [IO.File]::WriteAllText($tfvars, $text)
}

$project = Read-TfVar 'project_id'
$region = Read-TfVar 'region' 'europe-west1'
$previous = ''
$previous = Read-TfVar 'zammad_own_image_tag' ''

if ($Rollback) {
  $tag = ''
  Write-Host "Rolling back to the upstream image (was: '$previous')."
} else {
  if (-not $Commit) {
    $Commit = ((git ls-remote $repoUrl refs/heads/main) -split '\s+')[0]
  }
  if ($Commit -notmatch '^[0-9a-f]{40}$') { throw "Need a full 40-character commit, got '$Commit'." }
  $tag = $Commit.Substring(0, 12)
  $image = "$region-docker.pkg.dev/$project/images/zammad:$tag"

  gcloud artifacts docker images describe $image --project $project --format='value(image_summary.digest)' 2>&1 | Out-Null
  if ($LASTEXITCODE -eq 0) {
    Write-Host "Image $tag is already built."
  } else {
    Write-Host "Building $tag from $repoUrl (about 7 minutes)."
    $started = Get-Date
    gcloud builds submit $repoUrl --git-source-revision=$Commit `
      "--config=$(Join-Path $PSScriptRoot 'zammad.cloudbuild.yaml')" `
      "--substitutions=_IMAGE=$image,_SHA=$Commit,_CACHE=$region-docker.pkg.dev/$project/images/zammad-build-cache:main" `
      --project $project --region $region --suppress-logs 2>&1 | Out-Host
    if ($LASTEXITCODE -ne 0) { throw 'Build failed; nothing was rolled out.' }
    Write-Host ("Built in {0:mm\:ss}." -f ((Get-Date) - $started))
  }
}

Set-ImageTag $tag
$env:GOOGLE_OAUTH_ACCESS_TOKEN = (gcloud auth print-access-token)
Push-Location $infra
try {
  # Quoted: Windows PowerShell splits an unquoted -out=name.ext at the dot.
  terraform plan -no-color '-out=release.tfplan' | Out-Host
  if ($LASTEXITCODE -ne 0) { Set-ImageTag $previous; throw 'terraform plan failed; terraform.tfvars restored, nothing applied.' }

  $changes = (terraform show -json 'release.tfplan' | ConvertFrom-Json).resource_changes |
    Where-Object { -not ($_.change.actions.Count -eq 1 -and $_.change.actions[0] -eq 'no-op') }
  $unexpected = $changes | Where-Object {
    ($allowed -notcontains $_.address) -or ($_.change.actions -join ',') -ne 'update'
  }
  if ($unexpected) {
    Set-ImageTag $previous
    throw ("The plan changes more than the image: " + (($unexpected | ForEach-Object { "$($_.address) [$($_.change.actions -join ',')]" }) -join '; ') + ". Nothing applied.")
  }
  if (-not $changes) { Write-Host 'Already live; nothing to apply.'; return }

  terraform apply -no-color 'release.tfplan' | Out-Host
  if ($LASTEXITCODE -ne 0) { throw 'terraform apply failed; check the service revision.' }

  terraform plan -no-color -detailed-exitcode | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'A second plan is not empty after apply.' }
  Write-Host "Live: $(if ($tag) { $tag } else { 'upstream image' }). Second plan: no changes."
} finally {
  Remove-Item -ErrorAction SilentlyContinue release.tfplan
  Pop-Location
}
