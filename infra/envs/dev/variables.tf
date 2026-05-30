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
}

# Axiom OTLP base URL (region-specific)
variable "axiom_endpoint" {
  type        = string
  description = "Axiom OTLP base URL for your region (e.g. https://eu-central-1.aws.edge.axiom.co)"
  default     = "https://eu-central-1.aws.edge.axiom.co"
}

variable "ses_from_address" {
  type        = string
  sensitive   = true
  description = "Verified SES sender address (e.g. noreply@deafsocial.com)"
  default     = ""
}

variable "app_base_url" {
  type        = string
  description = "Public app URL used in email links (e.g. https://app.deafsocial.com)"
  default     = ""
}

variable "ses_unsubscribe_secret" {
  type        = string
  sensitive   = true
  description = "Random secret for HMAC unsubscribe tokens. Generate with: openssl rand -base64 32"
  default     = ""
}