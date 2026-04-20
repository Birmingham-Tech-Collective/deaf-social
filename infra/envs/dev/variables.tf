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

variable "neon_org_id" {
  type        = string
  description = "Neon organization ID where the project is provisioned."
}

variable "neon_project_name" {
  type        = string
  description = "Neon project name for this environment."
  default     = "deaf-social-dev"
}

variable "neon_region_id" {
  type        = string
  description = "Neon region identifier (for example, aws-eu-west-2)."
  default     = "aws-eu-west-2"
}

variable "neon_pg_version" {
  type        = number
  description = "PostgreSQL major version for the Neon project."
  default     = 16
}

variable "neon_database_name" {
  type        = string
  description = "Primary database name used by the API."
  default     = "deafsocial"
}

variable "neon_role_name" {
  type        = string
  description = "Database role used by the API."
  default     = "appuser"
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