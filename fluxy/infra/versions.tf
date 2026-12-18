# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

terraform {
  required_version = ">= 1.9"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 6.30"
    }
    random = {
      source  = "hashicorp/random"
      version = ">= 3.6"
    }
  }

  # The bucket name is real infrastructure and stays outside the repository:
  # terraform init -backend-config=backend.hcl
  backend "gcs" {
    prefix = "support"
  }
}

provider "google" {
  project               = var.project_id
  region                = var.region
  user_project_override = true
  billing_project       = var.project_id

  default_labels = {
    app        = "support"
    env        = var.env
    managed-by = "terraform"
    repo       = "fluxy-supportpl"
  }
}
