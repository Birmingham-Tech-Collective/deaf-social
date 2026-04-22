# Plan: Implement Feature Flags Service

## Context
Building a feature switch system to control access during development/testing. Primary use case: gate application access globally and new features like CreateEvent. The system needs to restrict usage while the app is being built while also enabling gradual rollout of new features to users.

**User Requirements:**
- **ApplicationAccess flag**: Allow login, but gate all authenticated API calls to an allowed users list
- **CreateEvent flag**: Gate the event creation feature (implicitly gates location autocomplete and image uploads)
- **Mobile integration**: Mobile app queries `/me/feature-flags` endpoint to conditionally hide UI
- **Feature flag provider**: ConfigCat (free tier, SaaS, no infrastructure)

## Solution: ConfigCat + Local Config Fallback

**Recommendation:** Use **ConfigCat** with local configuration fallback for development/testing.

**Why ConfigCat:**
- Free tier: 500 feature flag evaluations/month - perfect for dev/testing phase
- Zero infrastructure overhead - hosted SaaS
- Dashboard UI for easy flag toggling (no code restarts needed)
- Real-time updates (SDKs cache locally, poll for updates)
- Simple .NET SDK (one NuGet package)
- Scales to paid tiers if needed ($15/month+ for production volume)
- Easier than self-hosting Unleash

**Local fallback:** For offline development, use local config (appsettings.json) that works when ConfigCat is unreachable. Same `IFeatureFlagService` interface supports both.

## Implementation Approach

### 1. Create Feature Flags Service Interface
**Files to create:**
- `src/DeafSocial.Backend/DeafSocial.Domain/Abstractions/Services/IFeatureFlagService.cs`

```csharp
public interface IFeatureFlagService
{
    /// <summary>
    /// Check if a feature flag is enabled for the current user/context.
    /// </summary>
    /// <param name="featureName">Feature flag key (e.g., "ApplicationAccess", "CreateEvent")</param>
    /// <param name="userId">User ID for user-targeted flags (optional, Guid.Empty for anonymous)</param>
    /// <returns>True if feature is enabled, false otherwise</returns>
    Task<bool> IsEnabledAsync(string featureName, Guid userId = default);

    /// <summary>
    /// Get all enabled features for a user (for mobile client caching).
    /// </summary>
    Task<Dictionary<string, bool>> GetAllFeaturesAsync(Guid userId);
}
```

**Why this design:**
- Simple contract that works with any backend (local config, ConfigCat, etc.)
- `Task`-based for future extensibility (network calls to ConfigCat)
- Optional userId supports both global flags and user-targeted flags
- Mobile app can cache the dictionary in TanStack Query

### 2. Implement ConfigCat Provider with Local Fallback
**Files to create:**
- `src/DeafSocial.Backend/DeafSocial.Infrastructure/FeatureFlags/ConfigCatFeatureFlagService.cs`
- `src/DeafSocial.Backend/DeafSocial.Infrastructure/FeatureFlags/LocalFeatureFlagService.cs` (fallback)
- `src/DeafSocial.Backend/DeafSocial.Infrastructure/FeatureFlags/FeatureFlagOptions.cs`
- `src/DeafSocial.Backend/DeafSocial.Infrastructure/FeatureFlags/FeatureFlagsModule.cs`

**FeatureFlagOptions.cs:**
```csharp
public sealed class FeatureFlagOptions
{
    /// <summary>ConfigCat SDK key. Get from https://app.configcat.com/</summary>
    public string ConfigCatSdkKey { get; set; } = string.Empty;

    /// <summary>
    /// Local fallback flags (when ConfigCat is unavailable).
    /// Structure: { "FeatureName": true/false, ... }
    /// </summary>
    public Dictionary<string, bool> LocalFallbackFlags { get; set; } = new();

    /// <summary>
    /// User-specific flag overrides (local only).
    /// Structure: { "UserId": { "FeatureName": true/false }, ... }
    /// </summary>
    public Dictionary<string, Dictionary<string, bool>> UserOverrides { get; set; } = new();
}
```

**ConfigCatFeatureFlagService.cs:**
- Uses ConfigCat .NET SDK (NuGet: `ConfigCat.Client`)
- Initialized with SDK key from `appsettings:FeatureFlags:ConfigCatSdkKey`
- Falls back to `LocalFeatureFlagService` if ConfigCat unreachable
- Caches locally (ConfigCat SDK handles this)
- Supports user targeting: `IsEnabledAsync("CreateEvent", userId)` passes user ID to ConfigCat for targeting rules

**FeatureFlagsModule.cs (DI registration):**
- Register `IFeatureFlagService` as singleton
- If ConfigCat key provided → use `ConfigCatFeatureFlagService`
- If not provided → use `LocalFeatureFlagService` (dev mode)
- Log which implementation is active at startup

### 3. Middleware: AllowedUsers Access Gate
**File to create:**
- `src/DeafSocial.Backend/DeafSocial.API/Middleware/ApplicationAccessMiddleware.cs`

This middleware allows **unauthenticated requests** (login/auth) but gates **authenticated API calls** to an allowed users list.

```csharp
public sealed class ApplicationAccessMiddleware : IMiddleware
{
    private readonly IFeatureFlagService _featureFlagService;
    private readonly ILogger<ApplicationAccessMiddleware> _logger;

    public ApplicationAccessMiddleware(IFeatureFlagService featureFlagService, ILogger<ApplicationAccessMiddleware> logger)
    {
        _featureFlagService = featureFlagService;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context, RequestDelegate next)
    {
        // Skip checks for health/auth endpoints
        if (IsPublicEndpoint(context.Request.Path))
        {
            await next(context);
            return;
        }

        // If user is authenticated, check ApplicationAccess flag
        var currentUser = context.RequestServices.GetService<CurrentUser>();
        if (currentUser?.IsAuthenticated == true)
        {
            var hasAccess = await _featureFlagService.IsEnabledAsync("ApplicationAccess", currentUser.UserId);
            if (!hasAccess)
            {
                _logger.LogWarning("Access denied for user {UserId}. Not in allowed users list.", currentUser.UserId);
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                context.Response.ContentType = "application/json";
                await context.Response.WriteAsJsonAsync(new
                {
                    error = "You don't have access to this application yet",
                    message = "Contact the administrator for access"
                });
                return;
            }
        }

        await next(context);
    }

    private static bool IsPublicEndpoint(PathString path)
    {
        // These endpoints don't require application access
        var publicPaths = new[]
        {
            "/health",
            "/alive",
            "/auth",           // Auth endpoints
            "/swagger",        // API docs
        };

        return publicPaths.Any(p => path.StartsWithSegments(p));
    }
}
```

**In ConfigCat dashboard:**
1. Create flag: `ApplicationAccess` (type: boolean)
2. Set targeting rule: Check "Application access enabled" in flag settings
3. Add users by ID: List of Cognito `sub` values (GUIDs) of allowed users
4. Example: `11111111-1111-1111-1111-111111111111` (user_id from login)

**User workflow:**
1. Mobile app shows login screen (not blocked)
2. User logs in with Google → gets JWT with `sub` claim (their user ID)
3. Mobile calls any API → middleware checks if user's ID is in ApplicationAccess allowlist
4. If not allowed → returns 403 with message "You don't have access to this application yet"
5. Admin adds user to allowlist in ConfigCat dashboard → user can access on next request

**Pipeline placement:** In `Program.cs`, add after CORS but before other middleware:
```csharp
app.UseCors();
app.UseMiddleware<ApplicationAccessMiddleware>();
app.UseMiddleware<ExceptionLoggingMiddleware>();
// ... rest of pipeline
```

### 4. Handler-Level: CreateEvent Flag
**Modify:** `src/DeafSocial.Backend/DeafSocial.Application/Events/CreateEvent.cs`

Add `IFeatureFlagService` to handler constructor:
```csharp
public sealed class Handler : IRequestHandler<Command, Result<Guid>>
{
    private readonly IEventRepository _eventRepository;
    private readonly IFeatureFlagService _featureFlagService;

    public Handler(IEventRepository eventRepository, IFeatureFlagService featureFlagService)
    {
        _eventRepository = eventRepository;
        _featureFlagService = featureFlagService;
    }

    public async Task<Result<Guid>> Handle(Command command, CancellationToken cancellationToken)
    {
        if (!command.CurrentUser.IsAuthenticated)
            return Result.Unauthorized();

        // Check feature flag
        var isCreateEventEnabled = await _featureFlagService.IsEnabledAsync("CreateEvent", command.CurrentUser.UserId);
        if (!isCreateEventEnabled)
            return Result.Forbidden("Event creation is not available");

        // ... continue with existing logic
    }
}
```

**Pattern:** Same flag check works for location autocomplete and image uploads since they're called from the CreateEvent form.

### 5. Mobile App Integration: /me/feature-flags Endpoint
**Modify:** `src/DeafSocial.Backend/DeafSocial.API/Endpoints/MeEndpoints.cs`

Add new endpoint to return all enabled features:
```csharp
group.MapGet("/feature-flags", GetFeatureFlags)
    .RequireAuthorization()
    .WithName("GetFeatureFlags")
    .Produces<Dictionary<string, bool>>();

private static async Task<IResult> GetFeatureFlags(
    [FromServices] CurrentUser currentUser,
    [FromServices] IFeatureFlagService featureFlagService)
{
    var flags = await featureFlagService.GetAllFeaturesAsync(currentUser.UserId);
    return Results.Ok(flags);
}
```

**Mobile app usage:**
1. After successful auth, query endpoint: `apiFetch("/me/feature-flags", { auth: "required" })`
2. Cache result in React Query: `useQuery({ queryKey: ["featureFlags"], ... })`
3. Create context provider for feature flags (similar to `ThemeContext` in `_layout.tsx`)
4. Conditionally render buttons:
   ```typescript
   const { data: featureFlags } = useQuery(...);
   return (
     <>
       {featureFlags?.CreateEvent && <Button onPress={() => navigateTo('create-event')} />}
     </>
   );
   ```

### 6. Configuration Files

**appsettings.json (production - uses ConfigCat):**
```json
{
  "FeatureFlags": {
    "ConfigCatSdkKey": "YOUR_CONFIGCAT_SDK_KEY_HERE",
    "LocalFallbackFlags": {
      "ApplicationAccess": true,
      "CreateEvent": true
    },
    "UserOverrides": {}
  }
}
```

**appsettings.Development.json (development - local only, no ConfigCat needed):**
```json
{
  "FeatureFlags": {
    "ConfigCatSdkKey": "",
    "LocalFallbackFlags": {
      "ApplicationAccess": true,
      "CreateEvent": true
    }
  }
}
```

**Lambda environment variables (deployed testing):**
```
FeatureFlags__ConfigCatSdkKey=YOUR_CONFIGCAT_SDK_KEY
FeatureFlags__LocalFallbackFlags__ApplicationAccess=true
FeatureFlags__LocalFallbackFlags__CreateEvent=true
```

**Quick testing workflow:**

1. **Dev mode** (local only, no ConfigCat needed):
   - Edit `appsettings.Development.json`
   - Set `LocalFallbackFlags.ApplicationAccess = true` to allow all authenticated users
   - Set `LocalFallbackFlags.ApplicationAccess = false` to deny all (except public endpoints)
   - Restart app

2. **With ConfigCat** (production-like, user targeting):
   - Sign up free at https://app.configcat.com/
   - Create a feature flag `ApplicationAccess` (type: on/off)
   - Set up targeting rule:
     - Add user IDs (Cognito `sub` values) to "Serve true to" list
     - Example: `11111111-1111-1111-1111-111111111111`
   - Changes take effect in seconds (SDK polls ConfigCat for updates)
   - **Getting user IDs for your allowlist:**
     - After user logs in, check CloudWatch logs for their `UserId` from RequestContext
     - Or query database: `SELECT "CognitoId" FROM "Users"` (if using Cognito sub as ID)

### 7. Register in Program.cs
**Location:** `src/DeafSocial.Backend/DeafSocial.API/Program.cs`

Add after auth module:
```csharp
builder.Services.AddFeatureFlags(builder.Configuration);

// Then in middleware setup:
app.UseCors();
app.UseMiddleware<ApplicationAccessMiddleware>();
app.UseMiddleware<ExceptionLoggingMiddleware>();
```

## Critical Files to Create/Modify

### New Files:
1. `src/DeafSocial.Backend/DeafSocial.Domain/Abstractions/Services/IFeatureFlagService.cs` - Service interface
2. `src/DeafSocial.Backend/DeafSocial.Infrastructure/FeatureFlags/FeatureFlagOptions.cs` - Options class
3. `src/DeafSocial.Backend/DeafSocial.Infrastructure/FeatureFlags/LocalFeatureFlagService.cs` - Implementation
4. `src/DeafSocial.Backend/DeafSocial.Infrastructure/FeatureFlags/FeatureFlagsModule.cs` - DI registration
5. `src/DeafSocial.Backend/DeafSocial.API/Middleware/ApplicationAccessMiddleware.cs` - Global access gate

### Modified Files:
1. `src/DeafSocial.Backend/DeafSocial.API/Program.cs` - Register module, add middleware
2. `src/DeafSocial.Backend/DeafSocial.Application/Events/CreateEvent.cs` - Add flag check
3. `src/DeafSocial.Backend/DeafSocial.API/Endpoints/MeEndpoints.cs` - Add `/me/feature-flags` endpoint
4. `src/DeafSocial.Backend/DeafSocial.API/appsettings.json` - Add FeatureFlags config section
5. `src/DeafSocial.Backend/DeafSocial.API/appsettings.Development.json` - Dev overrides
6. `src/deaf-social-mobile/app/_layout.tsx` - Add FeatureFlags context provider
7. `src/deaf-social-mobile/hooks/useFeatureFlags.ts` - New hook for consuming flags

## Future: Upgrade to ConfigCat for Production Scale

Current plan uses **ConfigCat service** for all environments:

1. **Development/Testing Phase** (Current):
   - Use ConfigCat free tier (500 evaluations/month)
   - Local fallback config in appsettings.json for offline work
   - Toggle flags in ConfigCat dashboard - instant updates (no restart needed)

2. **Production Scale** (When traffic exceeds 500/month):
   - Upgrade ConfigCat to paid tier ($15-$299/month depending on volume)
   - No code changes - same SDK, just higher evaluation limit
   - All advanced features available: user targeting, A/B testing, analytics

3. **Architecture advantages:**
   - `IFeatureFlagService` interface is ConfigCat-agnostic
   - Could swap to another provider later without code changes
   - Local fallback works offline
   - ConfigCat SDK handles caching and updates automatically

## Verification Plan

### 1. Test ApplicationAccess Middleware (User Allowlist)
- **Without user in allowlist:**
  - Login with Google/test credentials
  - Get user ID from Cognito token (`sub` claim)
  - Call `GET /events` with auth header
  - Should receive 403 Forbidden: `"You don't have access to this application yet"`

- **After adding to allowlist:**
  - Add user ID to `ApplicationAccess` flag in ConfigCat (or local config)
  - Call `GET /events` again
  - Should succeed (returns 200 with events)

- **Public endpoints should work without auth:**
  - `GET /health` → 200 OK (no auth needed, publicly available)
  - `POST /auth/login` → 200 (login endpoint, accessible before adding to allowlist)

### 2. Test CreateEvent Flag
- Set `FeatureFlags:LocalFallbackFlags:CreateEvent` to `false`
- Call `POST /events` with valid auth
- Should receive 403 Forbidden: `"Event creation is not available"`
- Set flag back to `true`, should work normally

### 3. Test Mobile Feature Flags Endpoint
- Authenticate mobile app
- Call `GET /me/feature-flags`
- Should return: `{ "ApplicationAccess": true, "CreateEvent": true, ... }`
- Toggle flag in appsettings, restart backend
- Mobile queries again, sees updated flags

### 4. Test Mobile UI Integration
- Feature flag off: CreateEvent button hidden
- Feature flag on: CreateEvent button visible
- Tap button → navigates to create event form

### 5. Test User-Specific Overrides
- Set `FeatureFlags:UserOverrides:["user-id"]` with specific flags
- That user sees different feature set than others
- Useful for beta testing with specific users

## Architecture Decisions

| Decision | Rationale |
|----------|-----------|
| ConfigCat + local fallback | SaaS (no infra). Free tier perfect for dev/testing. Fallback for offline work. |
| Interface-based service | Swap implementations without code changes (ConfigCat → other provider if needed). |
| Conditional registration | If SDK key empty → use local service. If key present → use ConfigCat. No env detection needed. |
| Middleware for AppAccess | Apply globally without touching individual handlers. Cleaner user experience. |
| Handler injection for CreateEvent | Fine-grained control per feature. Handler can decide response (403 vs error). |
| Mobile caches flags in React Query | Reduces API calls. Flags rarely change. Respects cache stale time. |
| User ID in flag checks | Supports future user targeting in ConfigCat (e.g., "rollout to 10% of users"). |
| Environment variable config | Lambda-friendly. Same pattern as existing MediaStorage, ExternalApi config. |

## Configuration Pattern
Following existing conventions in codebase:
- Options class: `FeatureFlagOptions.cs`
- Config key: `appsettings.json > "FeatureFlags"`
- Env vars: `FeatureFlags__ConfigCatSdkKey` (underscores for JSON nesting)
- Module pattern: `FeatureFlagsModule.AddFeatureFlags()`
- Same as `MediaStorageModule`, `ExternalApiModule`, `AuthModule`

## Future Considerations (ConfigCat Paid Tier)
- User targeting rules (rollout to % of users) - ConfigCat supports
- Targeting conditions (e.g., only users with email @example.com) - ConfigCat supports
- A/B testing (variant flags) - ConfigCat supports
- Audit log (who changed what flag when) - ConfigCat provides
- Flag analytics & metrics - ConfigCat provides
- Slack/Teams notifications on flag changes - ConfigCat integrations
- All available in paid tiers starting at $15/month
