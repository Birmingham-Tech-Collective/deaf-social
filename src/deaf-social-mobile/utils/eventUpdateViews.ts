/**
 * Tracks, per device, the latest event-update timestamp a user has seen for each event.
 * Used to show an "unviewed update" indicator on event cards that clears once the event
 * is opened. Stored locally (no server-side per-user state) — mirrors guestRsvpStore.
 *
 * Storage is a single JSON map { [eventId]: latestSeenIso } under one key.
 */
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const STORE_KEY = "event_update_views";

type ViewMap = Record<string, string>;

async function readRaw(): Promise<string | null> {
    if (Platform.OS === "web") {
        return localStorage.getItem(STORE_KEY);
    }
    return SecureStore.getItemAsync(STORE_KEY);
}

async function writeRaw(value: string): Promise<void> {
    if (Platform.OS === "web") {
        localStorage.setItem(STORE_KEY, value);
        return;
    }
    await SecureStore.setItemAsync(STORE_KEY, value);
}

export async function getViewedUpdates(): Promise<ViewMap> {
    try {
        const raw = await readRaw();
        return raw ? (JSON.parse(raw) as ViewMap) : {};
    } catch {
        return {};
    }
}

/** True when the event has an update newer than the last one this device viewed. */
export function hasUnviewedUpdate(
    viewed: ViewMap,
    eventId: string,
    latestUpdateAtUtc?: string | null
): boolean {
    if (!latestUpdateAtUtc) return false;
    const seen = viewed[eventId];
    if (!seen) return true;
    return new Date(latestUpdateAtUtc).getTime() > new Date(seen).getTime();
}

/** Records that the user has now seen updates up to `latestUpdateAtUtc` for this event. */
export async function markUpdatesViewed(
    eventId: string,
    latestUpdateAtUtc?: string | null
): Promise<void> {
    if (!latestUpdateAtUtc) return;
    const viewed = await getViewedUpdates();
    if (viewed[eventId] === latestUpdateAtUtc) return;
    viewed[eventId] = latestUpdateAtUtc;
    await writeRaw(JSON.stringify(viewed));
}
