data "aws_availability_zones" "available" {
  state = "available"
}

locals {
  name_prefix = "${var.project}-${var.env}"
  azs         = slice(data.aws_availability_zones.available.names, 0, 2)

  vpc_cidr             = "10.10.0.0/16"
  public_subnet_cidrs  = ["10.10.0.0/24", "10.10.1.0/24"]
  private_subnet_cidrs = ["10.10.10.0/24", "10.10.11.0/24"]
}

# ----------------------------
# VPC
# ----------------------------
resource "aws_vpc" "this" {
  cidr_block           = local.vpc_cidr
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = {
    Name = "${local.name_prefix}-vpc"
  }
}

resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.this.id

  tags = {
    Name = "${local.name_prefix}-igw"
  }
}

# Public subnets
resource "aws_subnet" "public" {
  count                   = 2
  vpc_id                  = aws_vpc.this.id
  cidr_block              = local.public_subnet_cidrs[count.index]
  availability_zone       = local.azs[count.index]
  map_public_ip_on_launch = true

  tags = {
    Name = "${local.name_prefix}-public-${count.index + 1}"
  }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.this.id

  tags = {
    Name = "${local.name_prefix}-public-rt"
  }
}

resource "aws_route" "public_to_igw" {
  route_table_id         = aws_route_table.public.id
  destination_cidr_block = "0.0.0.0/0"
  gateway_id             = aws_internet_gateway.igw.id
}

resource "aws_route_table_association" "public_assoc" {
  count          = 2
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

# Private subnets
resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.this.id
  cidr_block        = local.private_subnet_cidrs[count.index]
  availability_zone = local.azs[count.index]

  tags = {
    Name = "${local.name_prefix}-private-${count.index + 1}"
  }
}

# NAT (simple + works for Lambda in VPC)
resource "aws_eip" "nat" {
  count  = var.enable_nat_gateway ? 1 : 0
  domain = "vpc"

  tags = {
    Name = "${local.name_prefix}-nat-eip"
  }
}

resource "aws_nat_gateway" "nat" {
  count         = var.enable_nat_gateway ? 1 : 0
  allocation_id = aws_eip.nat[0].id
  subnet_id     = aws_subnet.public[0].id

  tags = {
    Name = "${local.name_prefix}-nat"
  }

  depends_on = [aws_internet_gateway.igw]
}

resource "aws_route_table" "private" {
  vpc_id = aws_vpc.this.id

  tags = {
    Name = "${local.name_prefix}-private-rt"
  }
}

resource "aws_route" "private_to_nat" {
  count                  = var.enable_nat_gateway ? 1 : 0
  route_table_id         = aws_route_table.private.id
  destination_cidr_block = "0.0.0.0/0"
  nat_gateway_id         = aws_nat_gateway.nat[0].id
}

resource "aws_route_table_association" "private_assoc" {
  count          = 2
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private.id
}

# ----------------------------
# VPC Interface Endpoints
# Cheaper alternative to NAT Gateway for Lambda → AWS service traffic.
# Only created when enable_nat_gateway = false.
# Cost: ~$3.60/mo per endpoint (1 AZ) vs $23/mo for NAT.
# To revert to NAT: set enable_nat_gateway = true — these will be destroyed.
# ----------------------------

resource "aws_security_group" "vpc_endpoints" {
  count       = var.enable_nat_gateway ? 0 : 1
  name        = "${local.name_prefix}-vpc-endpoints-sg"
  description = "Allow HTTPS from Lambda SG to VPC interface endpoints"
  vpc_id      = aws_vpc.this.id

  ingress {
    from_port       = 443
    to_port         = 443
    protocol        = "tcp"
    security_groups = [aws_security_group.lambda.id]
  }

  tags = {
    Name = "${local.name_prefix}-vpc-endpoints-sg"
  }
}

# Secrets Manager endpoint — commented out (no RDS/Secrets Manager to reach)
# Uncomment if RDS is restored.
# resource "aws_vpc_endpoint" "secretsmanager" {
#   count               = var.enable_nat_gateway ? 0 : 1
#   vpc_id              = aws_vpc.this.id
#   service_name        = "com.amazonaws.${var.aws_region}.secretsmanager"
#   vpc_endpoint_type   = "Interface"
#   subnet_ids          = [aws_subnet.private[0].id]
#   security_group_ids  = [aws_security_group.vpc_endpoints[0].id]
#   private_dns_enabled = true
#   tags = {
#     Name = "${local.name_prefix}-secretsmanager-endpoint"
#   }
# }

# CloudWatch Logs endpoint — lets Lambda write logs without internet
resource "aws_vpc_endpoint" "cloudwatch_logs" {
  count               = var.enable_nat_gateway ? 0 : 1
  vpc_id              = aws_vpc.this.id
  service_name        = "com.amazonaws.${var.aws_region}.logs"
  vpc_endpoint_type   = "Interface"
  subnet_ids          = [aws_subnet.private[0].id]
  security_group_ids  = [aws_security_group.vpc_endpoints[0].id]
  private_dns_enabled = true

  tags = {
    Name = "${local.name_prefix}-logs-endpoint"
  }
}

# ----------------------------
# RDS: Postgres in private subnets — COMMENTED OUT to save ~$13/mo
# To restore: uncomment all blocks below down to the Secrets Manager section,
# uncomment the Secrets Manager section, uncomment the secretsmanager VPC
# endpoint above, and restore the Lambda env var + IAM policy in lambda.tf.
# ----------------------------

# resource "aws_db_subnet_group" "db" {
#   name       = "${local.name_prefix}-db-subnets"
#   subnet_ids = [for s in aws_subnet.private : s.id]
#   tags = {
#     Name = "${local.name_prefix}-db-subnet-group"
#   }
# }

# resource "aws_security_group" "db" {
#   name        = "${local.name_prefix}-db-sg"
#   description = "Postgres access (only from inside VPC for now)"
#   vpc_id      = aws_vpc.this.id
#   ingress {
#     from_port       = 5432
#     to_port         = 5432
#     protocol        = "tcp"
#     security_groups = [aws_security_group.lambda.id]
#   }
#   egress {
#     from_port   = 0
#     to_port     = 0
#     protocol    = "-1"
#     cidr_blocks = ["0.0.0.0/0"]
#   }
#   tags = {
#     Name = "${local.name_prefix}-db-sg"
#   }
# }

resource "aws_security_group" "lambda" {
  name        = "${local.name_prefix}-lambda-sg"
  description = "Security group for Lambda functions"
  vpc_id      = aws_vpc.this.id

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${local.name_prefix}-lambda-sg"
  }
}

# resource "random_password" "db_password" {
#   length           = 24
#   special          = true
#   override_special = "!#$%&()*+,-.:<=>?@[]^_{|}~"
#   keepers = {
#     stable = "v1"
#   }
# }

# resource "aws_db_instance" "postgres" {
#   identifier             = "${local.name_prefix}-postgres"
#   engine                 = "postgres"
#   engine_version         = "16"
#   instance_class         = var.db_instance_class
#   allocated_storage      = var.db_allocated_storage_gb
#   storage_encrypted      = true
#   db_name                = var.db_name
#   username               = var.db_username
#   password               = random_password.db_password.result
#   db_subnet_group_name   = aws_db_subnet_group.db.name
#   vpc_security_group_ids = [aws_security_group.db.id]
#   publicly_accessible    = false
#   skip_final_snapshot    = true
#   deletion_protection    = false
#   backup_retention_period = 0
#   multi_az               = false
#   tags = {
#     Name = "${local.name_prefix}-postgres"
#   }
# }

# ----------------------------
# Secrets Manager — COMMENTED OUT (no DB to store creds for)
# ----------------------------

# resource "aws_secretsmanager_secret" "db" {
#   name = "${local.name_prefix}/db"
#   tags = {
#     Name = "${local.name_prefix}-db-secret"
#   }
# }

# resource "aws_secretsmanager_secret_version" "db" {
#   secret_id = aws_secretsmanager_secret.db.id
#   secret_string = jsonencode({
#     host             = aws_db_instance.postgres.address
#     port             = aws_db_instance.postgres.port
#     dbname           = aws_db_instance.postgres.db_name
#     username         = aws_db_instance.postgres.username
#     password         = random_password.db_password.result
#     connectionString = "Host=${aws_db_instance.postgres.address};Port=${aws_db_instance.postgres.port};Database=${aws_db_instance.postgres.db_name};Username=${aws_db_instance.postgres.username};Password=${random_password.db_password.result};Ssl Mode=Require;Trust Server Certificate=true"
#   })
# }
