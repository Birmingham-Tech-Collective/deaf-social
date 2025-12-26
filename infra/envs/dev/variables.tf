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

variable "db_name" {
  type    = string
  default = "deafsocial"
}

variable "db_username" {
  type    = string
  default = "appuser"
}

# Keep this small for dev. You can bump later.
variable "db_instance_class" {
  type    = string
  default = "db.t4g.micro"
}

variable "db_allocated_storage_gb" {
  type    = number
  default = 20
}

variable "enable_nat_gateway" {
  type    = bool
  default = true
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

# Facebook OAuth app
variable "facebook_app_id" {
  type      = string
  sensitive = true
}
variable "facebook_app_secret" {
  type      = string
  sensitive = true
}

# Hosted UI domain prefix must be globally unique within the region
variable "cognito_domain_prefix" {
  type = string
  # e.g. "deaf-social-dev-1234"
}