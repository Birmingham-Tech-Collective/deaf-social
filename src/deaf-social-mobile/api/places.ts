const apiBase = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

export type PlacePrediction = {
    placeId: string;
    description: string;
    mainText?: string | null;
    secondaryText?: string | null;
};

export type PlaceDetails = {
    placeId: string;
    name: string;
    formattedAddress?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    postcode?: string | null;
};

export async function searchPlaces(
    input: string,
    sessionToken?: string
): Promise<PlacePrediction[]> {
    if (!apiBase) throw new Error("Missing EXPO_PUBLIC_API_BASE_URL");

    const params = new URLSearchParams({ input });
    if (sessionToken) params.set("sessionToken", sessionToken);
    const url = `${apiBase}/locations/autocomplete?${params.toString()}`;

    const res = await fetch(url);
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`GET /locations/autocomplete failed: ${res.status} ${text}`);
    }

    return (await res.json()) as PlacePrediction[];
}

export async function fetchPlaceDetails(
    placeId: string,
    sessionToken?: string
): Promise<PlaceDetails> {
    if (!apiBase) throw new Error("Missing EXPO_PUBLIC_API_BASE_URL");

    const params = new URLSearchParams({ placeId });
    if (sessionToken) params.set("sessionToken", sessionToken);
    const url = `${apiBase}/locations/details?${params.toString()}`;

    const res = await fetch(url);
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`GET /locations/details failed: ${res.status} ${text}`);
    }

    return (await res.json()) as PlaceDetails;
}
