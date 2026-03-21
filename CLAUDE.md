@agents.md

## Running the application

### 1. Start everything

```bash
bash scripts/start-backend.sh
```

> **Note for Claude:** `dotnet run` is blocked by Windows Application Control policy (it compiles then tries to execute an unsigned `.exe`). The script above uses `dotnet exec` on the compiled `.dll` via the trusted `dotnet.exe` runtime, which bypasses the policy. Always use this script to start the backend — never `dotnet run` on the AppHost.

This starts the API, PostgreSQL, MinIO, WireMock, **and the mobile app** together via Aspire.

The Aspire dashboard binds on **http://localhost:15005** (HTTP, no login required in this mode).
The API binds on **http://localhost:5075**. The mobile app opens in the browser at **http://localhost:8081**.

The mobile app always runs in web mode (`http://localhost:8081`). Do not change `Mobile:RunMode`.

### 2. Stopping the application when done

**Press `Ctrl+C`** in the Aspire terminal. This stops the API and mobile app processes but leaves the Postgres and MinIO Docker containers running (they are declared with `ContainerLifetime.Persistent`). To stop those containers:

```bash
dotnet run --project scripts/DeafSocial.Scripts -- stop-backend
```

To check what's running:

```bash
dotnet run --project scripts/DeafSocial.Scripts -- status
```

To wipe the database and re-seed (stops appdb, removes container + volume):

```bash
dotnet run --project scripts/DeafSocial.Scripts -- reset-db
# then restart the backend
```

The Aspire dashboard also has a **Reset DB & Re-seed** button on the `appdb` resource.

---

## Navigating the application

### Welcome screen — `app/index.tsx`
The entry point. Two options:
- **Continue with Google** — triggers Cognito PKCE OAuth flow (requires real Cognito credentials)
- **Continue as Guest** — skips auth; navigates to the home screen as an unauthenticated user

In local dev, clicking either button will work. Guest mode is the easiest way to browse without auth.

### Events list (Home) — `app/home.tsx`
Shows upcoming events as scrollable cards. Each card displays:
- Cover image, event title, date/time, location, guest count

Header controls:
- **≡ (hamburger, top-left)** — opens the side menu
- **+ (top-right)** — goes to Create Event
- **⇅ (filter icon, top-right)** — opens the Filter modal

The list only shows future events by default. Use the filter modal to view past events.

### Filter modal
Fields: Name, Location, Start/End date (ISO format), "View past events" toggle, "Only my events" toggle.
Tap **Apply** to filter, **Cancel** to close without applying.

### Event detail — `app/events/[id].tsx`
Tap any event card to open its detail screen. Shows:
- Cover image, title, date/time, location, description, accessibility info, guest count
- **I'm going** button — books the event (guest users will be prompted to sign in first)
- Organiser can also **Clone** the event from this screen

### Side menu
Accessible from the hamburger icon on the home screen. Contains:
- User avatar + name (shows "Guest" if unauthenticated)
- **Create event** link
- **Settings** link
- **Dark mode** toggle
- **Close** button

### Create Event — `app/create-event.tsx`
Form fields: Title, Description, Start date/time, Duration (minutes), Max capacity, Tags, Accessibility info, In-person / Online toggle, location search, images (up to 3).
Currently accessible to guests (no auth wall on the form itself).

### Auth callback — `app/auth.tsx`
Handles the OAuth redirect from Cognito. Not navigated to manually — the auth flow redirects here automatically after Google sign-in.

---

## Seed data

On first startup (empty DB), 4 sample events are created with cover images:
| Event | Location | Days from now |
|-------|----------|---------------|
| Quiet Coffee + ASL Social | Camden, London | +1 |
| Deaf Creators Meetup | Soho, London | +3 |
| Walk & Talk Riverside | Southbank | +5 |
| Film Night: Open Captions | Shoreditch | +7 |

Seed events are owned by a fixed user (`11111111-1111-1111-1111-111111111111`).
Events are only seeded when the events table is empty — wipe the Docker volume to re-seed.

---

## Playwright walkthrough

The script `scripts/explore-app.mjs` walks every available screen headlessly and saves:
- Numbered screenshots to `scripts/screenshots/<timestamp>/`
- A Playwright trace to `scripts/traces/<timestamp>/trace.zip`

```bash
cd scripts && node explore-app.mjs
```

View a trace:
```bash
npx playwright show-trace scripts/traces/<timestamp>/trace.zip
```

Screenshots are grouped by run timestamp so you can compare across sessions.

> **Note for Claude:** Always save screenshots to a timestamped subfolder: `scripts/screenshots/YYYY-MM-DD_HH-MM-SS/`. Never write screenshots directly into `scripts/screenshots/`. Generate the timestamp at the start of the session and reuse it for all screenshots in that session.

---

## Auth in local dev

`Auth:Mode=Dev` is set in `appsettings.Development.json`. In this mode:
- All requests are automatically authenticated as a dev user
- No token or header is required for the API
- The dev user sub is `11111111-1111-1111-1111-111111111111`

To investigate as a different user, pass `X-Test-Sub: <guid>` on API requests.
**First call for any sub must be `GET /me`** to register the user in the DB.

---

## Running tests

```bash
dotnet test src/DeafSocial.Backend/DeafSocial.Tests
```

Tests use `Auth:Mode=Test` and spin up their own Testcontainers PostgreSQL instance.
