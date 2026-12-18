# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# Keeps the service warm in working hours: a cold start takes about 40 s, a ping costs a fraction
# of a second of billed time. Cloud Run does not promise to keep an idle instance; this lowers the
# odds of a cold start, it does not remove them.

resource "google_service_account" "warm" {
  account_id   = "support-warm"
  display_name = "Fluxy Support warm-up ping"

  depends_on = [google_project_service.api]
}

resource "google_cloud_run_v2_service_iam_member" "warm" {
  name     = google_cloud_run_v2_service.support.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_service_account.warm.email}"
}

resource "google_cloud_scheduler_job" "warm" {
  name        = "support-warm"
  region      = var.region
  description = "Ping the support service in working hours so that it stays warm."
  schedule    = var.warm_schedule
  time_zone   = var.warm_time_zone

  attempt_deadline = "120s"

  retry_config {
    retry_count = 0
  }

  http_target {
    http_method = "GET"
    uri         = "${google_cloud_run_v2_service.support.uri}/"

    oidc_token {
      service_account_email = google_service_account.warm.email
      audience              = google_cloud_run_v2_service.support.uri
    }
  }

  depends_on = [google_cloud_run_v2_service_iam_member.warm]
}
