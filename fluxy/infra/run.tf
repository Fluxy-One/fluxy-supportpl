# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

locals {
  run_labels = {
    app        = "support"
    env        = var.env
    managed-by = "terraform"
    repo       = "fluxy-supportpl"
  }
}

# The first version is one container: web server and background worker together.
# No Redis, Memcached, Elasticsearch, reverse proxy or separate websocket server.
# Zammad runs in its safe mode, which ignores Redis; see fluxy/docs/decisions/0003-hosting.md.
# The instance sleeps to zero and is billed only while it serves a request.
resource "google_cloud_run_v2_service" "support" {
  name     = "support"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  deletion_protection = false
  labels              = local.run_labels

  template {
    labels                           = local.run_labels
    service_account                  = google_service_account.run.email
    execution_environment            = "EXECUTION_ENVIRONMENT_GEN2"
    timeout                          = "300s"
    max_instance_request_concurrency = 80

    scaling {
      min_instance_count = 0
      # The background worker may run only once per installation.
      max_instance_count = 1
    }

    volumes {
      name = "cloudsql"
      cloud_sql_instance {
        instances = [google_sql_database_instance.main.connection_name]
      }
    }

    containers {
      name  = "zammad"
      image = local.zammad_image
      args  = ["bash", "-c", file("${path.module}/scripts/start.sh")]

      ports {
        container_port = 8080
      }

      env {
        name  = "ZAMMAD_SAFE_MODE"
        value = "1"
      }
      env {
        name  = "RAILS_SERVE_STATIC_FILES"
        value = "1"
      }
      env {
        name  = "RAILS_LOG_TO_STDOUT"
        value = "1"
      }
      env {
        name  = "MIN_THREADS"
        value = "2"
      }
      env {
        name  = "MAX_THREADS"
        value = tostring(var.web_max_threads)
      }
      # Zammad reads the accepted browser origins once, at boot. Naming the host
      # names here makes a change of them start a new revision.
      env {
        name  = "ZAMMAD_FQDN"
        value = var.fqdn
      }
      env {
        name  = "ZAMMAD_ALTERNATIVE_FQDN"
        value = var.alternative_fqdn
      }
      # Zammad caches record lookups per instance for days. A change of the install
      # script starts a new revision, which reads what the script wrote.
      env {
        name  = "INSTALL_SCRIPT_SHA256"
        value = sha256(replace(file("${path.module}/scripts/init.sh"), "\r", ""))
      }
      env {
        name = "DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.database_url.secret_id
            version = "latest"
          }
        }
      }

      volume_mounts {
        name       = "cloudsql"
        mount_path = "/cloudsql"
      }

      resources {
        limits = {
          cpu    = "1"
          memory = var.service_memory
        }
        cpu_idle          = true
        startup_cpu_boost = true
      }

      startup_probe {
        period_seconds    = 5
        timeout_seconds   = 3
        failure_threshold = 48
        tcp_socket {
          port = 8080
        }
      }
    }
  }

  depends_on = [
    google_project_iam_member.run_cloudsql,
    google_secret_manager_secret_iam_member.run,
    google_secret_manager_secret_version.database_url,
  ]
}

resource "google_cloud_run_v2_service_iam_member" "public" {
  count = var.public ? 1 : 0

  name     = google_cloud_run_v2_service.support.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# Runs before a rollout: migrations, seeds, settings and, on the first install only, the first administrator.
resource "google_cloud_run_v2_job" "init" {
  name     = "support-init"
  location = var.region

  deletion_protection = false
  labels              = local.run_labels

  template {
    labels = local.run_labels

    template {
      service_account = google_service_account.run.email
      timeout         = "1800s"
      max_retries     = 0

      volumes {
        name = "cloudsql"
        cloud_sql_instance {
          instances = [google_sql_database_instance.main.connection_name]
        }
      }

      containers {
        name  = "init"
        image = local.zammad_image
        args  = ["bash", "-c", file("${path.module}/scripts/init.sh")]

        env {
          name  = "ZAMMAD_SAFE_MODE"
          value = "1"
        }
        env {
          name  = "FLUXY_ASSISTANT"
          value = var.assistant
        }
        env {
          name  = "POSTGRESQL_HOST"
          value = local.database_socket_dir
        }
        env {
          name  = "POSTGRESQL_PORT"
          value = "5432"
        }
        env {
          name  = "POSTGRESQL_DB_CREATE"
          value = "false"
        }
        env {
          name  = "ELASTICSEARCH_ENABLED"
          value = "false"
        }
        env {
          name  = "ZAMMAD_FQDN"
          value = var.fqdn
        }
        env {
          name  = "ZAMMAD_ALTERNATIVE_FQDN"
          value = var.alternative_fqdn
        }
        env {
          name  = "ADMIN_EMAIL"
          value = var.admin_email
        }
        env {
          name  = "ADMIN_FIRSTNAME"
          value = var.admin_firstname
        }
        env {
          name  = "ADMIN_LASTNAME"
          value = var.admin_lastname
        }
        env {
          name = "ADMIN_PASSWORD"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.admin_password.secret_id
              version = "latest"
            }
          }
        }
        env {
          name = "DATABASE_URL"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.database_url.secret_id
              version = "latest"
            }
          }
        }

        volume_mounts {
          name       = "cloudsql"
          mount_path = "/cloudsql"
        }

        resources {
          limits = {
            cpu    = "2"
            memory = "4Gi"
          }
        }
      }
    }
  }

  depends_on = [
    google_project_iam_member.run_cloudsql,
    google_secret_manager_secret_iam_member.run,
    google_secret_manager_secret_version.database_url,
    google_secret_manager_secret_version.admin_password,
  ]
}
