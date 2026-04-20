# Create this manually in SSM Parameter Store
# resource "aws_ssm_parameter" "db_connection_string" {
#   name        = var.db_connection_ssm_parameter_name
#   description = "Connection string for ${local.name_prefix} Neon database."
#   type        = "SecureString"
#   value       = "<YOUR_CONNECTION_STRING_HERE>"
#   overwrite   = true
#
#   tags = {
#     Name = "${local.name_prefix}-db-connection"
#   }
# }
