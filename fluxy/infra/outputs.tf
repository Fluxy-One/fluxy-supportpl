# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

output "service_url" {
  description = "Address of the Cloud Run service."
  value       = google_cloud_run_v2_service.support.uri
}

output "init_job" {
  description = "Name of the job that runs migrations."
  value       = google_cloud_run_v2_job.init.name
}

output "database_connection_name" {
  value = google_sql_database_instance.main.connection_name
}

output "admin_password_secret" {
  description = "Secret Manager secret that holds the password of the first administrator."
  value       = google_secret_manager_secret.admin_password.secret_id
}

output "door_url" {
  description = "Public address of the door."
  value       = var.door_image == "" ? null : google_cloud_run_v2_service.door[0].uri
}

output "door_dns_records" {
  description = "DNS records the company host name of the door needs. Empty until door_domain is set."
  value       = var.door_image == "" || var.door_domain == "" ? [] : google_cloud_run_domain_mapping.door[0].status[0].resource_records
}
