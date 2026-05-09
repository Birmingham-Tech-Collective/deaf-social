/**
 * Playwright exploration script — walks every available screen of the Deaf Social app.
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

// ── 1. Welcome ───────────────────────────────────────────────────────────────
console.log("\n── Welcome ─────────────────────────────────────────────");
await page.goto("http://localhost:8081", { waitUntil: "networkidle" });
await snap("welcome");

// ── 2. Events list (guest) ───────────────────────────────────────────────────
console.log("\n── Events list (guest) ─────────────────────────────────");
await page.getByText(/browse as guest/i).click();
await page.waitForURL(/home/, { timeout: 10000 });
// Wait for the loading spinner to disappear, then give images a moment to render
await page.getByText(/loading events/i).waitFor({ state: "hidden", timeout: 20000 }).catch(() => {});
await page.waitForFunction(() =>
    [...document.querySelectorAll("img")].every(img => img.complete)
, { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(800);
await snap("events-list");
const eventsBodyText = await page.locator("body").innerText();
console.log(eventsBodyText.trim().slice(0, 600));

// ── 3. Filter modal ──────────────────────────────────────────────────────────
console.log("\n── Filter modal ────────────────────────────────────────");
// Filter button is the last icon in the header
await page.locator("body").getByRole("button").last().click().catch(async () => {
    // fallback: look for the filter icon button by position
    const buttons = await page.locator("[role=button]").all();
    await buttons[buttons.length - 1].click();
});
await page.waitForTimeout(800);
await snap("filter-modal");

// Close the filter modal by navigating back to home (avoids pointer-interception issues)
await page.goto("http://localhost:8081/home", { waitUntil: "networkidle" });
await page.waitForTimeout(400);

// ── 4. Event detail ──────────────────────────────────────────────────────────
console.log("\n── Event detail ────────────────────────────────────────");
// Navigate directly to the first event by URL (avoids modal-interception issues)
const firstEventId = "eeeeeeee-0001-0001-0001-000000000001";
await page.goto(`http://localhost:8081/events/${firstEventId}`, { waitUntil: "networkidle" });
await page.waitForURL(/events\//, { timeout: 8000 });
await page.getByText(/loading event/i).waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
await page.waitForTimeout(800);
await snap("event-detail");
const detailText = await page.locator("body").innerText();
console.log(detailText.trim().slice(0, 600));

// ── 5. Back to list, try the side menu ───────────────────────────────────────
console.log("\n── Side menu ───────────────────────────────────────────");
await page.goto("http://localhost:8081/home", { waitUntil: "networkidle" });
await page.waitForTimeout(500);
// Hamburger / menu button — first button in the header
await page.locator("[role=button]").first().click().catch(() => {});
await page.waitForTimeout(800);
await snap("side-menu");

// Close side menu by navigating away (avoids pointer-interception issues)
await page.goto("http://localhost:8081/home", { waitUntil: "networkidle" });
await page.waitForTimeout(400);

// ── 6. Create event screen (guest — expect auth wall or form) ────────────────
console.log("\n── Create event (guest) ────────────────────────────────");
await page.goto("http://localhost:8081/create-event", { waitUntil: "networkidle" });
await page.waitForTimeout(1000);
await snap("create-event");
const createText = await page.locator("body").innerText();
console.log(createText.trim().slice(0, 400));

// ── Summary ──────────────────────────────────────────────────────────────────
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
