const apiBase = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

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
};

export async function searchEvents(): Promise<SearchEventsResponse> {
    if (!apiBase) throw new Error("Missing EXPO_PUBLIC_API_BASE_URL");

    const url = `${apiBase}/events/search`;
    const res = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`POST /events/search failed: ${res.status} ${text}`);
    }

    const data = await res.json();
    // Support Ardalis.Result wrapper: { value: { events: ... } }
    if (data && typeof data === "object" && "value" in data) {
        return (data as { value: SearchEventsResponse }).value;
    }
    return data as SearchEventsResponse;
}

export async function getEvent(eventId: string, accessToken?: string | null): Promise<EventDetailResponse> {
    if (!apiBase) throw new Error("Missing EXPO_PUBLIC_API_BASE_URL");

    const url = `${apiBase}/events/${eventId}`;
    const headers: Record<string, string> = {};
    if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
    }

    const res = await fetch(url, { headers });
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`GET /events/${eventId} failed: ${res.status} ${text}`);
    }

    const data = await res.json();
    if (data && typeof data === "object" && "value" in data) {
        return (data as { value: EventDetailResponse }).value;
    }
    return data as EventDetailResponse;
}

export async function createEvent(accessToken: string, request: CreateEventRequest): Promise<string> {
    if (!apiBase) throw new Error("Missing EXPO_PUBLIC_API_BASE_URL");

    const url = `${apiBase}/events`;
    const res = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(request),
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`POST /events failed: ${res.status} ${text}`);
    }

    const data = await res.json();
    if (data && typeof data === "object" && "value" in data) {
        return (data as { value: string }).value;
    }
    return data as string;
}

export async function bookEvent(accessToken: string, eventId: string): Promise<void> {
    if (!apiBase) throw new Error("Missing EXPO_PUBLIC_API_BASE_URL");

    const url = `${apiBase}/events/${eventId}/bookings`;
    const res = await fetch(url, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${accessToken}`,
        },
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`POST /events/${eventId}/bookings failed: ${res.status} ${text}`);
    }
}

export async function cancelEventBooking(
    accessToken: string,
    eventId: string,
    reason?: string | null
): Promise<void> {
    if (!apiBase) throw new Error("Missing EXPO_PUBLIC_API_BASE_URL");

    const url = `${apiBase}/events/${eventId}/bookings/cancel`;
    const res = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ reason: reason ?? null }),
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`POST /events/${eventId}/bookings/cancel failed: ${res.status} ${text}`);
    }
}
