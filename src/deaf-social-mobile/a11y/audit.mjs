/**
 * Accessibility audit runner.
 *
 * Drives the exported web build (served with MSW mock data, see mocks/browser.ts)
 * through a set of page states — including interactive ones the a plain page-load
 * scan would miss (sidebar, filter modal, date pickers) — and runs axe-core
 * against each. Aggregates the WCAG 2.1 A/AA violations and writes:
 *   - a11y-results.json  (full machine-readable results)
 *   - a11y-report.md     (sticky PR-comment body)
 *
 * Report-only: always exits 0. The CI job posts the comment; it never fails the PR.
 *
 * Usage:  AUDIT_BASE_URL=http://localhost:8082 node a11y/audit.mjs
 */
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { writeFileSync } from "node:fs";

const BASE_URL = process.env.AUDIT_BASE_URL ?? "http://localhost:8082";
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/** Wait until the MSW service worker controls the page; reload once if not. */
async function ensureMockWorker(page) {
    const controlled = await page.evaluate(() => !!navigator.serviceWorker?.controller);
    if (!controlled) {
        await page.reload({ waitUntil: "networkidle" });
        await page
            .waitForFunction(() => !!navigator.serviceWorker?.controller, { timeout: 5000 })
            .catch(() => {});
    }
}

const click = (label) => async (page) => {
    await page.locator(`[aria-label="${label}"]`).first().click();
    await page.waitForTimeout(600);
};

const clickText = (text) => async (page) => {
    await page.getByText(text, { exact: true }).first().click();
    await page.waitForTimeout(600);
};

/**
 * States to audit. `goto` is a route to open; `arrange` runs extra steps to reach
 * an interactive state before scanning. Reaching event detail via an in-app card
 * click avoids static-serving issues with dynamic routes.
 */
const STATES = [
    {
        name: "Home — event list",
        goto: "/home?mode=auth",
    },
    {
        name: "Home — sidebar open",
        goto: "/home?mode=auth",
        arrange: click("Open menu"),
    },
    {
        name: "Home — filter modal + date pickers",
        goto: "/home?mode=auth",
        arrange: async (page) => {
            await click("Search and filter events")(page);
            await clickText("Pick dates")(page);
        },
    },
    {
        name: "Create event — step 1",
        goto: "/create-event?mode=auth",
    },
    {
        name: "Event detail",
        goto: "/home?mode=auth",
        // Client-side navigate by clicking the event card (dynamic route).
        arrange: async (page) => {
            await page.getByText("Deaf Social Meetup").first().click();
            await page.waitForTimeout(1200);
        },
    },
];

const IMPACT_RANK = { critical: 0, serious: 1, moderate: 2, minor: 3 };
const EMOJI = { critical: "🔴", serious: "🟠", moderate: "🟡", minor: "⚪" };

async function run() {
    const browser = await chromium.launch();
    // axe-core/playwright requires a page created from an explicit context.
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();

    // rule id -> { impact, wcag, count, states:Set }
    const byRule = new Map();
    const perState = [];

    for (const state of STATES) {
        try {
            await page.goto(BASE_URL + state.goto, { waitUntil: "networkidle" });
            await ensureMockWorker(page);
            await page.waitForTimeout(1500);
            if (state.arrange) await state.arrange(page);

            const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
            perState.push({ state: state.name, violations });

            for (const v of violations) {
                const entry = byRule.get(v.id) ?? {
                    impact: v.impact,
                    help: v.help,
                    helpUrl: v.helpUrl,
                    wcag: v.tags.filter((t) => /^wcag\d/.test(t)),
                    count: 0,
                    states: new Set(),
                };
                entry.count += v.nodes.length;
                entry.states.add(state.name);
                byRule.set(v.id, entry);
            }
        } catch (err) {
            perState.push({ state: state.name, error: String(err) });
            console.error(`✗ ${state.name}: ${err}`);
        }
    }

    await browser.close();

    const rules = [...byRule.entries()]
        .map(([id, e]) => ({ id, ...e, states: [...e.states] }))
        .sort((a, b) => (IMPACT_RANK[a.impact] ?? 9) - (IMPACT_RANK[b.impact] ?? 9));

    const totals = rules.reduce(
        (acc, r) => ((acc[r.impact] = (acc[r.impact] ?? 0) + 1), acc),
        {}
    );
    const totalNodes = rules.reduce((n, r) => n + r.count, 0);

    writeFileSync(
        "a11y-results.json",
        JSON.stringify({ baseUrl: BASE_URL, generatedAt: new Date().toISOString(), rules, perState }, null, 2)
    );
    writeFileSync("a11y-report.md", renderMarkdown(rules, totals, totalNodes, perState));

    console.log(`Accessibility audit complete: ${rules.length} rule(s), ${totalNodes} element(s).`);
}

function renderMarkdown(rules, totals, totalNodes, perState) {
    const marker = "<!-- a11y-audit -->";
    const scanned = perState.map((s) => s.state).join(" · ");
    const summary =
        rules.length === 0
            ? "✅ **No WCAG 2.1 A/AA violations found.**"
            : `Found **${rules.length} rule(s)** across **${totalNodes} element(s)** — ` +
              ["critical", "serious", "moderate", "minor"]
                  .filter((k) => totals[k])
                  .map((k) => `${totals[k]} ${k}`)
                  .join(", ");

    let table = "";
    if (rules.length) {
        table =
            "\n\n| | Rule | WCAG | Count | Seen in |\n|---|---|---|---|---|\n" +
            rules
                .map(
                    (r) =>
                        `| ${EMOJI[r.impact] ?? ""} ${r.impact} | [${r.id}](${r.helpUrl}) | ${r.wcag
                            .filter((t) => /wcag\d{3,}/.test(t))
                            .map((t) => t.replace("wcag", "").replace(/(\d)(\d)(\d)/, "$1.$2.$3"))
                            .join(", ") || "—"} | ${r.count} | ${r.states.join(", ")} |`
                )
                .join("\n");
    }

    return (
        `${marker}\n### ♿ Accessibility audit\n\n${summary}${table}\n\n` +
        `<sub>Scanned: ${scanned}. Engine: axe-core (WCAG 2.1 A/AA). Data mocked via MSW. Report-only — this check never fails the PR.</sub>`
    );
}

run().catch((err) => {
    console.error(err);
    // Report-only: still exit 0 so the PR check never fails.
    process.exit(0);
});
