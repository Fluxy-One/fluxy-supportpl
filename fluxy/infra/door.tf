# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# The door: the only public entrance. It signs people in with Google through Firebase Authentication
# and forwards allowed people to the private application. Code: fluxy/door.

resource "google_artifact_registry_repository" "images" {
  location      = var.region
  repository_id = "images"
  description   = "Images built from this repository"
  format        = "DOCKER"
  labels        = local.run_labels

  cleanup_policies {
    id     = "keep-recent"
    action = "KEEP"
    most_recent_versions {
      keep_count = 10
    }
  }

  depends_on = [google_project_service.api]
}

resource "google_service_account" "door" {
  account_id   = "support-door"
  display_name = "Fluxy Support door"

  depends_on = [google_project_service.api]
}

# The door is the only caller of the application besides the warm-up ping.
resource "google_cloud_run_v2_service_iam_member" "door_invokes_app" {
  name     = google_cloud_run_v2_service.support.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_service_account.door.email}"
}

resource "random_password" "door_cookie" {
  length  = 48
  special = false
}

resource "google_secret_manager_secret" "door_cookie" {
  secret_id = "support-door-cookie-key"
  labels    = local.run_labels

  replication {
    user_managed {
      replicas {
        location = var.region
      }
    }
  }

  depends_on = [google_project_service.api]
}

resource "google_secret_manager_secret_version" "door_cookie" {
  secret      = google_secret_manager_secret.door_cookie.id
  secret_data = random_password.door_cookie.result
}

resource "google_secret_manager_secret_iam_member" "door_cookie" {
  secret_id = google_secret_manager_secret.door_cookie.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.door.email}"
}

resource "google_cloud_run_v2_service" "door" {
  count = var.door_image == "" ? 0 : 1

  name     = "support-door"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  deletion_protection = false
  labels              = local.run_labels

  template {
    labels                           = local.run_labels
    service_account                  = google_service_account.door.email
    timeout                          = "300s"
    max_instance_request_concurrency = 200

    scaling {
      min_instance_count = 0
      max_instance_count = 2
    }

    containers {
      image = var.door_image

      resources {
        limits = {
          cpu    = "1"
          memory = "256Mi"
        }
        cpu_idle          = true
        startup_cpu_boost = true
      }

      env {
        name  = "DOOR_UPSTREAM"
        value = google_cloud_run_v2_service.support.uri
      }
      env {
        name  = "DOOR_FIREBASE_API_KEY"
        value = var.firebase_api_key
      }
      env {
        name  = "DOOR_FIREBASE_AUTH_DOMAIN"
        value = var.firebase_auth_domain
      }
      env {
        name  = "DOOR_FIREBASE_PROJECT_ID"
        value = var.firebase_project_id
      }
      env {
        name  = "DOOR_AUTH_ON_OWN_DOMAIN"
        value = tostring(var.door_auth_on_own_domain)
      }
      env {
        name  = "DOOR_ALLOWED_DOMAINS"
        value = join(",", var.door_allowed_domains)
      }
      env {
        name  = "DOOR_ALLOWED_EMAILS"
        value = join(",", var.door_allowed_emails)
      }
      env {
        name  = "DOOR_UMAMI_SRC"
        value = var.umami_src
      }
      env {
        name  = "DOOR_UMAMI_WEBSITE_ID"
        value = var.umami_website_id
      }
      env {
        name = "DOOR_COOKIE_KEY"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.door_cookie.secret_id
            version = "latest"
          }
        }
      }

      startup_probe {
        http_get {
          path = "/__door/healthz"
        }
        period_seconds    = 1
        failure_threshold = 10
      }
    }
  }

  depends_on = [
    google_secret_manager_secret_iam_member.door_cookie,
    google_secret_manager_secret_version.door_cookie,
  ]
}

# Anyone may reach the door; only allowed people get past it.
resource "google_cloud_run_v2_service_iam_member" "door_public" {
  count = var.door_image == "" ? 0 : 1

  name     = google_cloud_run_v2_service.door[0].name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# Google issues the certificate for this host once its DNS record resolves.
resource "google_cloud_run_domain_mapping" "door" {
  count = var.door_image == "" || var.door_domain == "" ? 0 : 1

  location = var.region
  name     = var.door_domain

  metadata {
    namespace = var.project_id
  }

  spec {
    route_name = google_cloud_run_v2_service.door[0].name
  }
}
