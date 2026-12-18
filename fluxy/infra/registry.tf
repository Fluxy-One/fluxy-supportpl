# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# Cloud Run pulls images only from Artifact Registry and Docker Hub.
# A remote repository caches the upstream image inside the project.
# The Docker Hub cache is not used since the first version runs one container; kept until the next revision.

resource "google_artifact_registry_repository" "ghcr" {
  location      = var.region
  repository_id = "ghcr"
  description   = "Cache of ghcr.io"
  format        = "DOCKER"
  mode          = "REMOTE_REPOSITORY"

  remote_repository_config {
    description = "GitHub Container Registry"
    common_repository {
      uri = "https://ghcr.io"
    }
  }

  cleanup_policies {
    id     = "delete-old"
    action = "DELETE"
    condition {
      older_than = "2592000s"
    }
  }

  depends_on = [google_project_service.api]
}

resource "google_artifact_registry_repository" "dockerhub" {
  location      = var.region
  repository_id = "dockerhub"
  description   = "Cache of Docker Hub"
  format        = "DOCKER"
  mode          = "REMOTE_REPOSITORY"

  remote_repository_config {
    description = "Docker Hub"
    docker_repository {
      public_repository = "DOCKER_HUB"
    }
  }

  cleanup_policies {
    id     = "delete-old"
    action = "DELETE"
    condition {
      older_than = "2592000s"
    }
  }

  depends_on = [google_project_service.api]
}

locals {
  registry        = "${var.region}-docker.pkg.dev/${var.project_id}"
  upstream_image  = "${local.registry}/${google_artifact_registry_repository.ghcr.repository_id}/zammad/zammad:${var.zammad_image_tag}"
  zammad_image    = var.zammad_own_image_tag != "" ? "${local.registry}/images/zammad:${var.zammad_own_image_tag}" : local.upstream_image
}
