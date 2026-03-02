# Deaf Social — Agent Context

A community platform for Deaf/hard-of-hearing users. React Native mobile app + .NET 10 backend.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Mobile | React Native (Expo), Expo Router, TanStack Query, React Native Paper |
| Backend | ASP.NET Core 10 Minimal APIs, MediatR (CQRS), Ardalis.Result, EF Core 10 |
| Database | PostgreSQL 16 + PostGIS (spatial queries) |
| Auth | AWS Cognito + Google OAuth 2.0 PKCE |
| Infra | AWS Lambda + API Gateway (HTTP), RDS, Secrets Manager, Aspire (local dev) |
| IaC | Terraform (S3 backend, DynamoDB lock, eu-west-2) |

---

## Repository Layout

```
src/
  DeafSocial.Backend/
    DeafSocial.API/             # Minimal API endpoints, auth, middleware
    DeafSocial.Application/     # CQRS commands/queries (MediatR handlers)
    DeafSocial.Domain/          # Entities, repository interfaces, models
    DeafSocial.Infrastructure/  # EF Core, repositories, Cognito, Google Places, AWS
    DeafSocial.Backend.AppHost/ # Aspire orchestration (local dev)
    DeafSocial.Backend.ServiceDefaults/
    DeafSocial.Tests/           # Integration + unit tests
    Directory.Packages.props    # Centralised NuGet versions
  deaf-social-mobile/
    app/                        # Expo Router screens
    api/                        # HTTP client + endpoint functions
    auth/                       # Cognito PKCE token management
    components/                 # Shared UI components
infra/
  bootstrap/                    # S3 state bucket, DynamoDB lock, GitHub OIDC
  envs/dev/                     # VPC, RDS, Lambda, API Gateway, Cognito
Docs/
  Requirements.md
  EventImageUploadPlan.md       # Presigned S3 upload design
  RecurringEventsPlan.md        # EventSeries + occurrences design
```

---

## Backend Architecture

### Pattern: CQRS via MediatR

Every feature is a self-contained file in `DeafSocial.Application/Events/`:
```
CreateEvent.cs   → Command + Handler
GetEvent.cs      → Query + Handler
SearchEvents.cs  → Query + Handler
BookEvent.cs     → Command + Handler
CancelBooking.cs → Command + Handler
CloneEvent.cs    → Command + Handler
GetEventAttendees.cs → Query + Handler
```

**Add a new feature** (`/new-feature FeatureName`):
1. Create `src/DeafSocial.Backend/DeafSocial.Application/Events/FeatureName.cs` — static class with `Command`/`Query` record + `Handler` class
2. Register route in `EventEndpoints.cs` (`MapEventEndpoints`) + add private static handler method
3. If new data access is needed: add method to `IEventRepository`, implement in `EventRepository.cs`
4. Create `DeafSocial.Tests/Handlers/FeatureNameTests.cs` + add endpoint test to `EventEndpointTests.cs`

### Result Pattern (Ardalis.Result)

All handlers return `Result<T>`. The API layer maps these automatically:
```csharp
ResultHttpMapper.ToHttpResult(result)              // → 200/204/400/401/403/404/409
ResultHttpMapper.ToHttpResult(result, x => $"/events/{x}")  // → 201 Created with Location header
```

| Return | HTTP |
|--------|------|
| `Result.Success(value)` | 200 |
| `Result.Created(value)` | 201 |
| `Result.NoContent()` | 204 |
| `Result.Unauthorized()` | 401 |
| `Result.Forbidden()` | 403 |
| `Result.NotFound()` | 404 |
| `Result.Conflict()` | 409 |

### Minimal APIs (no controllers)

Endpoints are grouped in `DeafSocial.API/Endpoints/`:
- `EventEndpoints.cs` — `/events` group
- `LocationEndpoints.cs` — `/locations` group
- `MeEndpoints.cs` — `/me` group

### Key Domain Entities

```
DeafSocial.Domain/Entities/
  Event.cs          # Aggregate root
  EventBooking.cs   # Booking entity
  User.cs           # User entity
  Location.cs       # InPerson (PostGIS Point) or Online
```

### Repository Interfaces (Domain → Infrastructure)

```
IEventRepository          → EventRepository.cs
IEventBookingRepository   → EventBookingRepository.cs
IUserRepository           → UserRepository.cs
```

### Auth Modes

Configured via `Auth:Mode` env var / appsettings:
- **Cognito** — production JWT validation against Cognito
- **Test** — for integration tests (custom TestAuthHandler)
- **Dev** — bypasses real Cognito in local dev

### Database

- EF Core with `AppDbContext` in `DeafSocial.Infrastructure/Postgres/`
- Migrations: `DeafSocial.Infrastructure/Postgres/Migrations/`
- PostGIS for spatial: `NetTopologySuite`, helpers in `DeafSocial.Domain/Support/PointHelpers.cs`

**Add a migration** (`/new-migration MigrationName`):
1. Update entity in `DeafSocial.Domain/Entities/` and its EF config in `Infrastructure/Postgres/EntityConfigurations/`
2. Run: `dotnet ef migrations add MigrationName --project src/DeafSocial.Backend/DeafSocial.Infrastructure --startup-project src/DeafSocial.Backend/DeafSocial.API --output-dir Postgres/Migrations`
3. Review generated `Up()` / `Down()` in `Migrations/`

---

## Mobile Architecture

### Navigation (Expo Router — file-based)

```
app/index.tsx          # Welcome / login
app/auth.tsx           # OAuth callback handler
app/home.tsx           # Event feed
app/create-event.tsx   # Create event form
app/events/[id].tsx    # Event detail + clone/RSVP
```

### API Client

`api/client.ts` — single `apiFetch<T>()` function:
- Base URL: `EXPO_PUBLIC_API_BASE_URL`
- Auth modes: `"none"` | `"optional"` | `"required"`
- Unwraps `{ value: T }` response envelope

Endpoint modules:
- `api/events.ts` — search, get, create, clone, book, cancel, attendees
- `api/me.ts` — current user profile
- `api/places.ts` — Google Places autocomplete + details

### State Management

| State | Tool |
|-------|------|
| Server data | TanStack Query (queryKey: `["events"]`, `["event", id]`) |
| UI / forms | `useState` |
| Theme | React Context |

### Auth Flow

`auth/useCognitoAuth.ts` → PKCE code request → `auth.tsx` callback → token exchange → store in `expo-secure-store` → auto-refresh on expiry.

### Add a new API call

1. Add the function to the relevant module in `api/` (usually `api/events.ts`)
2. Use `apiFetch<ResponseType>(path, { auth: "required" | "optional" | "none", method, body })`
3. The client unwraps `{ value: T }` automatically — type your return as `T`, not `{ value: T }`
4. Add a `useQuery` or `useMutation` call in the screen, keyed appropriately:
   - Reads: `useQuery({ queryKey: ["event", id, "thing"], queryFn: ... })`
   - Writes: `useMutation` + `queryClient.invalidateQueries({ queryKey: ["events"] })` on success

---

## Development Commands

```bash
# Backend (Aspire — starts Postgres + API)
dotnet run --project src/DeafSocial.Backend/DeafSocial.Backend.AppHost

# Mobile
cd src/deaf-social-mobile
npx expo start -c --tunnel

# Tests
dotnet test src/DeafSocial.Backend/DeafSocial.Tests

# Infrastructure
cd infra/envs/dev && terraform plan
```

API available at `https://localhost:7077` | Swagger at `https://localhost:7077/swagger`

---

## Testing

- **Framework**: xUnit + Shouldly + AutoFixture + Moq
- **Integration tests**: `Testcontainers.PostgreSql` (real DB in container)
- **Endpoint tests**: `Aspire.Hosting.Testing` via `AppHostFixture`
- Test files in `DeafSocial.Tests/Endpoints/`, `Handlers/`, `Repositories/`

### Handler unit test setup

```csharp
public class MyFeatureTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IEventRepository> _repository;
    private readonly MyFeature.Handler _sut;

    public MyFeatureTests()
    {
        _fixture = TestFixtureFactory.CreateAutoMoq();       // AutoFixture + AutoMoq
        _repository = _fixture.Freeze<Mock<IEventRepository>>();
        _sut = _fixture.Create<MyFeature.Handler>();
    }
}
```

- Always use `TestFixtureFactory.CreateAutoMoq()` for handler tests
- Use `_fixture.Freeze<Mock<T>>()` to inject mocks before creating the SUT
- `TestDataFactory` extension methods available: `fixture.CreateEventData(userId)`, `fixture.CreateBooking(eventId, userId)`, `fixture.CreatePersistedUser()`
- `BackendTestCustomization` pre-configures `Point`, `Coordinate`, and `Location` to avoid AutoFixture recursion errors
- Test name format: `Handle_WhenCondition_ReturnsExpected`
- Assertions use Shouldly: `result.Status.ShouldBe(ResultStatus.Unauthorized)`, `result.Value.ShouldBe(...)`, `result.ShouldNotBeNull()`

### Endpoint integration test setup

```csharp
[Collection(nameof(AppHostCollection))]
public class MyEndpointTests(AppHostFixture fixture)
{
    // fixture.ApiClient is an HttpClient pre-configured with test auth
    // Switch user by setting: fixture.ApiClient.DefaultRequestHeaders.Add(TestAuthHandler.SubHeader, sub.ToString())
    // Then hit GET /me to register/resolve the user before making calls
}
```

- Reuse `CreateEventAsync()` helper in `EventEndpointTests` when you need an existing event
- `UseTestUserAsync(Guid sub)` pattern for multi-user tests

---

## Planned Features (see Docs/)

| Feature | Doc | Status |
|---------|-----|--------|
| Event image upload | `EventImageUploadPlan.md` | Planned — presigned S3 PUT, `EventImage` entity |
| Recurring events | `RecurringEventsPlan.md` | Planned — `EventSeries` + nullable `SeriesId` on `Event` |

---

## Infrastructure (AWS)

- **Compute**: Lambda (ASP.NET Core 10, `api.zip` artifact)
- **API**: HTTP API Gateway → catch-all proxy to Lambda
- **Database**: RDS PostgreSQL 16 in private subnets, credentials in Secrets Manager
- **Auth**: Cognito User Pool + Google IdP, JWT validated at API Gateway
- **Region**: `eu-west-2`
- **State**: S3 bucket `deaf-social-tfstate-159749281219` + DynamoDB lock `deaf-social-tf-lock`
