variable "project" {
  type    = string
  default = "deaf-social"
}

variable "env" {
  type    = string
  default = "dev"
}

variable "aws_region" {
  type    = string
  default = "eu-west-2"
}

# Root/apex domain for the application. Registered through Route 53, which
# created the hosted zone that dns.tf looks up.
variable "root_domain" {
  type        = string
  description = "Apex domain for the app, e.g. deafsocial.co.uk"
  default     = "deafsocial.co.uk"
}

variable "db_connection_ssm_parameter_name" {
  type        = string
  description = "SSM SecureString parameter name for the application database connection string."
  default     = "/deaf-social/dev/neon/connection-string"
}

variable "oauth_callback_urls" {
  type = list(string)
  # For React Native deep link; change later if needed
  default = ["deafsocial://auth/callback"]
}

variable "oauth_logout_urls" {
  type    = list(string)
  default = ["deafsocial://auth/logout"]
}

# Google OAuth client
variable "google_client_id" {
  type      = string
  sensitive = true
}
variable "google_client_secret" {
  type      = string
  sensitive = true
}

# Hosted UI domain prefix must be globally unique within the region
variable "cognito_domain_prefix" {
  type = string
  # e.g. "deaf-social-dev-1234"
}

# Google Places API
variable "google_places_api_key" {
  type        = string
  sensitive   = true
  description = "API key for Google Places API used for location autocomplete"
}

# ConfigCat SDK Key for feature flags
variable "configcat_sdk_key" {
  type        = string
  sensitive   = true
  description = "ConfigCat SDK key for feature flag management. Pass via GitHub secret in CI/CD."
  default     = ""
}

# Axiom API token for OpenTelemetry log/trace/metric ingestion
variable "axiom_api_token" {
  type        = string
  sensitive   = true
  description = "Axiom API token. When set, logs/traces/metrics are exported to Axiom via OTLP."
  default     = ""
}

# Axiom dataset to ingest into
variable "axiom_dataset" {
  type        = string
  description = "Axiom dataset name (e.g. deaf-social-dev)"
  default     = "deaf-social-dev"

  # An empty dataset blanks the X-Axiom-Dataset header, which makes Axiom silently
  # drop every log with no error. Fail the plan loudly instead of debugging missing
  # logs again. (A passed-in empty TF_VAR overrides the default above.)
  # Self-referential only: CI pins Terraform 1.6.6, and cross-variable references in
  # validation require >= 1.9. The default above is non-empty, so to disable telemetry
  # you just leave axiom_api_token unset — this never needs to be empty.
  validation {
    condition     = trimspace(var.axiom_dataset) != ""
    error_message = "axiom_dataset must not be empty, or Axiom will silently drop all logs."
  }
}

# Axiom OTLP base URL (region-specific)
variable "axiom_endpoint" {
  type        = string
  description = "Axiom OTLP base URL for your region (e.g. https://eu-central-1.aws.edge.axiom.co)"
  default     = "https://eu-central-1.aws.edge.axiom.co"
}