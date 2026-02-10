import { apiFetch } from "@/api/client";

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
    return apiFetch<PlacePrediction[]>("/locations/autocomplete", {
        query: { input, sessionToken },
    });
}

export async function fetchPlaceDetails(
    placeId: string,
    sessionToken?: string
): Promise<PlaceDetails> {
    return apiFetch<PlaceDetails>("/locations/details", {
        query: { placeId, sessionToken },
    });
}
