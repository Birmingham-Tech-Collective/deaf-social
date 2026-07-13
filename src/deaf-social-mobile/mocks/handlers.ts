import { http, HttpResponse } from "msw";
import { eventFixture, meFixture, attendeesFixture } from "./fixtures";

/**
 * Shared MSW request handlers. Used by the Jest journey tests (via the
 * re-export shim at __tests__/setup/handlers.ts) and by the accessibility-audit
 * browser worker (mocks/browser.ts).
 *
 * Tests use the absolute BASE (so per-test `server.use` overrides match the
 * localhost:8080 calls). The audit worker builds handlers with a `*` origin so
 * they match whatever EXPO_PUBLIC_API_BASE_URL the web build was compiled with.
 */
export const BASE = "http://localhost:8080";

export function createHandlers(base: string) {
    return [
        // Feature flags — all enabled by default
        http.get(`${base}/me/feature-flags`, () =>
            HttpResponse.json({ ApplicationAccess: true, CreateEvent: true })
        ),

        // Current user
        http.get(`${base}/me`, () => HttpResponse.json(meFixture)),

        // Event search
        http.post(`${base}/events/search`, () =>
            HttpResponse.json({
                events: [eventFixture],
                page: 1,
                pageSize: 20,
                totalCount: 1,
                totalPages: 1,
            })
        ),

        // Event detail — guest view by default; override per-test for organiser
        http.get(`${base}/events/:id`, () =>
            HttpResponse.json({ event: eventFixture, isOrganiser: false, isGoing: false })
        ),

        // Attendees
        http.get(`${base}/events/:id/attendees`, () =>
            HttpResponse.json({ attendees: attendeesFixture })
        ),

        // RSVP
        http.post(`${base}/events/:id/bookings`, () => new HttpResponse(null, { status: 204 })),
        http.post(`${base}/events/:id/bookings/cancel`, () => new HttpResponse(null, { status: 204 })),

        // Clone event — returns new event id as a plain JSON string
        http.post(`${base}/events/:id/clone`, () => HttpResponse.json("cloned-event-id")),

        // Create event
        http.post(`${base}/events`, () => HttpResponse.json("new-event-id")),

        // Update event
        http.put(`${base}/events/:id`, () => new HttpResponse(null, { status: 200 })),
    ];
}

export const handlers = createHandlers(BASE);
