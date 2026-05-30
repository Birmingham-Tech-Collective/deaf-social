import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

function key(eventId: string) {
    return `guest_rsvpd_${eventId}`;
}

export async function checkGuestRsvpd(eventId: string): Promise<boolean> {
    if (Platform.OS === "web") {
        return localStorage.getItem(key(eventId)) === "1";
    }
    const val = await SecureStore.getItemAsync(key(eventId));
    return val === "1";
}

export async function markGuestRsvpd(eventId: string): Promise<void> {
    if (Platform.OS === "web") {
        localStorage.setItem(key(eventId), "1");
        return;
    }
    await SecureStore.setItemAsync(key(eventId), "1");
}
