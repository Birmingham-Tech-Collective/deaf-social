# Backend (.NET) Guidelines

## Package Management

Use `dotnet add package` to add packages — never edit `.csproj` files manually. This ensures latest stable versions are resolved correctly.

```bash
cd src/DeafSocial.Backend/DeafSocial.Backend.ServiceDefaults
dotnet add package PackageName
```

## Feature pattern (CQRS-lite, no MediatR)

Handlers are plain classes injected directly into endpoints and called with `handler.Handle(...)` — this project does **not** use MediatR or `ISender`. Use the `/new-feature` command to scaffold a new feature; it reflects the actual pattern used throughout `Application/Events/` (e.g. `BookEvent.cs`, `GetEvent.cs`).

## Testing

Handler tests live in `DeafSocial.Tests/Handlers/`. Repository tests live in `DeafSocial.Tests/Repositories/`. Endpoint tests live in `DeafSocial.Tests/Endpoints/`. Run them with:

```bash
scripts/stop.sh   # stop Aspire first to release DLL locks
cd src/DeafSocial.Backend
dotnet test DeafSocial.Tests/DeafSocial.Tests.csproj
```

### Three test levels and when to use each

**Handler tests** (`Handlers/`) — unit tests with Moq, fast, no infrastructure.
- New request field → capture the data object passed to the repo mock and assert the field is forwarded correctly.
- New guard (auth, feature flag) → assert the expected `ResultStatus` when the condition is unmet.
- Field rename / repurpose → fix every stale assertion immediately; a test that passes while asserting the wrong thing is worse than no test.

**Repository tests** (`Repositories/`) — integration tests against a real Postgres container.
- New filter or query branch → add a fact that exercises the branch. Always cover the positive case and the exclusion case (e.g. a cancelled booking must not match a `ForUserId` filter).
- New sort → assert position of known records, inserting in reverse order to rule out insertion-order coincidence.

**Component/endpoint tests** (`Endpoints/`) — full-stack tests via `DistributedApplicationTestingBuilder` with `Auth:Mode=Test`. Slower; test HTTP contracts, not every edge case.
- New endpoint → add a happy-path fact.
- New auth rule → add a fact asserting the correct status code for the unauthorised caller (see `Events_UpdateAsNonOrganiser_ReturnsForbidden`).
- New request field that changes the response shape or status code → add a fact (see `Events_SearchOnlyMyEvents_ReturnsOnlyCurrentUsersEvents`).

### Shift-left rule
Tests are part of the same change, not a follow-up. A PR that adds or modifies backend behaviour without corresponding test updates is incomplete and must not be opened.
