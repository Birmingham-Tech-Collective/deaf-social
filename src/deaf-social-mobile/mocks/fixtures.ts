import type { EventDto, Attendee } from "@/api/events";
import type { MeResponse } from "@/api/me";

/**
 * Shared test/audit fixtures. Imported by the Jest journey tests (via the
 * re-export shim at __tests__/utils/fixtures.ts) and by the MSW browser worker
 * used for accessibility-audit builds (mocks/browser.ts → mocks/handlers.ts).
 *
 * ISO timestamp offset from the moment the code runs. Keeping fixture dates
 * relative to `now` stops them rotting: a hardcoded future date silently
 * becomes a past date once that day arrives, flipping upcoming/past guards and
 * breaking tests with no code change. Tests that need a specific boundary
 * (e.g. "Event has passed") still override startAtUtc with an explicit literal.
 */
export const isoDaysFromNow = (days: number): string =>
    new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

export const meFixture: MeResponse = {
    id: "user-1",
    email: "alice@example.com",
    name: "Alice Baker",
};

export const eventFixture: EventDto = {
    id: "event-1",
    organiserUserId: "user-1",
    organiserName: "Alice Baker",
    title: "Deaf Social Meetup",
    description: "Monthly social gathering for the Deaf community.",
    startAtUtc: isoDaysFromNow(30), // upcoming by default
    duration: "02:00:00",
    maxCapacity: 50,
    tags: ["social", "meetup"],
    accessibilityInformation: "BSL interpreters available",
    guestCount: 12,
    location: {
        locationType: 0, // in-person
        locationName: "Community Centre",
        locationDescription: "Main hall, ground floor",
        placeId: "place-1",
        latitude: 51.5,
        longitude: -0.1,
        postcode: "EC1A 1BB",
    },
    timezone: "Europe/London",
    images: [
        {
            id: "image-1",
            url: "https://picsum.photos/seed/deaf-social-event/800/600",
            isCover: false,
            sortOrder: 0,
        },
    ],
    coverImageUrl: null,
    videoUrl: null,
};

export const attendeesFixture: Attendee[] = [
    { id: "attendee-1", name: "Bob Chen" },
    { id: "attendee-2", name: "Clara Davis" },
];
