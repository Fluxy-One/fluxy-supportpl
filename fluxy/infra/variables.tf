# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

variable "project_id" {
  description = "Google Cloud project that hosts Fluxy Support."
  type        = string
}

variable "region" {
  description = "Region of every resource."
  type        = string
  default     = "europe-west1"
}

variable "env" {
  description = "Value of the env label."
  type        = string
  default     = "prod"
}

variable "zammad_image_tag" {
  description = "Tag of the application image. Until the image is built from this repository, the upstream Zammad image is used."
  type        = string
  default     = "7.3.1-0044"
}

variable "zammad_own_image_tag" {
  description = "Tag of the image built from this repository (fluxy/build/zammad.cloudbuild.yaml) in the images repository. Empty: the upstream image above is used, which is also the way back."
  type        = string
  default     = ""
}

variable "fqdn" {
  description = "Host name users open. Zammad compares the browser origin with it."
  type        = string
}

variable "alternative_fqdn" {
  description = "Second host name Zammad accepts browser connections from, for example the Cloud Run address of the door while people move to the company host name. Empty: none."
  type        = string
  default     = ""
}

variable "admin_email" {
  description = "Email of the first administrator. Used once, at first install."
  type        = string
}

variable "admin_firstname" {
  type    = string
  default = "Support"
}

variable "admin_lastname" {
  type    = string
  default = "Admin"
}

variable "public" {
  description = "false: only callers with the Cloud Run invoker role reach the service. true: anyone reaches it; set it only once the sign-in door is the ingress container."
  type        = bool
  default     = false
}

variable "database_tier" {
  description = "Cloud SQL machine tier."
  type        = string
  default     = "db-f1-micro"
}

variable "database_max_connections" {
  description = "PostgreSQL max_connections. The smallest tier allows 25 by default, which Zammad can exceed."
  type        = number
  default     = 100
}

variable "database_pool" {
  description = "Connection pool size of each Zammad process."
  type        = number
  default     = 15
}

variable "web_max_threads" {
  description = "Upper limit of web server threads."
  type        = number
  default     = 8
}

variable "service_memory" {
  description = "Memory of the service container. Web server and background worker together used about 0.6-0.7 GiB right after start in a local trial."
  type        = string
  default     = "2Gi"
}

variable "warm_schedule" {
  description = "When the warm-up ping runs, in cron form. Empty working hours mean a cold start of about 40 s for the first visitor."
  type        = string
  default     = "*/5 8-19 * * 1-5"
}

variable "warm_time_zone" {
  description = "Time zone of warm_schedule."
  type        = string
  default     = "Europe/Riga"
}

variable "door_image" {
  description = "Image of the door, built from fluxy/door. Empty: the door is not deployed."
  type        = string
  default     = ""
}

variable "door_domain" {
  description = "Company host name of the door, for example support.example.com. Empty: the door answers only at its Cloud Run address. The host needs a CNAME record to ghs.googlehosted.com; the DNS zone stays outside this configuration."
  type        = string
  default     = ""
}

variable "firebase_project_id" {
  description = "Firebase project that signs people in with Google."
  type        = string
  default     = ""
}

variable "firebase_api_key" {
  description = "Web API key of that Firebase project. It identifies the project and is public by design; access is limited by the project's authorised domains."
  type        = string
  default     = ""
}

variable "firebase_auth_domain" {
  description = "Auth domain of that Firebase project, usually <project>.firebaseapp.com."
  type        = string
  default     = ""
}

variable "assistant" {
  description = "The assistant for clients and the Fluxy case form: \"on\", \"off\", or empty to leave the switch in the application as it stands."
  type        = string
  default     = ""

  validation {
    condition     = contains(["", "on", "off"], var.assistant)
    error_message = "Use \"on\", \"off\" or an empty string."
  }
}

variable "door_auth_on_own_domain" {
  description = "Open the Google sign-in window under this site's own address instead of the Firebase project's. Turn on only after this site's /__/auth/handler address is among the authorised redirect addresses of the Google sign-in client."
  type        = bool
  default     = false
}

variable "door_allowed_domains" {
  description = "Google account domains let through the door."
  type        = list(string)
  default     = []
}

variable "door_allowed_emails" {
  description = "Single Google accounts let through the door, besides the domains."
  type        = list(string)
  default     = []
}

variable "umami_src" {
  description = "Address of the Umami script that counts page views, for example https://stats.example.com/script.js. Empty: no page counting."
  type        = string
  default     = ""
}

variable "umami_website_id" {
  description = "Website ID of this site in Umami."
  type        = string
  default     = ""
}
