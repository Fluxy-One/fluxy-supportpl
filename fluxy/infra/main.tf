# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

locals {
  apis = [
    "aiplatform.googleapis.com",
    "artifactregistry.googleapis.com",
    "cloudbuild.googleapis.com",
    "cloudresourcemanager.googleapis.com",
    "cloudscheduler.googleapis.com",
    "iam.googleapis.com",
    "run.googleapis.com",
    "secretmanager.googleapis.com",
    "sqladmin.googleapis.com",
  ]
}

resource "google_project_service" "api" {
  for_each = toset(local.apis)

  service            = each.value
  disable_on_destroy = false
}

# Identity of the running service and of the init job.
resource "google_service_account" "run" {
  account_id   = "support-run"
  display_name = "Fluxy Support runtime"

  depends_on = [google_project_service.api]
}

resource "google_project_iam_member" "run_cloudsql" {
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = google_service_account.run.member
}

# The assistant asks a model hosted in this project and region; no key leaves the project.
resource "google_project_iam_member" "run_model" {
  project = var.project_id
  role    = "roles/aiplatform.user"
  member  = google_service_account.run.member

  depends_on = [google_project_service.api]
}
