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

resource "aws_iam_role_policy_attachment" "lambda_vpc_access" {
  role       = aws_iam_role.api_lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole"
}


# Allow Lambda to read exactly your DB secret — commented out (no DB secret)
# Restore when RDS/Secrets Manager is uncommented in main.tf.
# resource "aws_iam_policy" "lambda_read_db_secret" {
#   name = "${local.name_prefix}-lambda-read-db-secret"
#   policy = jsonencode({
#     Version = "2012-10-17"
#     Statement = [{
#       Effect = "Allow"
#       Action = ["secretsmanager:GetSecretValue", "secretsmanager:DescribeSecret"]
#       Resource = "${aws_secretsmanager_secret.db.arn}*"
#     }]
#   })
# }
# resource "aws_iam_role_policy_attachment" "lambda_read_db_secret_attach" {
#   role       = aws_iam_role.api_lambda.name
#   policy_arn = aws_iam_policy.lambda_read_db_secret.arn
# }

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
  memory_size = 512

  # Run inside your VPC to reach private RDS
  vpc_config {
    subnet_ids         = [for s in aws_subnet.private : s.id]
    security_group_ids = [aws_security_group.lambda.id]
  }

  environment {
    variables = {
      ASPNETCORE_ENVIRONMENT = "Production"
      # AwsSettings__DbSecretArn = aws_secretsmanager_secret.db.arn # commented out — no DB
      Auth__Issuer           = "https://cognito-idp.${var.aws_region}.amazonaws.com/${aws_cognito_user_pool.user_pool.id}"
      Auth__Audience         = aws_cognito_user_pool_client.mobile.id
    }
  }
}
