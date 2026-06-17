# ----------------------------
# Cognito User Pool
# ----------------------------
resource "aws_cognito_user_pool" "user_pool" {
  name = "${local.name_prefix}-user-pool"

  # You are not using password login in the app, but keeping email as an attribute is still useful.
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]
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

  attribute_mapping = {
    username = "sub" # add this back if you want stable plans
    email    = "email"
    name     = "name"
  }

  provider_details = {
    client_id        = var.google_client_id
    client_secret    = var.google_client_secret
    authorize_scopes = "openid email profile"

    # add these back to match what AWS is persisting
    authorize_url                 = "https://accounts.google.com/o/oauth2/v2/auth"
    token_url                     = "https://www.googleapis.com/oauth2/v4/token"
    attributes_url                = "https://people.googleapis.com/v1/people/me?personFields="
    attributes_url_add_attributes = "true"
    oidc_issuer                   = "https://accounts.google.com"
    token_request_method          = "POST"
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

  callback_urls = [
    "http://localhost:3000/callback",
    "http://localhost:8081/auth",
    "https://d26yozp6iy29gt.cloudfront.net/auth",
    "https://${local.web_domain}/auth",
    "https://${local.www_domain}/auth",
    "exp://ag-seqw-anonymous-8081.exp.direct/--/auth"
  ]

  logout_urls = [
    "http://localhost:3000/",
    "http://localhost:8081/",
    "https://d26yozp6iy29gt.cloudfront.net",
    "https://${local.web_domain}",
    "https://${local.www_domain}",
    "exp://ag-seqw-anonymous-8081.exp.direct/--/auth"
  ]

  # Only allow social providers in the Hosted UI
  supported_identity_providers = [
    aws_cognito_identity_provider.google.provider_name,
  ]

  # Helps you always get refresh tokens
  explicit_auth_flows = [
    "ALLOW_REFRESH_TOKEN_AUTH"
  ]

  # Ensure IdPs exist before client tries to reference them
  depends_on = [
    aws_cognito_identity_provider.google,
  ]
}
