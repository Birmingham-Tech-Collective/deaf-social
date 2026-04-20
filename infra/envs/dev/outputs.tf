output "neon_project_id" {
  value = neon_project.main.id
}

output "neon_connection_string" {
  value     = "Host=${neon_endpoint.main.host};Port=5432;Database=${neon_database.main.name};Username=${neon_role.app.name};Password=${neon_role.app.password};SSL Mode=Require;Trust Server Certificate=true"
  sensitive = true
}

output "db_connection_ssm_parameter_name" {
  value = aws_ssm_parameter.db_connection_string.name
}

output "http_api_url" {
  value = aws_apigatewayv2_api.http_api.api_endpoint
}

output "api_lambda_name" {
  value = aws_lambda_function.api.function_name
}

output "cognito_user_pool_id" {
  value = aws_cognito_user_pool.user_pool.id
}

output "cognito_user_pool_client_id" {
  value = aws_cognito_user_pool_client.mobile.id
}

output "cognito_domain" {
  value = aws_cognito_user_pool_domain.domain.domain
}

output "cognito_hosted_ui_base_url" {
  value = "https://${aws_cognito_user_pool_domain.domain.domain}.auth.${var.aws_region}.amazoncognito.com"
}