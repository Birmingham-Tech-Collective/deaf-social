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

# ----------------------------
# Custom domain: api.deafsocial.co.uk
# ----------------------------
resource "aws_apigatewayv2_domain_name" "api" {
  domain_name = local.api_domain

  domain_name_configuration {
    certificate_arn = aws_acm_certificate_validation.api.certificate_arn
    endpoint_type   = "REGIONAL"
    security_policy = "TLS_1_2"
  }
}

resource "aws_apigatewayv2_api_mapping" "api" {
  api_id      = aws_apigatewayv2_api.http_api.id
  domain_name = aws_apigatewayv2_domain_name.api.id
  stage       = aws_apigatewayv2_stage.default.id
}

resource "aws_apigatewayv2_integration" "lambda" {
  api_id                 = aws_apigatewayv2_api.http_api.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_alias.api_live.invoke_arn
  payload_format_version = "2.0"
}

# ----------------------------
# Public routes (no auth required)
#
# The catch-all `ANY /{proxy+}` route below requires JWT auth, so any endpoint
# that must be reachable without a token needs an explicit entry here.
#
# CORS preflight (OPTIONS) does NOT need a per-route entry: `options_all`
# below already matches `OPTIONS /{proxy+}` with authorization_type = "NONE",
# which covers every path including these. Do not add per-endpoint OPTIONS
# routes — they would just duplicate `options_all`.
#
# To add a new public endpoint: add one line to `local.public_routes`. Do not
# create a resource block per route — that's exactly the hand-paired,
# order-sensitive pattern this list replaces.
# ----------------------------
locals {
  public_routes = {
    events_search          = { method = "POST", path = "/events/search" }
    events_detail          = { method = "GET", path = "/events/{eventId}" }
    events_guest_booking   = { method = "POST", path = "/events/{eventId}/bookings/guest" }
    locations_autocomplete = { method = "GET", path = "/locations/autocomplete" }
    locations_details      = { method = "GET", path = "/locations/details" }
    health                 = { method = "GET", path = "/health" }
    db_health              = { method = "GET", path = "/db-health" }
  }
}

resource "aws_apigatewayv2_route" "public" {
  for_each = local.public_routes

  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "${each.value.method} ${each.value.path}"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "NONE"
}

# OPTIONS for all routes (CORS preflight) - must be before the ANY catch-all.
# This alone covers CORS preflight for both the public routes above and the
# JWT-protected routes below; no per-endpoint OPTIONS route is needed.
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
