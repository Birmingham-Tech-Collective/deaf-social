import type { EventDto, Attendee } from "@/api/events";
import type { MeResponse } from "@/api/me";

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
    startAtUtc: "2026-06-15T18:00:00Z",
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
    images: [],
    coverImageUrl: null,
    videoUrl: null,
};

export const attendeesFixture: Attendee[] = [
    { id: "attendee-1", name: "Bob Chen" },
    { id: "attendee-2", name: "Clara Davis" },
];
