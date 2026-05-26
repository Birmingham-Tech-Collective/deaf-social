import * as SecureStore from "expo-secure-store";

function key(eventId: string) {
    return `guest_rsvpd_${eventId}`;
}

export async function checkGuestRsvpd(eventId: string): Promise<boolean> {
    const val = await SecureStore.getItemAsync(key(eventId));
    return val === "1";
}

export async function markGuestRsvpd(eventId: string): Promise<void> {
    await SecureStore.setItemAsync(key(eventId), "1");
}
