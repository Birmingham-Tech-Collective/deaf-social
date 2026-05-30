# ----------------------------
# API Gateway HTTP API
# ----------------------------

resource "aws_apigatewayv2_api" "http_api" {
  name          = "${local.name_prefix}-http-api"
  protocol_type = "HTTP"
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.http_api.id
  name        = "$default"
  auto_deploy = true
}

resource "aws_apigatewayv2_integration" "lambda" {
  api_id                 = aws_apigatewayv2_api.http_api.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_alias.api_live.invoke_arn
  payload_format_version = "2.0"
}

# Public routes (must be defined BEFORE catch-all routes for precedence)
# CORS preflight - must allow OPTIONS for all public endpoints
resource "aws_apigatewayv2_route" "options_events_search" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "OPTIONS /events/search"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "events_search" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "POST /events/search"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "options_events_detail" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "OPTIONS /events/{eventId}"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "events_detail" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "GET /events/{eventId}"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "options_events_guest_booking" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "OPTIONS /events/{eventId}/bookings/guest"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "events_guest_booking" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "POST /events/{eventId}/bookings/guest"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "options_locations_autocomplete" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "OPTIONS /locations/autocomplete"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "locations_autocomplete" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "GET /locations/autocomplete"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "options_locations_details" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "OPTIONS /locations/details"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "locations_details" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "GET /locations/details"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "options_event_updates" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "OPTIONS /events/{eventId}/updates"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "event_updates" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "GET /events/{eventId}/updates"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "options_unsubscribe" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "OPTIONS /unsubscribe"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "unsubscribe" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "GET /unsubscribe"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

# Protected endpoints - need OPTIONS for CORS preflight (even with auth required)
# Browser sends OPTIONS before actual request to check CORS headers
resource "aws_apigatewayv2_route" "options_me" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "OPTIONS /me"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "options_events_create" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "OPTIONS /events"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

# OPTIONS for all other routes (CORS preflight) - must be before catch-all
resource "aws_apigatewayv2_route" "options_all" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "OPTIONS /{proxy+}"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

# Catch-all route for now (your ASP.NET routing handles the rest)
resource "aws_apigatewayv2_route" "any" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "ANY /{proxy+}"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "JWT"
  authorizer_id      = aws_apigatewayv2_authorizer.jwt.id
}

# Allow API Gateway to invoke the Lambda alias
resource "aws_lambda_permission" "apigw_invoke" {
  statement_id  = "AllowExecutionFromAPIGateway"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  qualifier     = aws_lambda_alias.api_live.name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.http_api.execution_arn}/*/*"
}

resource "aws_apigatewayv2_route" "root" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "ANY /"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "JWT"
  authorizer_id      = aws_apigatewayv2_authorizer.jwt.id
}

resource "aws_apigatewayv2_route" "health" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "GET /health"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "db_health" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "GET /db-health"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}