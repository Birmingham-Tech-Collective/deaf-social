data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

############################
# CONFIG (edit these)
############################

locals {
  project = "deaf-social"

  # MUST be globally unique in S3
  tf_state_bucket_name = "deaf-social-tfstate-159749281219"

  # GitHub repo allowed to assume the role (edit these)
  github_org  = "Birmingham-Tech-Collective"
  github_repo = "deaf-social"

  # Lock down which branch can deploy
  github_ref = "refs/heads/main"
}

############################
# TERRAFORM STATE BUCKET
############################

resource "aws_s3_bucket" "tf_state" {
  bucket = local.tf_state_bucket_name
}

resource "aws_s3_bucket_versioning" "tf_state" {
  bucket = aws_s3_bucket.tf_state.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "tf_state" {
  bucket = aws_s3_bucket.tf_state.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "tf_state" {
  bucket                  = aws_s3_bucket.tf_state.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Extra safety: explicitly deny non-TLS access
resource "aws_s3_bucket_policy" "tf_state_deny_insecure" {
  bucket = aws_s3_bucket.tf_state.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "DenyInsecureTransport"
        Effect    = "Deny"
        Principal = "*"
        Action    = "s3:*"
        Resource = [
          aws_s3_bucket.tf_state.arn,
          "${aws_s3_bucket.tf_state.arn}/*"
        ]
        Condition = {
          Bool = { "aws:SecureTransport" = "false" }
        }
      }
    ]
  })
}

############################
# STATE LOCK TABLE
############################

resource "aws_dynamodb_table" "tf_lock" {
  name         = "${local.project}-tf-lock"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "LockID"

  attribute {
    name = "LockID"
    type = "S"
  }
}

############################
# GITHUB OIDC PROVIDER
############################

resource "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"

  client_id_list = [
    "sts.amazonaws.com"
  ]

  # GitHub Actions OIDC thumbprint (current commonly used value)
  # If AWS ever rejects this in future, we’ll update it.
  thumbprint_list = [
    "6938fd4d98bab03faadb97b34396831e3780aea1"
  ]
}

############################
# IAM ROLE FOR GITHUB ACTIONS
############################

data "aws_iam_policy_document" "gha_assume_role" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.github.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    # Lock role assumption to your repo AND branch
    condition {
      test     = "StringLike"
      variable = "token.actions.githubusercontent.com:sub"
      values = [
        "repo:${local.github_org}/${local.github_repo}:ref:refs/heads/*",
        "repo:${local.github_org}/${local.github_repo}:pull_request"
      ]
    }
  }
}

resource "aws_iam_role" "gha_terraform" {
  name               = "${local.project}-gha-terraform"
  assume_role_policy = data.aws_iam_policy_document.gha_assume_role.json
}

# For now: admin so you can move fast. We’ll tighten later.
resource "aws_iam_role_policy_attachment" "gha_admin" {
  role       = aws_iam_role.gha_terraform.name
  policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}
