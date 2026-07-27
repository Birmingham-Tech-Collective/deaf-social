# Mobile (Expo/React Native) Guidelines

## Package Management

Use `npm add` or `bun add` (depending on package manager) to add packages — never edit `package.json` manually.

```bash
npm add package-name
```

This prevents version conflicts, broken dependencies, and ensures compatibility with the rest of the dependency tree.

### iOS Native Dependencies (if ever ejecting to bare workflow)

The mobile app currently uses **Expo managed workflow** — no native `ios/` directory, no Podfile. If native map rendering is ever needed (e.g. `react-native-maps` with Google Maps provider), install the Google Maps iOS SDK via **Swift Package Manager only**. Google stopped releasing Maps/Places/Navigation SDKs on CocoaPods from version 11.0 onwards (Q2 2026). Do not add a CocoaPods dependency for any Google Maps Platform iOS SDK.

## Testing

Journey tests live in `__tests__/journeys/`. Run them with:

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
