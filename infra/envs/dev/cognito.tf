# ----------------------------
# Cognito User Pool
# ----------------------------
resource "aws_cognito_user_pool" "user_pool" {
  name = "${local.name_prefix}-user-pool"

  # You are not using password login in the app, but keeping email as an attribute is still useful.
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]

  # Optional, but helps keep the user profile useful
  schema {
    name                = "email"
    attribute_data_type = "String"
    required            = false
    mutable             = true
  }

  schema {
    name                = "name"
    attribute_data_type = "String"
    required            = false
    mutable             = true
  }
}

# Hosted UI domain (required for OAuth Hosted UI)
resource "aws_cognito_user_pool_domain" "domain" {
  domain       = var.cognito_domain_prefix
  user_pool_id = aws_cognito_user_pool.user_pool.id
}

# ----------------------------
# Social Identity Providers
# ----------------------------

resource "aws_cognito_identity_provider" "google" {
  user_pool_id  = aws_cognito_user_pool.user_pool.id
  provider_name = "Google"
  provider_type = "Google"

  provider_details = {
    authorize_scopes = "openid email profile"
    client_id        = var.google_client_id
    client_secret    = var.google_client_secret
  }

  attribute_mapping = {
    email = "email"
    name  = "name"
  }
}

resource "aws_cognito_identity_provider" "facebook" {
  user_pool_id  = aws_cognito_user_pool.user_pool.id
  provider_name = "Facebook"
  provider_type = "Facebook"

  provider_details = {
    authorize_scopes = "public_profile,email"
    client_id        = var.facebook_app_id
    client_secret    = var.facebook_app_secret
  }

  attribute_mapping = {
    email = "email"
    name  = "name"
  }
}

# ----------------------------
# App client for mobile (PKCE)
# ----------------------------
resource "aws_cognito_user_pool_client" "mobile" {
  name         = "${local.name_prefix}-mobile-client"
  user_pool_id = aws_cognito_user_pool.user_pool.id

  generate_secret = false # IMPORTANT for mobile clients

  # Hosted UI / OAuth
  allowed_oauth_flows_user_pool_client = true
  allowed_oauth_flows                  = ["code"] # PKCE
  allowed_oauth_scopes                 = ["openid", "email", "profile"]

  callback_urls = var.oauth_callback_urls
  logout_urls   = var.oauth_logout_urls

  # Only allow social providers in the Hosted UI
  supported_identity_providers = [
    aws_cognito_identity_provider.google.provider_name,
    aws_cognito_identity_provider.facebook.provider_name
  ]

  # Helps you always get refresh tokens
  explicit_auth_flows = [
    "ALLOW_REFRESH_TOKEN_AUTH"
  ]

  # Ensure IdPs exist before client tries to reference them
  depends_on = [
    aws_cognito_identity_provider.google,
    aws_cognito_identity_provider.facebook
  ]
}
