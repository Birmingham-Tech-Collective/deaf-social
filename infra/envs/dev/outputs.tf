output "vpc_id" {
  value = aws_vpc.this.id
}

output "private_subnet_ids" {
  value = [for s in aws_subnet.private : s.id]
}

# output "db_endpoint" {
#   value = aws_db_instance.postgres.address
# }

# output "db_secret_arn" {
#   value = aws_secretsmanager_secret.db.arn
# }

output "lambda_security_group_id" {
  value = aws_security_group.lambda.id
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