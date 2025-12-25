variable "project" {
  type    = string
  default = "deaf-social"
}

variable "env" {
  type    = string
  default = "dev"
}

variable "aws_region" {
  type    = string
  default = "eu-west-2"
}

variable "db_name" {
  type    = string
  default = "deafsocial"
}

variable "db_username" {
  type    = string
  default = "appuser"
}

# Keep this small for dev. You can bump later.
variable "db_instance_class" {
  type    = string
  default = "db.t4g.micro"
}

variable "db_allocated_storage_gb" {
  type    = number
  default = 20
}

variable "enable_nat_gateway" {
  type    = bool
  default = true
}
