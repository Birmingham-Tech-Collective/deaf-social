/**
 * Playwright test — create event form with image upload.
 *
 * Injects a fake auth token (valid for Dev-mode API) so the form can be submitted
 * by an "authenticated" user without needing real Cognito credentials.
 *
 * Run with:
 *   cd scripts && node test-create-event.mjs
 */
import { chromium } from "./node_modules/playwright/index.mjs";
import { mkdirSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));

const ts = new Date().toISOString().replace(/T/, "_").replace(/:/g, "-").slice(0, 19);
const SCREENSHOTS = join(__dirname, "screenshots", ts);
const TRACES = join(__dirname, "traces", ts);
const FIXTURES = join(__dirname, "fixtures");

mkdirSync(SCREENSHOTS, { recursive: true });
mkdirSync(TRACES, { recursive: true });
mkdirSync(FIXTURES, { recursive: true });

// ── Download test fixture images ──────────────────────────────────────────────
console.log("── Downloading test fixture images ─────────────────────");
for (const [name, seed] of [["test-image-1.jpg", "create-event-test1"], ["test-image-2.jpg", "create-event-test2"]]) {
    const dest = join(FIXTURES, name);
    const res = await fetch(`https://picsum.photos/seed/${seed}/400/300`);
    writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    console.log(`  ✔ ${name} (${(Buffer.from(await fetch(`https://picsum.photos/seed/${seed}/400/300`).then(r => r.arrayBuffer())).length / 1024).toFixed(0)} KB)`);
}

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

// ── 1. Navigate as guest then inject an auth token ────────────────────────────
console.log("\n── Setting up authenticated session ────────────────────");
await page.goto("http://localhost:8081", { waitUntil: "networkidle" });
await page.getByText(/continue as guest/i).click();
await page.waitForURL(/home/, { timeout: 10000 });

// Inject a fake token — Dev-mode API accepts any Bearer token
const futureEpoch = Math.floor(Date.now() / 1000) + 86400;
await page.evaluate(({ expiresAt }) => {
    localStorage.setItem("auth_access_token_chunk_0", "dev-fake-access-token");
    localStorage.setItem("auth_tokens_v1", JSON.stringify({
        refreshToken: "dev-fake-refresh-token",
        expiresAt,
        accessTokenChunks: 1,
    }));
}, { expiresAt: futureEpoch });

// Navigate to create event (reload picks up the injected token)
await page.goto("http://localhost:8081/create-event", { waitUntil: "networkidle" });
await page.waitForTimeout(600);
await snap("01-create-event-empty");
console.log("  Auth banner visible:", await page.locator("text=signed in to create").isVisible().catch(() => false));

// ── 2. Fill in the form ───────────────────────────────────────────────────────
// React Native Paper TextInputs all carry data-testid="text-input-outlined"
// Single-line fields → <input>, multiline fields → <textarea> — both match the broad selector
// Order on the create-event form: Title(0), Description(1), Duration(2), MaxCapacity(3), Tags(4), Accessibility(5)
console.log("\n── Filling in form fields ──────────────────────────────");

const rnpInputs = page.locator("[data-testid='text-input-outlined']");
const inputCount = await rnpInputs.count();
console.log(`  RNP input count: ${inputCount}`);

await rnpInputs.nth(0).fill("Playwright Test Event");           // Title
await rnpInputs.nth(1).fill(
    "An automated test event created by Playwright to verify the full create-event flow including image upload."
);                                                               // Description

// Web date picker — native datetime-local input (separate from RNP inputs)
await page.locator("input[type='datetime-local']").fill("2026-04-15T14:00");

await rnpInputs.nth(2).clear();
await rnpInputs.nth(2).fill("90");                              // Duration (minutes)
// nth(3) = Max capacity — leave blank (optional)
await rnpInputs.nth(4).fill("test, playwright, automated");     // Tags
await rnpInputs.nth(5).fill(
    "Fully accessible venue with step-free entry and seating."
);                                                               // Accessibility info

await snap("02-form-filled-top");

// ── 3. Set location ───────────────────────────────────────────────────────────
console.log("\n── Setting location ────────────────────────────────────");
await page.getByRole("button", { name: /search location/i }).click();
await page.waitForTimeout(400);

// Type in the location modal search input — it's the only visible text input inside the modal
const locationInput = page.locator("[data-testid='modal-wrapper'] input[data-testid='text-input-outlined']");
await locationInput.fill("Shoreditch, London");
await page.waitForTimeout(1500); // allow WireMock/Places to respond

await snap("03-location-modal");
// List items inside the modal (place results) — they render as role=button via List.Item onPress
const locationResultItems = page.locator("[data-testid='modal-wrapper'] li");
const resultCount = await locationResultItems.count();
console.log(`  Location results shown: ${resultCount}`);

// If we got results, pick the first. Otherwise close and use the typed text as a free-form location.
if (resultCount > 0) {
    await locationResultItems.first().click();
    console.log("  Selected first location result");
} else {
    await page.getByRole("button", { name: /close/i }).last().click();
    console.log("  No results — using typed text as location");
}
await page.waitForTimeout(400);
await snap("04-location-set");

// ── 4. Add images ─────────────────────────────────────────────────────────────
console.log("\n── Adding images ───────────────────────────────────────");
const fileChooserPromise = page.waitForEvent("filechooser", { timeout: 5000 });
await page.getByRole("button", { name: /add images/i }).click();
const fileChooser = await fileChooserPromise;
await fileChooser.setFiles([
    join(FIXTURES, "test-image-1.jpg"),
    join(FIXTURES, "test-image-2.jpg"),
]);
await page.waitForTimeout(800);
await snap("05-images-selected");
console.log("  Images attached via file chooser");

// Scroll to bottom so submit button is visible
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await page.waitForTimeout(300);
await snap("06-form-bottom");

// ── 5. Submit ─────────────────────────────────────────────────────────────────
console.log("\n── Submitting form ─────────────────────────────────────");
// The submit button is a contained Button at the bottom of the form
await page.getByRole("button", { name: /create event/i }).last().click();

// Wait for navigation back to home or an error message
const result = await Promise.race([
    page.waitForURL(/home/, { timeout: 20000 }).then(() => "navigated"),
    page.waitForSelector("[class*='error'], text=/failed|error/i", { timeout: 20000 })
        .then(() => "error").catch(() => "timeout"),
]);
await page.waitForTimeout(1000);
await snap("07-after-submit");
console.log(`  Submit result: ${result}`);

const bodyText = await page.locator("body").innerText();
console.log(bodyText.trim().slice(0, 800));

// ── 6. Verify event appears in list ──────────────────────────────────────────
if (result === "navigated") {
    console.log("\n── Verifying event in list ─────────────────────────────");
    await page.waitForFunction(() =>
        [...document.querySelectorAll("img")].every(img => img.complete)
    , { timeout: 5000 }).catch(() => {});
    await snap("08-events-list-post-create");

    const hasNewEvent = await page.locator("text=Playwright Test Event").isVisible().catch(() => false);
    console.log(`  New event visible in list: ${hasNewEvent}`);
}

// ── Summary ───────────────────────────────────────────────────────────────────
if (networkErrors.length) {
    console.log("\n⚠️  Network errors:");
    networkErrors.forEach(e => console.log("   ", e));
} else {
    console.log("\n✅  No network errors.");
}

await context.tracing.stop({ path: `${TRACES}/trace.zip` });
await browser.close();

console.log(`\nTrace saved → ${TRACES}/trace.zip`);
console.log(`View with: npx playwright show-trace "${TRACES}/trace.zip"`);
