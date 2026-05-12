import { useDeferredValue, useEffect, useMemo, useState } from "react";
import * as Crypto from "expo-crypto";
import { fetchPlaceDetails, PlaceDetails, PlacePrediction, searchPlaces } from "@/api/places";

const LOCATION_IN_PERSON = 0;

export function useLocationSearch(locationType: number, onError: (msg: string) => void) {
    const [locationQuery, setLocationQueryRaw] = useState("");
    const [locationResults, setLocationResults] = useState<PlacePrediction[]>([]);
    const [selectedLocation, setSelectedLocation] = useState<PlaceDetails | null>(null);
    const [locationModalOpen, setLocationModalOpen] = useState(false);
    const [sessionToken, setSessionToken] = useState(() => Crypto.randomUUID());
    const [loadingPlaces, setLoadingPlaces] = useState(false);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const deferredLocationQuery = useDeferredValue(locationQuery);

    const locationName = useMemo(() => {
        if (selectedLocation?.name) return selectedLocation.name;
        return locationQuery.trim();
    }, [locationQuery, selectedLocation]);

    const setLocationQuery = (value: string) => {
        setLocationQueryRaw(value);
        setSelectedLocation(null);
    };

    useEffect(() => {
        if (locationType !== LOCATION_IN_PERSON) {
            setLocationResults([]);
            setSelectedLocation(null);
            return;
        }

        if (!locationModalOpen) return;

        const trimmed = deferredLocationQuery.trim();
        if (trimmed.length < 4) {
            setLocationResults([]);
            return;
        }

        const handle = setTimeout(async () => {
            try {
                setLoadingPlaces(true);
                const results = await searchPlaces(trimmed, sessionToken);
                setLocationResults(results);
            } catch (e: any) {
                onError(e?.message ?? "Failed to search places");
            } finally {
                setLoadingPlaces(false);
            }
        }, 800);

        return () => clearTimeout(handle);
    }, [deferredLocationQuery, locationType, sessionToken, locationModalOpen]);

    const onSelectPlace = async (prediction: PlacePrediction) => {
        try {
            setLoadingDetails(true);
            const details = await fetchPlaceDetails(prediction.placeId, sessionToken);
            setSelectedLocation(details);
            setLocationQueryRaw(details.name || prediction.description);
            setLocationResults([]);
            setSessionToken(Crypto.randomUUID());
            setLocationModalOpen(false);
        } catch (e: any) {
            onError(e?.message ?? "Failed to load place details");
        } finally {
            setLoadingDetails(false);
        }
    };

    return {
        locationName,
        selectedLocation,
        locationQuery,
        setLocationQuery,
        setLocationQueryDirect: setLocationQueryRaw,
        locationResults,
        locationModalOpen,
        setLocationModalOpen,
        loadingPlaces,
        loadingDetails,
        onSelectPlace,
    };
}
