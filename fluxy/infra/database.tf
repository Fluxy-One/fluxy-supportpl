# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# The only resource that is billed around the clock.
resource "google_sql_database_instance" "main" {
  name             = "support-db"
  database_version = "POSTGRES_17"
  region           = var.region

  deletion_protection = true

  settings {
    edition           = "ENTERPRISE"
    tier              = var.database_tier
    availability_type = "ZONAL"
    disk_type         = "PD_SSD"
    disk_size         = 10
    disk_autoresize   = true

    user_labels = {
      app        = "support"
      env        = var.env
      managed-by = "terraform"
      repo       = "fluxy-supportpl"
    }

    # No authorised networks: the instance is reached only through the Cloud SQL connector,
    # which authenticates the caller with IAM.
    ip_configuration {
      ipv4_enabled = true
      ssl_mode     = "ENCRYPTED_ONLY"
    }

    backup_configuration {
      enabled                        = true
      start_time                     = "02:00"
      point_in_time_recovery_enabled = false
      backup_retention_settings {
        retained_backups = 7
      }
    }

    database_flags {
      name  = "max_connections"
      value = tostring(var.database_max_connections)
    }

    maintenance_window {
      day  = 7
      hour = 3
    }
  }

  depends_on = [google_project_service.api]
}

resource "google_sql_database" "zammad" {
  name     = "zammad_production"
  instance = google_sql_database_instance.main.name
}

resource "random_password" "database" {
  length  = 40
  special = false
}

resource "google_sql_user" "zammad" {
  name     = "zammad"
  instance = google_sql_database_instance.main.name
  password = random_password.database.result
}

locals {
  database_socket_dir = "/cloudsql/${google_sql_database_instance.main.connection_name}"
  database_url        = "postgres://${google_sql_user.zammad.name}:${random_password.database.result}@localhost/${google_sql_database.zammad.name}?host=${local.database_socket_dir}&pool=${var.database_pool}"
}
