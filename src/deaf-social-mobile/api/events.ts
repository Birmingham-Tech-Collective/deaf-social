import { apiFetch } from "@/api/client";

export type EventLocation = {
    locationType: number;
    locationName: string;
    locationDescription?: string | null;
    placeId?: string | null;
    onlineUrl?: string | null;
    postcode?: string | null;
    latitude?: number | null;
    longitude?: number | null;
};

export type EventImageDto = {
    id: string;
    url: string;
    isCover: boolean;
    sortOrder: number;
};

export type EventDto = {
    id: string;
    organiserUserId: string;
    organiserName: string;
    title: string;
    description?: string | null;
    startAtUtc: string;
    duration: string;
    maxCapacity?: number | null;
    tags?: string[] | null;
    accessibilityInformation: string;
    guestCount: number;
    location: EventLocation;
    timezone: string;
    images: EventImageDto[];
    coverImageUrl?: string | null;
    videoUrl?: string | null;
    /** Timestamp of the most recent organiser update, or null if the event has none. */
    latestUpdateAtUtc?: string | null;
};

export type EventDetailResponse = {
    event: EventDto;
    isOrganiser: boolean;
    isGoing: boolean;
};

export type SearchEventsResponse = {
    events: EventDto[];
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
};

export type SearchEventsRequest = {
    latitude?: number | null;
    longitude?: number | null;
    radiusKm?: number | null;
    startAfter?: string | null;
    startBefore?: string | null;
    tags?: string[] | null;
    searchText?: string | null;
    onlyMyEvents?: boolean;
    page?: number;
    pageSize?: number;
    sortDescending?: boolean;
};

export type Attendee = {
    id: string;
    name: string;
};

export type CreateEventRequest = {
    title: string;
    description?: string | null;
    startAtUtc: string;
    duration: string;
    maxCapacity?: number | null;
    tags?: string[] | null;
    accessibilityInformation: string;
    location: EventLocation;
    timezone?: string | null;
    videoUrl?: string | null;
};

export type UpdateEventRequest = {
    title: string;
    description?: string | null;
    startAtUtc: string;
    duration: string;
    maxCapacity?: number | null;
    tags?: string[] | null;
    accessibilityInformation: string;
    location: EventLocation;
    timezone?: string | null;
    videoUrl?: string | null;
};

export type CloneEventRequest = {
    startAtUtc: string;
    title?: string | null;
    description?: string | null;
    duration?: string | null;
    maxCapacity?: number | null;
    tags?: string[] | null;
    accessibilityInformation?: string | null;
    location?: EventLocation | null;
    timezone?: string | null;
};

export async function searchEvents(request: SearchEventsRequest = {}): Promise<SearchEventsResponse> {
    return apiFetch<SearchEventsResponse>("/events/search", {
        method: "POST",
        auth: request.onlyMyEvents ? "required" : "optional",
        body: request,
    });
}

export async function getEvent(eventId: string): Promise<EventDetailResponse> {
    return apiFetch<EventDetailResponse>(`/events/${eventId}`, {
        auth: "optional",
    });
}

export async function createEvent(request: CreateEventRequest): Promise<string> {
    return apiFetch<string>("/events", {
        method: "POST",
        auth: "required",
        body: request,
    });
}

export async function updateEvent(eventId: string, request: UpdateEventRequest): Promise<void> {
    await apiFetch<void>(`/events/${eventId}`, {
        method: "PUT",
        auth: "required",
        body: request,
    });
}

export async function cloneEvent(eventId: string, request: CloneEventRequest): Promise<string> {
    return apiFetch<string>(`/events/${eventId}/clone`, {
        method: "POST",
        auth: "required",
        body: request,
    });
}

export async function bookEvent(eventId: string): Promise<void> {
    await apiFetch<void>(`/events/${eventId}/bookings`, {
        method: "POST",
        auth: "required",
    });
}

export async function bookEventAsGuest(eventId: string, guestName: string): Promise<void> {
    await apiFetch<void>(`/events/${eventId}/bookings/guest`, {
        method: "POST",
        auth: "none",
        body: { guestName },
    });
}

export async function cancelEventBooking(
    eventId: string,
    reason?: string | null
): Promise<void> {
    await apiFetch<void>(`/events/${eventId}/bookings/cancel`, {
        method: "POST",
        auth: "required",
        body: { reason: reason ?? null },
    });
}

export async function getEventAttendees(
    eventId: string
): Promise<Attendee[]> {
    const data = await apiFetch<{ attendees: Attendee[] }>(`/events/${eventId}/attendees`, {
        auth: "required",
    });
    return data.attendees;
}

export type PresignResponse = {
    intentId: string;
    uploadUrl: string;
    publicUrl: string;
    expiresInSeconds: number;
};

export type FinalizeImageResponse = {
    id: string;
    eventId: string;
    url: string;
    isCover: boolean;
    sortOrder: number;
};

export async function presignEventImage(
    eventId: string,
    fileName: string,
    contentType: string,
    fileSizeBytes: number
): Promise<PresignResponse> {
    return apiFetch<PresignResponse>(`/events/${eventId}/images/presign`, {
        method: "POST",
        auth: "required",
        body: { fileName, contentType, fileSizeBytes },
    });
}

export async function finalizeEventImage(
    eventId: string,
    intentId: string
): Promise<FinalizeImageResponse> {
    return apiFetch<FinalizeImageResponse>(`/events/${eventId}/images`, {
        method: "POST",
        auth: "required",
        body: { intentId },
    });
}

export type EventUpdateDto = {
    id: string;
    message: string;
    createdAtUtc: string;
};

export type EventUpdatesResponse = {
    updates: EventUpdateDto[];
};

export async function getEventUpdates(eventId: string): Promise<EventUpdatesResponse> {
    return apiFetch<EventUpdatesResponse>(`/events/${eventId}/updates`, {
        auth: "none",
    });
}

export async function postEventUpdate(eventId: string, message: string): Promise<string> {
    return apiFetch<string>(`/events/${eventId}/updates`, {
        method: "POST",
        auth: "required",
        body: { message },
    });
}
