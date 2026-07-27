# Infrastructure (Terraform) Guidelines

## API Gateway Routes

The catch-all `ANY /{proxy+}` route in `infra/envs/dev/apigw.tf` requires JWT auth. Any endpoint that must be publicly accessible (no token) needs an explicit route with `authorization_type = "NONE"` defined **before** the catch-all. Also add a matching `OPTIONS` route for CORS preflight. Forgetting this causes a 401 from API Gateway before the request reaches the Lambda.

## Git Hooks

A **pre-push hook** auto-formats Terraform files before pushing. It will:
1. Format all files in `infra/`
2. Stage changes if any formatting was applied
3. Block the push and ask you to push again

No manual action needed — just push normally.
