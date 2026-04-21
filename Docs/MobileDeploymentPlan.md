# Expo Mobile App Deployment to EAS Preview

## Context

Currently, the deaf-social project has:
- A working .NET 10 backend deployed via GitHub Actions (terraform-apply.yml)
- An Expo React Native mobile app with no automated deployment
- Environment variables configured locally (.env file) but not for CI/CD
- Preference for EAS Preview distribution (Android APK builds)

**Goal:** Automate Android beta deployments via GitHub Actions on pushes to main, running after the API deployment completes.

**Note:** iOS deployment deferred (requires paid Apple Developer account). Android-only for now.

**Constraint:** Same environment variables for all builds (no separate dev/prod configs).

---

## Prerequisites & Account Setup

Before implementing the GitHub Actions workflow, the following must be set up manually:

### 1. Expo (EAS) Account
- **Action:** Create free Expo account at https://expo.dev if not already done
- **Result:** You'll get an access token for API authentication

### 2. Register App with EAS
- **Action:** Run `npx eas-cli build --platform all` locally first to register the app (must be done once before CI/CD)
- **Location:** `src/deaf-social-mobile/`
- **Output:** Creates `eas.json` with build configuration

### 3. GitHub Secrets & Variables Setup

**Secrets:**
| Secret Name | Value | Where to Get |
|-----------|-------|-----------|
| `EAS_TOKEN` | Expo CLI access token | https://expo.dev/settings/tokens |

**Note:** API key is automatically fetched from SSM Parameter Store during builds

---

## Implementation Plan

### Phase 1: Create EAS Configuration File

**File:** `src/deaf-social-mobile/eas.json` (NEW)

Structure for EAS Preview Android builds with environment variables:
```json
{
  "build": {
    "preview": {
      "env": {
        "EXPO_PUBLIC_API_BASE_URL": "https://1fva8fu3hd.execute-api.eu-west-2.amazonaws.com/",
        "EXPO_PUBLIC_COGNITO_CLIENT_ID": "3e17mbmrm7j629hk5h1kfn6hl4",
        "EXPO_PUBLIC_COGNITO_DOMAIN": "https://deaf-social-dev-qfb425.auth.eu-west-2.amazoncognito.com"
      },
      "android": {
        "buildType": "apk"
      }
    }
  }
}
```

**Note:** Android APK only (iOS requires paid Apple Developer account)

### Phase 2: Create GitHub Actions Workflow

**File:** `.github/workflows/mobile-deploy.yml` (NEW)

Requirements:
1. Trigger: On push to main (in `src/deaf-social-mobile/` OR manual dispatch)
2. Run after terraform-apply completes (depends on API being deployed)
3. Use Ubuntu runner (EAS supports it)
4. Steps:
   - Checkout code
   - Setup Node.js
   - Install Expo CLI + EAS CLI
   - Authenticate to EAS with token (from GitHub secret)
   - Load environment variables from `.env` file
   - Build for iOS + Android in parallel
   - Submit builds to EAS Preview
   - Post build links to workflow summary

### Phase 3: Environment Variable Strategy

**Current state:** `.env` file with local hardcoded values

**Solution:** Use GitHub Actions to replace env vars at build time:
1. Keep `.env` in repo with placeholder values (or use GitHub variables)
2. In the workflow, set environment variables before build:
   ```bash
   export EXPO_PUBLIC_API_BASE_URL=${{ vars.EXPO_PUBLIC_API_BASE_URL }}
   export EXPO_PUBLIC_COGNITO_CLIENT_ID=${{ secrets.EXPO_PUBLIC_COGNITO_CLIENT_ID }}
   export EXPO_PUBLIC_COGNITO_DOMAIN=${{ secrets.EXPO_PUBLIC_COGNITO_DOMAIN }}
   ```
3. Add to GitHub repository variables (Settings → Secrets and Variables):
   - `EXPO_PUBLIC_API_BASE_URL` (public variable)
   - `EXPO_PUBLIC_COGNITO_CLIENT_ID` (could be secret or variable)
   - `EXPO_PUBLIC_COGNITO_DOMAIN` (could be secret or variable)

---

## Critical Files

| Path | Purpose | Status |
|------|---------|--------|
| `src/deaf-social-mobile/eas.json` | EAS build configuration | Create |
| `.github/workflows/mobile-deploy.yml` | CI/CD pipeline for mobile | Create |
| `src/deaf-social-mobile/.env` | Local dev environment | Update with prod URLs |
| `.github/workflows/terraform-apply.yml` | Existing API deployment | Reference (mobile runs after) |

---

## Environment Variable Flow

```
.env (local dev)
    ↓
GitHub Variables/Secrets
    ↓
mobile-deploy.yml (exports vars)
    ↓
eas.json & build process
    ↓
EAS Build Service
    ↓
EAS Preview (shareable links)
```

---

## Testing & Verification

### Before Deploying:
1. Manually run `npx eas build --platform android --profile preview` locally (creates/validates eas.json)
2. Verify build appears in https://expo.dev/projects/<username>/builds

### After GitHub Workflow Created:
1. Push a change to `src/deaf-social-mobile/` on main branch
2. Watch `.github/workflows/mobile-deploy.yml` execute in GitHub Actions
3. Verify Android APK build appears in EAS dashboard

### Post-Build Verification:
- Download APK from EAS Preview dashboard
- Test on physical Android device or emulator
- Verify API connectivity with correct base URL
- Verify Cognito login flow works with correct credentials

---

## Known Limitations & Future Work

- **Android Only:** iOS deployment deferred (requires paid Apple Developer account)
- **No Google Play Store:** Current setup uses EAS APK preview only (free distribution)
- **App Signing:** Not yet configured (required for Play Store later)
- **Versioning:** No automated version bumping (manual in app.json currently)
- **iOS Support:** Apple Developer account + certificates required for future phase 2

---

## Guest Endpoint Security

**Guest endpoints are protected by CORS + rate limiting:**

1. **CORS** - Only requests from allowed origins can access guest endpoints
   - Configuration: `Cors:AllowedOrigins` in appsettings.json
   - Default: localhost:3000, localhost:5173 (for local web development)
   - Prevents cross-origin abuse from other websites

2. **Rate Limiting** - Guest endpoints limited to 100 requests per minute per IP
   - Policy: "guest" (fixed window, 100 permits/min)
   - Prevents hammering/DoS attacks
   - Automatically applied to `/locations/*` endpoints

This ensures:
- ✅ Web users from your domain can access guest endpoints
- ✅ Mobile apps can access guest endpoints (CORS doesn't apply)
- ✅ Casual cross-origin attacks are blocked by CORS
- ✅ Abuse/DoS attacks are limited by rate limiting
- ✅ No API keys to manage or rotate

---

## Dependencies

- GitHub Actions workflow depends on: API deployment completing first (terraform-apply.yml)
- No circular dependencies
- Mobile deployment can run independently after API is ready
