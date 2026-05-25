data "aws_caller_identity" "current" {}

# ----------------------------
# S3 Media Storage
# ----------------------------

resource "aws_s3_bucket" "media" {
  bucket = "${local.name_prefix}-media"
}

resource "aws_s3_bucket_cors_configuration" "media" {
  bucket = aws_s3_bucket.media.id

  cors_rule {
    allowed_headers = ["Content-Type"]
    allowed_methods = ["PUT"]
    allowed_origins = ["https://d26yozp6iy29gt.cloudfront.net"]
    max_age_seconds = 3000
  }
}

resource "aws_s3_bucket_versioning" "media" {
  bucket = aws_s3_bucket.media.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_public_access_block" "media" {
  bucket = aws_s3_bucket.media.id

  block_public_acls       = true
  block_public_policy     = false
  ignore_public_acls      = true
  restrict_public_buckets = false
}

resource "aws_s3_bucket_policy" "media_public_read" {
  bucket = aws_s3_bucket.media.id

  depends_on = [aws_s3_bucket_public_access_block.media]

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = "*"
      Action    = ["s3:GetObject"]
      Resource  = "${aws_s3_bucket.media.arn}/*"
    }]
  })
}

# ----------------------------
# Lambda IAM role + policies
# ----------------------------

resource "aws_iam_role" "api_lambda" {
  name = "${local.name_prefix}-api-lambda-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

# Basic CloudWatch logs for Lambda
resource "aws_iam_role_policy_attachment" "lambda_basic_logs" {
  role       = aws_iam_role.api_lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_iam_policy" "lambda_read_db_connection_parameter" {
  name = "${local.name_prefix}-lambda-read-db-connection-parameter"
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["ssm:GetParameter"]
      Resource = "arn:aws:ssm:${var.aws_region}:${data.aws_caller_identity.current.account_id}:parameter${var.db_connection_ssm_parameter_name}"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "lambda_read_db_connection_parameter_attach" {
  role       = aws_iam_role.api_lambda.name
  policy_arn = aws_iam_policy.lambda_read_db_connection_parameter.arn
}

# S3 policy for media storage
resource "aws_iam_policy" "lambda_s3_media_storage" {
  name = "${local.name_prefix}-lambda-s3-media-storage"
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "s3:PutObject",
          "s3:GetObjectMetadata"
        ]
        Resource = "${aws_s3_bucket.media.arn}/*"
      },
      {
        Effect   = "Allow"
        Action   = ["s3:ListBucket"]
        Resource = aws_s3_bucket.media.arn
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "lambda_s3_media_storage_attach" {
  role       = aws_iam_role.api_lambda.name
  policy_arn = aws_iam_policy.lambda_s3_media_storage.arn
}

# ----------------------------
# Lambda function (placeholder)
# ----------------------------
# We'll replace filename/handler once you package the API.
resource "aws_lambda_function" "api" {
  function_name = "${local.name_prefix}-api"
  role          = aws_iam_role.api_lambda.arn

  filename         = "${path.module}/artifacts/api.zip"
  source_code_hash = filebase64sha256("${path.module}/artifacts/api.zip")

  runtime = "dotnet10"
  handler = "DeafSocial.Api"

  timeout     = 30
  memory_size = 1024
  publish     = true

  environment {
    variables = {
      ASPNETCORE_ENVIRONMENT                    = "Production"
      AwsSettings__DbConnectionSsmParameterName = var.db_connection_ssm_parameter_name
      Auth__Issuer                              = "https://cognito-idp.${var.aws_region}.amazonaws.com/${aws_cognito_user_pool.user_pool.id}"
      Auth__Audience                            = aws_cognito_user_pool_client.mobile.id
      Cors__AllowedOrigins__0                   = "https://d26yozp6iy29gt.cloudfront.net"
      MediaStorage__BucketName                  = aws_s3_bucket.media.id
      MediaStorage__PublicBaseUrl               = "https://${aws_s3_bucket.media.id}.s3.${var.aws_region}.amazonaws.com"
      ExternalApi__GooglePlacesApiKey           = var.google_places_api_key
      ExternalApi__GooglePlacesBaseUrl          = "https://maps.googleapis.com/maps/api/place/"
      FeatureFlags__ConfigCatSdkKey             = var.configcat_sdk_key
      Logging__LogLevel__Default                = "Information"
      Logging__LogLevel__Microsoft              = "Warning"
      Logging__LogLevel__DeafSocial             = "Information"
      # OpenTelemetry → Axiom (disabled when axiom_api_token is empty)
      OTEL_EXPORTER_OTLP_ENDPOINT = var.axiom_api_token != "" ? var.axiom_endpoint : ""
      OTEL_EXPORTER_OTLP_HEADERS  = var.axiom_api_token != "" ? "Authorization=Bearer ${var.axiom_api_token},X-Axiom-Dataset=${var.axiom_dataset}" : ""
      OTEL_SERVICE_NAME           = "${local.name_prefix}-api"
      OTEL_RESOURCE_ATTRIBUTES    = "service.version=1.0.0,deployment.environment=production"
    }
  }
}

# Create an alias pointing to the published version (API Gateway uses this)
resource "aws_lambda_alias" "api_live" {
  name             = "live"
  function_name    = aws_lambda_function.api.function_name
  function_version = aws_lambda_function.api.version
}

# ----------------------------
# Lambda warm-up ping (replaces SnapStart)
# ----------------------------

resource "aws_cloudwatch_event_rule" "lambda_warmup" {
  name                = "${local.name_prefix}-lambda-warmup"
  schedule_expression = "rate(5 minutes)"
}

resource "aws_cloudwatch_event_target" "lambda_warmup" {
  rule = aws_cloudwatch_event_rule.lambda_warmup.name
  arn  = aws_lambda_alias.api_live.arn
}

resource "aws_lambda_permission" "warmup_invoke" {
  statement_id  = "AllowWarmupFromEventBridge"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  qualifier     = aws_lambda_alias.api_live.name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.lambda_warmup.arn
}
