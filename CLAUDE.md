# Claude Code Guidelines

## Package Management

**Always use CLI tools to add packages** — never edit `.csproj` or `package.json` manually.

### .NET Backend
Use `dotnet add package` to add packages. This ensures latest stable versions are resolved correctly.

```bash
cd src/DeafSocial.Backend/DeafSocial.Backend.ServiceDefaults
dotnet add package PackageName
```

### Mobile Frontend
Use `npm add` or `bun add` (depending on package manager) to add packages.

```bash
npm add package-name
```

This prevents version conflicts, broken dependencies, and ensures compatibility with the rest of the dependency tree.

### iOS Native Dependencies (if ever ejecting to bare workflow)
The mobile app currently uses **Expo managed workflow** — no native `ios/` directory, no Podfile. If native map rendering is ever needed (e.g. `react-native-maps` with Google Maps provider), install the Google Maps iOS SDK via **Swift Package Manager only**. Google stopped releasing Maps/Places/Navigation SDKs on CocoaPods from version 11.0 onwards (Q2 2026). Do not add a CocoaPods dependency for any Google Maps Platform iOS SDK.

## API Gateway Routes

The catch-all `ANY /{proxy+}` route in `infra/envs/dev/apigw.tf` requires JWT auth. Any endpoint that must be publicly accessible (no token) needs an explicit route with `authorization_type = "NONE"` defined **before** the catch-all. Also add a matching `OPTIONS` route for CORS preflight. Forgetting this causes a 401 from API Gateway before the request reaches the Lambda.

## Git Hooks

A **pre-push hook** auto-formats Terraform files before pushing. It will:
1. Format all files in `infra/`
2. Stage changes if any formatting was applied
3. Block the push and ask you to push again

No manual action needed — just push normally.
Never use a worktree, always add code to the currently checked out branch.

## Mobile Testing

Journey tests live in `src/deaf-social-mobile/__tests__/journeys/`. Run them with:

```bash
cd src/deaf-social-mobile
npm test
```

### When to run tests
- After any change to `app/`, `components/`, `hooks/`, `api/`, `auth/`, `utils/`, or `contexts/`
- After adding or removing imports in any screen file (import errors cause blank screens in production)

### When to add tests
- Every new screen gets a journey test file covering its main render paths
- Every new conditional block gated on auth state or a feature flag needs a test for each branch
- Any bug fix that was caused by a missing import or incorrect conditional should get a regression test with a comment explaining what it catches and why it was missed before

### Test structure
- `__tests__/setup/handlers.ts` — default MSW handlers (guest view, all flags on)
- `__tests__/utils/fixtures.ts` — shared typed test data
- `__tests__/utils/renderWithProviders.tsx` — wraps with QueryClient, PaperProvider, ThemeContext, FeatureFlagsContext
- Override a single handler per test with `server.use(http.get(...))` — `afterEach` resets automatically
- Mock `@/hooks/useAuthMe` directly to control auth state; also mock `@/auth/auth` `getValidAccessToken` when the component makes `auth: "required"` API calls

## Backend Testing

Handler tests live in `src/DeafSocial.Backend/DeafSocial.Tests/Handlers/`. Repository tests live in `DeafSocial.Tests/Repositories/`. Run them with:

```bash
scripts/stop.sh   # stop Aspire first to release DLL locks
cd src/DeafSocial.Backend
dotnet test DeafSocial.Tests/DeafSocial.Tests.csproj
```

### When to add/update backend tests
- **Handler change** (new field on request/response, new guard, new repository call): update the corresponding `*Tests.cs` in `Handlers/`. Capture the `SearchEventsData` / command passed to the repo mock and assert every new field.
- **Repository change** (new filter, new sort, new query branch): add a fact in `Repositories/EventRepositoryTests.cs` (or the relevant file) that exercises the new branch against a real Postgres container. Cover both the positive case and the exclusion case (e.g. cancelled booking must not match).
- **Stale assertions**: if you rename or repurpose a field, find every test that asserts the old field and fix it — a test that passes while asserting the wrong thing is worse than no test.

### Shift-left rule
Tests are part of the same change, not a follow-up. A PR that adds or modifies backend behaviour without corresponding test updates is incomplete and must not be opened.