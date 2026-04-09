/**
 * Tests that images uploaded via the presign/finalize flow appear correctly
 * in the events list and event detail screens.
 *
 * Usage: cd scripts && node test-event-images.mjs
 */
import { chromium } from "./node_modules/playwright/index.mjs";
import { mkdirSync, readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ts = new Date().toISOString().replace(/T/, "_").replace(/:/g, "-").slice(0, 19);
const SCREENSHOTS = join(__dirname, "screenshots", ts);
mkdirSync(SCREENSHOTS, { recursive: true });

const API = "http://localhost:5075";

// Unwraps the { value: T } envelope the API returns
async function apiCall(url, { method = "GET", body, headers = {} } = {}) {
    const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", ...headers },
        body: body != null ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${url} → ${res.status}: ${text}`);
    const json = JSON.parse(text);
    return json.value ?? json;
}

let shot = 1;
async function snap(page, label) {
    const file = join(SCREENSHOTS, `${String(shot).padStart(2, "0")}-${label}.png`);
    await page.screenshot({ path: file, fullPage: false });
    console.log(`📸 ${file}`);
    shot++;
    return file;
}

// ── 1. Create event via API ───────────────────────────────────────────────────
console.log("\n── Creating test event via API ─────────────────────────");
const startAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

const eventId = await apiCall(`${API}/events`, {
    method: "POST",
    body: {
        title: "Image Upload Test Event",
        description: "Verifying that uploaded images appear in the UI.",
        startAtUtc: startAt,
        duration: "02:00:00",
        accessibilityInformation: "Fully accessible venue with step-free access.",
        location: {
            locationType: 1,
            locationName: "Online",
            onlineUrl: "https://meet.example.com/test",
        },
        timezone: "Europe/London",
    },
});
console.log(`Created event: ${eventId}`);

// ── 2. Presign image upload ───────────────────────────────────────────────────
console.log("\n── Presigning image upload ─────────────────────────────");
const imageBytes = readFileSync(join(__dirname, "fixtures", "test-image-1.jpg"));

const { intentId, uploadUrl } = await apiCall(`${API}/events/${eventId}/images/presign`, {
    method: "POST",
    body: {
        fileName: "test-image-1.jpg",
        contentType: "image/jpeg",
        fileSizeBytes: imageBytes.length,
    },
});
console.log(`Got presigned upload URL (intent: ${intentId})`);

// ── 3. PUT image to MinIO ─────────────────────────────────────────────────────
console.log("\n── Uploading image to MinIO ────────────────────────────");
const uploadRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "image/jpeg" },
    body: imageBytes,
});
if (!uploadRes.ok) throw new Error(`Upload failed: ${uploadRes.status}`);
console.log("Image uploaded successfully");

// ── 4. Finalize image ─────────────────────────────────────────────────────────
console.log("\n── Finalizing image ────────────────────────────────────");
const imageRecord = await apiCall(`${API}/events/${eventId}/images`, {
    method: "POST",
    body: { intentId },
});
console.log(`Image finalized — url: ${imageRecord.url}, isCover: ${imageRecord.isCover}`);

// ── 5. Check events list in browser ──────────────────────────────────────────
console.log("\n── Checking events list ────────────────────────────────");
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();

const networkErrors = [];
page.on("response", res => {
    const status = res.status();
    if (status >= 400 && !res.url().includes("favicon") && !res.url().includes("hot-update"))
        networkErrors.push(`${status} ${res.url()}`);
});

// Navigate as guest to home (events list)
await page.goto("http://localhost:8081", { waitUntil: "networkidle" });
await page.getByText(/continue as guest/i).click();
await page.waitForURL(/home/, { timeout: 10000 });

// Scroll to the newly created event so it's visible in the screenshot
await page.getByText("Image Upload Test Event").first().scrollIntoViewIfNeeded().catch(() => {});

// Wait for images to load
await page.waitForTimeout(2000);
await page.waitForFunction(() =>
    [...document.querySelectorAll("img")].every(img => img.complete)
, { timeout: 8000 }).catch(() => {});

await snap(page, "events-list-with-image");

// Confirm our event is visible
const bodyText = await page.locator("body").innerText();
const eventVisible = bodyText.includes("Image Upload Test Event");
console.log(`Event visible in list: ${eventVisible ? "✅ YES" : "❌ NO"}`);

// ── 6. Check event detail ─────────────────────────────────────────────────────
console.log("\n── Checking event detail ────────────────────────────────");
await page.goto(`http://localhost:8081/events/${eventId}`, { waitUntil: "networkidle" });
await page.waitForTimeout(2000);
await page.waitForFunction(() =>
    [...document.querySelectorAll("img")].every(img => img.complete)
, { timeout: 8000 }).catch(() => {});

await snap(page, "event-detail-with-image");

// Confirm image element is present and loaded
const images = await page.locator("img").all();
const loadedImages = await Promise.all(images.map(img => img.evaluate(el => el.complete && el.naturalWidth > 0)));
const hasLoadedImage = loadedImages.some(Boolean);
console.log(`Cover image loaded in detail: ${hasLoadedImage ? "✅ YES" : "❌ NO"}`);

await browser.close();

// ── Summary ───────────────────────────────────────────────────────────────────
if (networkErrors.length) {
    console.log("\n⚠️  Network errors:");
    networkErrors.forEach(e => console.log("  ", e));
} else {
    console.log("\n✅ No network errors.");
}

console.log(`\nScreenshots saved to: ${SCREENSHOTS}`);
