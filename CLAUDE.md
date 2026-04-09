@agents.md

## Running the application

### Start everything

```bash
bash scripts/start.sh
```

This restores packages, builds the AppHost, starts Aspire (which manages API, PostgreSQL, MinIO, WireMock) and starts the Expo mobile app separately, and **waits until both the API and mobile app are responding before exiting**. Claude should run this script and wait for it to finish — when it exits 0, the stack is ready.

The Aspire dashboard is at **http://localhost:15005**. The API is at **http://localhost:5075**. The mobile app is at **http://localhost:8081**.

> **Note:** `dotnet run` is blocked by Windows Application Control policy. `start.sh` uses `dotnet exec` on the compiled DLL, which bypasses this. Never replace it with `dotnet run`.

### Stopping

Kill the Aspire background process when done. PostgreSQL and MinIO containers are persistent and keep running. To wipe and re-seed the database use the **Reset DB & Re-seed** button on the `appdb` resource in the Aspire dashboard.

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

## Starting the stack (Claude must read this)

Before any Playwright script, screenshot, or API call, run:

```bash
bash scripts/start.sh
```

Run this with `run_in_background: false` (the default). The script blocks until the stack is ready and exits 0, so when it returns it's safe to proceed. If the stack is already running it will still exit successfully once it confirms both services are up.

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
