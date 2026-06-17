# ----------------------------
# Custom domain (deafsocial.co.uk)
# ----------------------------
#
# The domain is registered through Route 53, which already created the hosted
# zone and delegated the nameservers to it. Terraform looks that zone up below
# (it does not manage the zone itself), then adds cert-validation and alias
# records into it.

locals {
  web_domain = var.root_domain          # deafsocial.co.uk
  www_domain = "www.${var.root_domain}" # www.deafsocial.co.uk
  api_domain = "api.${var.root_domain}" # api.deafsocial.co.uk
}

data "aws_route53_zone" "primary" {
  name         = var.root_domain
  private_zone = false
}

# ----------------------------
# ACM certificate for CloudFront (MUST be in us-east-1)
# Covers the apex and www.
# ----------------------------
resource "aws_acm_certificate" "web" {
  provider                  = aws.us_east_1
  domain_name               = local.web_domain
  subject_alternative_names = [local.www_domain]
  validation_method         = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "web_cert_validation" {
  for_each = {
    for dvo in aws_acm_certificate.web.domain_validation_options : dvo.domain_name => {
      name   = dvo.resource_record_name
      record = dvo.resource_record_value
      type   = dvo.resource_record_type
    }
  }

  zone_id = data.aws_route53_zone.primary.zone_id
  name    = each.value.name
  type    = each.value.type
  records = [each.value.record]
  ttl     = 60

  allow_overwrite = true
}

resource "aws_acm_certificate_validation" "web" {
  provider                = aws.us_east_1
  certificate_arn         = aws_acm_certificate.web.arn
  validation_record_fqdns = [for r in aws_route53_record.web_cert_validation : r.fqdn]
}

# ----------------------------
# ACM certificate for API Gateway (same region as the API: eu-west-2)
# ----------------------------
resource "aws_acm_certificate" "api" {
  domain_name       = local.api_domain
  validation_method = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "api_cert_validation" {
  for_each = {
    for dvo in aws_acm_certificate.api.domain_validation_options : dvo.domain_name => {
      name   = dvo.resource_record_name
      record = dvo.resource_record_value
      type   = dvo.resource_record_type
    }
  }

  zone_id = data.aws_route53_zone.primary.zone_id
  name    = each.value.name
  type    = each.value.type
  records = [each.value.record]
  ttl     = 60

  allow_overwrite = true
}

resource "aws_acm_certificate_validation" "api" {
  certificate_arn         = aws_acm_certificate.api.arn
  validation_record_fqdns = [for r in aws_route53_record.api_cert_validation : r.fqdn]
}

# ----------------------------
# Alias records
# ----------------------------

# Apex -> CloudFront
resource "aws_route53_record" "web_apex" {
  zone_id = data.aws_route53_zone.primary.zone_id
  name    = local.web_domain
  type    = "A"

  alias {
    name                   = aws_cloudfront_distribution.web.domain_name
    zone_id                = aws_cloudfront_distribution.web.hosted_zone_id
    evaluate_target_health = false
  }
}

# www -> CloudFront
resource "aws_route53_record" "web_www" {
  zone_id = data.aws_route53_zone.primary.zone_id
  name    = local.www_domain
  type    = "A"

  alias {
    name                   = aws_cloudfront_distribution.web.domain_name
    zone_id                = aws_cloudfront_distribution.web.hosted_zone_id
    evaluate_target_health = false
  }
}

# api -> API Gateway regional domain
resource "aws_route53_record" "api" {
  zone_id = data.aws_route53_zone.primary.zone_id
  name    = local.api_domain
  type    = "A"

  alias {
    name                   = aws_apigatewayv2_domain_name.api.domain_name_configuration[0].target_domain_name
    zone_id                = aws_apigatewayv2_domain_name.api.domain_name_configuration[0].hosted_zone_id
    evaluate_target_health = false
  }
}

# ----------------------------
# Outputs
# ----------------------------
output "web_url" {
  value       = "https://${local.web_domain}"
  description = "Public web app URL"
}

output "api_url" {
  value       = "https://${local.api_domain}"
  description = "Public API base URL"
}
