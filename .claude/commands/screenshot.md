Walk the app with Playwright and take screenshots of every screen.

Steps:
1. Run `bash scripts/start.sh` — this starts the stack if it's not running and blocks until it's ready (exits 0 when both API and mobile are up). It checks for `dotnet`/`npx`/`docker` up front and fails fast with a clear message if any are missing — if that happens, this skill can't run in the current environment.
2. Run `cd scripts && npm install` — `scripts/` has its own `package.json` (Playwright) and `node_modules` is not committed, so this is required on a fresh checkout even if the repo root's dependencies are already installed.
3. Run: `node explore-app.mjs` (still inside `scripts/`)
4. Read the output to find the screenshot directory path (it's printed as `📸 scripts/screenshots/<timestamp>/...`).
5. Read each screenshot image file using the Read tool and display them inline so the user can see the results.
6. Report any network errors that were printed, and note that individual walk-through steps fail silently (swallowed by a `.catch`) if a selector doesn't match — a shorter-than-expected screenshot set can mean a UI regression, not just an empty state.
