/**
 * Playwright exploration script — walks every available screen of the Deaf Social app.
 * Covers both the guest flow and the authenticated (organiser) flow.
 * Produces screenshots in scripts/screenshots/<timestamp>/ and a trace in scripts/traces/<timestamp>/trace.zip.
 *
 * View the trace with:
 *   npx playwright show-trace scripts/traces/<timestamp>/trace.zip
 */
import { chromium } from "./node_modules/playwright/index.mjs";
import { mkdirSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Timestamp slug: YYYY-MM-DD_HH-MM-SS
const ts = new Date().toISOString().replace(/T/, "_").replace(/:/g, "-").slice(0, 19);
const SCREENSHOTS = join(__dirname, "screenshots", ts);
const TRACES = join(__dirname, "traces", ts);
mkdirSync(SCREENSHOTS, { recursive: true });
mkdirSync(TRACES, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });

await context.tracing.start({ screenshots: true, snapshots: true, sources: true });

const page = await context.newPage();
const networkErrors = [];
page.on("response", res => {
    const status = res.status();
    if (status >= 400 && !res.url().includes("favicon") && !res.url().includes("hot-update"))
        networkErrors.push(`${status} ${res.url()}`);
});

let shot = 1;
async function snap(label) {
    const file = `${SCREENSHOTS}/${String(shot).padStart(2, "0")}-${label}.png`;
    await page.screenshot({ path: file, fullPage: false });
    console.log(`📸 ${file}`);
    shot++;
}

// Injects fake tokens so the frontend treats the session as authenticated.
// The backend runs in Auth:Mode=Dev and accepts any bearer token — it auto-authenticates
// every request as the dev user regardless of token content.
async function injectDevAuth() {
    const expiresAt = Math.floor(Date.now() / 1000) + 86400; // 24 h from now
    await page.evaluate((exp) => {
        localStorage.setItem("auth_tokens_v1", JSON.stringify({
            refreshToken: "fake-dev-refresh-token",
            expiresAt: exp,
            accessTokenChunks: 1,
        }));
        localStorage.setItem("auth_access_token_chunk_0", "fake.dev.access.token");
    }, expiresAt);
}

async function clearAuth() {
    await page.evaluate(() => {
        localStorage.removeItem("auth_tokens_v1");
        localStorage.removeItem("auth_access_token_chunk_0");
    });
}

// Known event IDs from the dev seeder — all owned by the dev user (sub 11111111-1111-1111-1111-111111111111)
// and always dated in the future (seeder uses now.AddDays(N)).
const SEEDED_EVENT_ID    = "eeeeeeee-0001-0001-0001-000000000001"; // Quiet Coffee + ASL Social
const ORGANISER_EVENT_ID = "eeeeeeee-0001-0001-0001-000000000002"; // Deaf Creators Meetup (dev user is organiser)

// ─────────────────────────────────────────────────────────────────────────────
// GUEST FLOW
// ─────────────────────────────────────────────────────────────────────────────

// ── 1. Welcome ───────────────────────────────────────────────────────────────
console.log("\n── Welcome ─────────────────────────────────────────────");
await page.goto("http://localhost:8081", { waitUntil: "networkidle" });
await snap("welcome");

// ── 2. Events list (guest) ───────────────────────────────────────────────────
console.log("\n── Events list (guest) ─────────────────────────────────");
await page.getByText(/browse as guest/i).click();
await page.waitForURL(/home/, { timeout: 10000 });
await page.getByText(/loading events/i).waitFor({ state: "hidden", timeout: 20000 }).catch(() => {});
await page.waitForFunction(() =>
    [...document.querySelectorAll("img")].every(img => img.complete)
, { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(800);
await snap("events-list-guest");

// ── 3. Filter modal ──────────────────────────────────────────────────────────
console.log("\n── Filter modal ────────────────────────────────────────");
await page.locator("body").getByRole("button").last().click().catch(async () => {
    const buttons = await page.locator("[role=button]").all();
    await buttons[buttons.length - 1].click();
});
await page.waitForTimeout(800);
await snap("filter-modal");
await page.goto("http://localhost:8081/home", { waitUntil: "networkidle" });
await page.waitForTimeout(400);

// ── 4. Event detail (guest — non-organiser view with organiser name) ─────────
console.log("\n── Event detail (guest / non-organiser) ────────────────");
await page.goto(`http://localhost:8081/events/${SEEDED_EVENT_ID}`, { waitUntil: "networkidle" });
await page.getByText(/loading event/i).waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
await page.waitForTimeout(800);
await snap("event-detail-guest");

// ── 5. Side menu (guest) ─────────────────────────────────────────────────────
console.log("\n── Side menu (guest) ───────────────────────────────────");
await page.goto("http://localhost:8081/home", { waitUntil: "networkidle" });
await page.waitForTimeout(500);
await page.locator("[role=button]").first().click().catch(() => {});
await page.waitForTimeout(800);
await snap("side-menu-guest");
await page.goto("http://localhost:8081/home", { waitUntil: "networkidle" });
await page.waitForTimeout(400);

// ─────────────────────────────────────────────────────────────────────────────
// AUTHENTICATED FLOW — inject dev tokens so the frontend sees a logged-in session
// ─────────────────────────────────────────────────────────────────────────────
console.log("\n── Injecting dev auth tokens ───────────────────────────");
// First visit the origin so localStorage is available
await page.goto("http://localhost:8081", { waitUntil: "domcontentloaded" });
await injectDevAuth();

// ── 6. Events list (authenticated) ──────────────────────────────────────────
console.log("\n── Events list (authenticated) ─────────────────────────");
await page.goto("http://localhost:8081/home?mode=auth", { waitUntil: "networkidle" });
await page.getByText(/loading events/i).waitFor({ state: "hidden", timeout: 20000 }).catch(() => {});
await page.waitForFunction(() =>
    [...document.querySelectorAll("img")].every(img => img.complete)
, { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(800);
await snap("events-list-authed");

// ── 7. Side menu (authenticated) ────────────────────────────────────────────
console.log("\n── Side menu (authenticated) ───────────────────────────");
await page.locator("[role=button]").first().click().catch(() => {});
await page.waitForTimeout(800);
await snap("side-menu-authed");
await page.goto("http://localhost:8081/home", { waitUntil: "networkidle" });
await page.waitForTimeout(400);

// ── 8. My Events page ────────────────────────────────────────────────────────
console.log("\n── My Events page ──────────────────────────────────────");
await page.goto("http://localhost:8081/my-events", { waitUntil: "networkidle" });
await page.getByText(/loading/i).waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
await page.waitForTimeout(800);
await snap("my-events");

// ── 9. Event detail (non-organiser, authenticated) ──────────────────────────
console.log("\n── Event detail (authenticated, not organiser) ─────────");
await page.goto(`http://localhost:8081/events/${SEEDED_EVENT_ID}`, { waitUntil: "networkidle" });
await page.getByText(/loading event/i).waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
await page.waitForTimeout(800);
await snap("event-detail-non-organiser");

// ── 9. Event detail (organiser view) — Edit + Clone buttons ─────────────────
console.log("\n── Event detail (organiser) ────────────────────────────");
await page.goto(`http://localhost:8081/events/${ORGANISER_EVENT_ID}`, { waitUntil: "networkidle" });
await page.getByText(/loading event/i).waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
await page.waitForTimeout(800);
await snap("event-detail-organiser");

// ── 10. Edit event — step 1 ──────────────────────────────────────────────────
console.log("\n── Edit event (step 1) ─────────────────────────────────");
await page.goto(`http://localhost:8081/edit-event/${ORGANISER_EVENT_ID}`, { waitUntil: "networkidle" });
await page.getByText(/loading/i).waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
await page.waitForTimeout(1200); // wait for form pre-population
await snap("edit-event-step1");

// ── 11. Edit event — step 2 ──────────────────────────────────────────────────
console.log("\n── Edit event (step 2) ─────────────────────────────────");
// Click Next (top-right nav button) or the Continue button
await page.getByText(/^next$/i).click().catch(async () => {
    await page.getByText(/continue/i).first().click();
});
await page.waitForTimeout(600);
await snap("edit-event-step2");

// ── 12. Edit event — step 3 ──────────────────────────────────────────────────
console.log("\n── Edit event (step 3) ─────────────────────────────────");
await page.getByText(/^next$/i).click().catch(async () => {
    await page.getByText(/continue/i).first().click();
});
await page.waitForTimeout(600);
await snap("edit-event-step3");

// ── 13. Create event (authenticated) — step 1 ────────────────────────────────
console.log("\n── Create event (authenticated, step 1) ────────────────");
await page.goto("http://localhost:8081/create-event", { waitUntil: "networkidle" });
await page.waitForTimeout(1000);
await snap("create-event-step1");

// ── 14. Create event — step 2 ────────────────────────────────────────────────
console.log("\n── Create event (step 2) ───────────────────────────────");
// Fill required step-1 fields so we can advance
await page.getByPlaceholder(/quiet coffee/i).fill("Test Event").catch(() => {});
// Pick date — fill the date input directly if visible
await page.locator("input[type=datetime-local], input[placeholder*='date' i], input[placeholder*='time' i]")
    .first()
    .fill("2026-06-01T18:00")
    .catch(() => {});
// Set location to online so we don't need a place search
await page.getByText(/online/i).first().click().catch(() => {});
await page.waitForTimeout(300);
await page.getByPlaceholder(/meeting url/i).fill("https://meet.example.com").catch(() => {});
await page.waitForTimeout(300);
await page.getByText(/^next$/i).click().catch(async () => {
    await page.getByText(/continue/i).first().click().catch(() => {});
});
await page.waitForTimeout(600);
await snap("create-event-step2");

// ── 15. Create event — step 3 ────────────────────────────────────────────────
console.log("\n── Create event (step 3) ───────────────────────────────");
await page.getByText(/^next$/i).click().catch(async () => {
    await page.getByText(/continue/i).first().click().catch(() => {});
});
await page.waitForTimeout(600);
await snap("create-event-step3");

// ─────────────────────────────────────────────────────────────────────────────
// Summary
// ─────────────────────────────────────────────────────────────────────────────
if (networkErrors.length) {
    console.log("\n⚠️  Network errors:");
    networkErrors.forEach(e => console.log("  ", e));
} else {
    console.log("\n✅  No network errors.");
}

await context.tracing.stop({ path: `${TRACES}/trace.zip` });
await browser.close();

console.log(`\nTrace saved → ${TRACES}/trace.zip`);
console.log(`View with: npx playwright show-trace "${TRACES}/trace.zip"`);
