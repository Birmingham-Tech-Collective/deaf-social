terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.0"
    }

    neon = {
      source  = "kislerdm/neon"
      version = "0.6.1"
    }
  }
}
