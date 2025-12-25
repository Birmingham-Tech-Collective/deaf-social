terraform {
  backend "s3" {
    bucket         = "deaf-social-tfstate-159749281219"
    key            = "envs/dev/terraform.tfstate"
    region         = "eu-west-2"
    dynamodb_table = "deaf-social-tf-lock"
    encrypt        = true
  }
}
