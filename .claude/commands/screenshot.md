Walk the app with Playwright and take screenshots of every screen.

Steps:
1. Run `bash scripts/start.sh` — this starts the stack if it's not running and blocks until it's ready (exits 0 when both API and mobile are up).
2. Run: `cd scripts && node explore-app.mjs`
3. Read the output to find the screenshot directory path (it's printed as `📸 scripts/screenshots/<timestamp>/...`).
4. Read each screenshot image file using the Read tool and display them inline so the user can see the results.
5. Report any network errors that were printed.
