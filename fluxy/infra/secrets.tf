# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# Secret values are generated here and therefore live in the Terraform state.
# The state bucket is private and versioned; nobody reads secrets from the repository.

resource "google_secret_manager_secret" "database_url" {
  secret_id = "support-database-url"

  replication {
    user_managed {
      replicas {
        location = var.region
      }
    }
  }

  depends_on = [google_project_service.api]
}

resource "google_secret_manager_secret_version" "database_url" {
  secret      = google_secret_manager_secret.database_url.id
  secret_data = local.database_url
}

resource "random_password" "admin" {
  length  = 32
  special = false
}

resource "google_secret_manager_secret" "admin_password" {
  secret_id = "support-admin-password"

  replication {
    user_managed {
      replicas {
        location = var.region
      }
    }
  }

  depends_on = [google_project_service.api]
}

resource "google_secret_manager_secret_version" "admin_password" {
  secret      = google_secret_manager_secret.admin_password.id
  secret_data = random_password.admin.result
}

# Not read by anything since the install script creates the administrator itself.
# Kept until the next revision so that this rollout deletes nothing.
locals {
  auto_wizard = {
    Users = [{
      login     = var.admin_email
      firstname = var.admin_firstname
      lastname  = var.admin_lastname
      email     = var.admin_email
      password  = random_password.admin.result
    }]
    Settings = [
      { name = "system_init_done", value = true },
      { name = "fqdn", value = var.fqdn },
      { name = "http_type", value = "https" },
      { name = "product_name", value = "Fluxy Support" },
      { name = "organization", value = "Fluxy" },
      { name = "user_create_account", value = false },
    ]
  }
}

resource "google_secret_manager_secret" "auto_wizard" {
  secret_id = "support-auto-wizard"

  replication {
    user_managed {
      replicas {
        location = var.region
      }
    }
  }

  depends_on = [google_project_service.api]
}

resource "google_secret_manager_secret_version" "auto_wizard" {
  secret      = google_secret_manager_secret.auto_wizard.id
  secret_data = base64encode(jsonencode(local.auto_wizard))

  # A replaced version stays in Secret Manager; nothing is deleted.
  deletion_policy = "ABANDON"
}

resource "google_secret_manager_secret_iam_member" "run" {
  for_each = {
    database_url   = google_secret_manager_secret.database_url.id
    auto_wizard    = google_secret_manager_secret.auto_wizard.id
    admin_password = google_secret_manager_secret.admin_password.id
  }

  secret_id = each.value
  role      = "roles/secretmanager.secretAccessor"
  member    = google_service_account.run.member
}
