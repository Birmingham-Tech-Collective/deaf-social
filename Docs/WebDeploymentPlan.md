# Web App Deployment (UK-Only, S3 + CloudFront)

## Context

The React Native mobile app can also be built for web (Expo supports this). A pre-built `dist/` folder already exists from a previous build. Goal: Deploy this web app to AWS for UK-only access with minimal infrastructure.

**Constraints:**
- UK-only (no global CDN needed)
- Simple setup (no caching complexity)
- Auto-deploy on pushes to main
- Run after API deployment completes

---

## Architecture

```
GitHub Actions (on push to main)
    ↓
1. Build web: expo export -p web → dist/
2. Deploy: aws s3 sync dist/ s3://bucket/
3. CloudFront cache invalidation
    ↓
S3 bucket (static hosting, private)
    ↓
CloudFront distribution (HTTPS, eu-west-2)
    ↓
User accesses: https://yourdomain.com/
```

---

## Implementation Steps

### Phase 1: Terraform - S3 Bucket + CloudFront

**New file:** `infra/envs/dev/web.tf`

Create:
- S3 bucket for static files (private, versioning enabled)
- CloudFront distribution (HTTPS only, eu-west-2 origin)
- S3 bucket policy (CloudFront OAI access only)
- Output: CloudFront domain name

**Why simple:**
- Single region (eu-west-2) - no multi-region complexity
- No caching headers - just serve files
- No WAF, no custom domains yet (can add later)
- CloudFront required for HTTPS (Cognito + modern browsers)

### Phase 2: Terraform - Lambda IAM Policy

Update `infra/envs/dev/lambda.tf`:
- Add IAM policy for Lambda to write to S3 bucket
- (Or use GitHub Actions IAM role instead - simpler)

### Phase 3: GitHub Actions Workflow

**New file:** `.github/workflows/web-deploy.yml`

Requirements:
1. Trigger: After API deployment completes (`workflow_run`)
2. Checkout code
3. Setup Node.js + npm cache
4. Build web: `cd src/deaf-social-mobile && npx expo export -p web`
5. Deploy to S3: `aws s3 sync dist/ s3://bucket/`
6. Invalidate CloudFront cache
7. Use OIDC for AWS credentials (no stored secrets)

### Phase 4: Update CORS

Backend already has CORS configured. When you have a domain, update:
```json
"Cors:AllowedOrigins": ["https://yourdomain.com"]
```

For now, use CloudFront domain or localhost for testing.

### Phase 5: Environment Configuration

Web app uses same environment variables as mobile:
- `EXPO_PUBLIC_API_BASE_URL` - already set ✅
- `EXPO_PUBLIC_COGNITO_CLIENT_ID` - already set ✅
- `EXPO_PUBLIC_COGNITO_DOMAIN` - already set ✅

No changes needed - web build inherits from .env

---

## Critical Files

| Path | Purpose | Status |
|------|---------|--------|
| `infra/envs/dev/web.tf` | S3 + CloudFront | Create |
| `.github/workflows/web-deploy.yml` | Web deployment | Create |
| `src/deaf-social-mobile/dist/` | Pre-built web files | Already exists |
| `infra/envs/dev/outputs.tf` | Export CloudFront domain | Update |

---

## Deployment Flow

```
Push to main
    ↓
terraform-apply runs (API deployment)
    ↓
web-deploy.yml triggers (after terraform-apply succeeds)
    ↓
Build web: expo export -p web
    ↓
aws s3 sync dist/ to S3 bucket
    ↓
CloudFront cache invalidated (serves fresh files)
    ↓
✅ Live at: https://cloudfront-domain.cloudfront.net/
```

---

## Testing & Verification

1. **Local test:** `cd src/deaf-social-mobile && npx expo export -p web`
2. **Check dist folder:** `ls dist/` should show index.html + files
3. **Push to main** - watch GitHub Actions
4. **Access CloudFront domain** - should load app
5. **Test Cognito login** - should work with your Cognito domain
6. **Test location search** - should call API with CORS headers

---

## Future Enhancements (Not Now)

- Custom domain (Route 53 + ACM certificate)
- Cache headers for assets (immutable files get 1 year, HTML gets no-cache)
- Web monitoring (CloudWatch)
- Separate staging environment

---

## Files to Create/Modify

**Create:**
- `infra/envs/dev/web.tf` - S3 + CloudFront
- `.github/workflows/web-deploy.yml` - Deployment workflow

**Modify:**
- `infra/envs/dev/outputs.tf` - Export CloudFront domain + S3 bucket name

**No changes needed:**
- Backend code
- Mobile app code
- CORS config (already flexible)
