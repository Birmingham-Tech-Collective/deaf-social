import { http, HttpResponse } from "msw";
import { eventFixture, meFixture, attendeesFixture } from "../utils/fixtures";

export const BASE = "http://localhost:8080";

export const handlers = [
    // Feature flags — all enabled by default
    http.get(`${BASE}/me/feature-flags`, () =>
        HttpResponse.json({ ApplicationAccess: true, CreateEvent: true, CanSendUpdates: true })
    ),

    // Current user
    http.get(`${BASE}/me`, () => HttpResponse.json(meFixture)),

    // Event search
    http.post(`${BASE}/events/search`, () =>
        HttpResponse.json({
            events: [eventFixture],
            page: 1,
            pageSize: 20,
            totalCount: 1,
            totalPages: 1,
        })
    ),

    // Event detail — guest view by default; override per-test for organiser
    http.get(`${BASE}/events/:id`, () =>
        HttpResponse.json({ event: eventFixture, isOrganiser: false, isGoing: false })
    ),

    // Attendees
    http.get(`${BASE}/events/:id/attendees`, () =>
        HttpResponse.json({ attendees: attendeesFixture })
    ),

    // RSVP
    http.post(`${BASE}/events/:id/bookings`, () => new HttpResponse(null, { status: 204 })),
    http.post(`${BASE}/events/:id/bookings/cancel`, () => new HttpResponse(null, { status: 204 })),

    // Clone event — returns new event id as a plain JSON string
    http.post(`${BASE}/events/:id/clone`, () => HttpResponse.json("cloned-event-id")),

    // Create event
    http.post(`${BASE}/events`, () => HttpResponse.json("new-event-id")),

    // Update event
    http.put(`${BASE}/events/:id`, () => new HttpResponse(null, { status: 200 })),

    // Event updates
    http.get(`${BASE}/events/:id/updates`, () => HttpResponse.json({ updates: [] })),
    http.post(`${BASE}/events/:id/updates`, () => new HttpResponse(null, { status: 201 })),
];
