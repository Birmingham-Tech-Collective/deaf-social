resource "neon_project" "main" {
  name       = var.neon_project_name
  pg_version = var.neon_pg_version
  region_id  = var.neon_region_id
  org_id     = var.neon_org_id
  # Neon free plan maximum retention window is 6 hours.
  history_retention_seconds = 21600

  branch {
    name          = var.env
    database_name = var.neon_database_name
    role_name     = var.neon_role_name
  }
}

resource "neon_endpoint" "main" {
  project_id = neon_project.main.id
  branch_id  = neon_project.main.default_branch_id
  type       = "read_write"
}

resource "neon_role" "app" {
  project_id = neon_project.main.id
  branch_id  = neon_project.main.default_branch_id
  name       = var.neon_role_name
}

resource "neon_database" "main" {
  project_id = neon_project.main.id
  branch_id  = neon_project.main.default_branch_id
  name       = var.neon_database_name
  owner_name = neon_role.app.name
}

resource "aws_ssm_parameter" "db_connection_string" {
  name        = var.db_connection_ssm_parameter_name
  description = "Connection string for ${local.name_prefix} Neon database."
  type        = "SecureString"
  value       = "Host=${neon_endpoint.main.host};Port=5432;Database=${neon_database.main.name};Username=${neon_role.app.name};Password=${neon_role.app.password};SSL Mode=Require;Trust Server Certificate=true"
  overwrite   = true

  tags = {
    Name = "${local.name_prefix}-db-connection"
  }
}
