# Infrastructure (Terraform) Guidelines

## API Gateway Routes

The catch-all `ANY /{proxy+}` route in `infra/envs/dev/apigw.tf` requires JWT auth. Any endpoint that must be publicly accessible (no token) needs an entry in the `local.public_routes` map at the top of `apigw.tf` — a single `for_each`-generated `aws_apigatewayv2_route.public` resource creates the route with `authorization_type = "NONE"`, placed before the catch-all.

Do **not** add a per-endpoint OPTIONS route. CORS preflight for every path — public or JWT-protected — is already handled by the single `options_all` route (`OPTIONS /{proxy+}`, `authorization_type = "NONE"`). A per-endpoint OPTIONS route would just duplicate it.

Forgetting to add a public route entry causes a 401 from API Gateway before the request reaches the Lambda.

## Git Hooks

A **pre-push hook** auto-formats Terraform files before pushing. It will:
1. Format all files in `infra/`
2. Stage changes if any formatting was applied
3. Block the push and ask you to push again

No manual action needed — just push normally.
