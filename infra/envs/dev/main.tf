locals {
  project = "deaf-social"
  env     = "dev"
}

resource "aws_s3_bucket" "dev_app_bucket" {
  bucket = "${local.project}-${local.env}-app-159749281219"
}

resource "aws_s3_bucket_public_access_block" "dev_app_bucket" {
  bucket                  = aws_s3_bucket.dev_app_bucket.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "dev_app_bucket" {
  bucket = aws_s3_bucket.dev_app_bucket.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}
