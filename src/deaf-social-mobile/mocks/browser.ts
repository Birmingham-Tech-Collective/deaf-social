/**
 * MSW browser worker — used ONLY by the accessibility-audit web build, never in
 * production. It reuses the exact same request handlers as the Jest journey
 * tests so the audited pages render with realistic data (populated event list,
 * event detail, unlocked feature flags) without needing a live backend.
 *
 * Activated at runtime by EXPO_PUBLIC_ENABLE_MSW=true in app/_layout.tsx, which
 * dynamically imports this module so the mocks are never pulled into a normal
 * production bundle.
 */
import { setupWorker } from "msw/browser";
import { createHandlers } from "./handlers";

// `*` origin so the mocks match whatever EXPO_PUBLIC_API_BASE_URL the audit build
// was compiled with (e.g. the production api.deafsocial.co.uk base baked in via .env).
export const worker = setupWorker(...createHandlers("*"));
