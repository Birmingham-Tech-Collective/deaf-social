# ----------------------------
# Cognito app client for the cinema-bot service account.
#
# Uses ADMIN_USER_PASSWORD_AUTH so the GitHub Actions runner (authenticated
# via OIDC IAM) can obtain a JWT for a dedicated bot user without any
# interactive OAuth flow.
#
# Setup steps (one-time, done in the AWS console or CLI):
#   1. Create a Cognito user with email/password in this user pool.
#   2. Set a permanent password (admin-set-user-password --permanent).
#   3. Add the user's email and password as GitHub Actions secrets:
#        COGNITO_BOT_EMAIL, COGNITO_BOT_PASSWORD
#   4. Add this client's ID (cinema_bot_client_id output) as COGNITO_BOT_CLIENT_ID.
#   5. Ensure the OIDC IAM role has cognito-idp:AdminInitiateAuth permission.
# ----------------------------

resource "aws_cognito_user_pool_client" "cinema_bot" {
  name         = "${local.name_prefix}-cinema-bot-client"
  user_pool_id = aws_cognito_user_pool.user_pool.id

  generate_secret = false

  explicit_auth_flows = [
    "ALLOW_ADMIN_USER_PASSWORD_AUTH",
    "ALLOW_REFRESH_TOKEN_AUTH",
  ]

  # No Hosted UI / OAuth needed for a server-side bot client
  allowed_oauth_flows_user_pool_client = false
}

output "cinema_bot_client_id" {
  value       = aws_cognito_user_pool_client.cinema_bot.id
  description = "Set as COGNITO_BOT_CLIENT_ID in GitHub Actions secrets"
}
