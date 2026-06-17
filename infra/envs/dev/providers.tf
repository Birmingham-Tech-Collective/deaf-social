provider "aws" {
  region = var.aws_region
}

# CloudFront requires its ACM certificate to live in us-east-1,
# regardless of where the rest of the stack runs.
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"
}
