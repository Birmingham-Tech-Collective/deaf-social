import { Linking, Platform } from "react-native";
import * as Clipboard from "expo-clipboard";
import { EventLocation } from "@/api/events";

/** Formats a human-readable address string for display/copying */
export function getAddressString(location: EventLocation): string {
  const parts = [location.locationName, location.locationDescription, location.postcode];
  return parts.filter(Boolean).join(", ");
}

/** Builds a universal Google Maps URL that works on all platforms.
 *  On mobile, the OS will offer to open in the native maps app. */
export function buildMapsUrl(location: EventLocation): string {
  if (location.placeId) {
    return `https://www.google.com/maps/place/?q=place_id:${location.placeId}`;
  }
  const query = encodeURIComponent(getAddressString(location));
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

/** Opens the location in the user's preferred maps application */
export async function openInMaps(location: EventLocation): Promise<void> {
  const url = buildMapsUrl(location);
  await Linking.openURL(url);
}

/** Copies the formatted address string to the clipboard (cross-platform) */
export async function copyLocationToClipboard(location: EventLocation): Promise<void> {
  const address = getAddressString(location);
  if (Platform.OS === "web") {
    await navigator.clipboard.writeText(address);
  } else {
    await Clipboard.setStringAsync(address);
  }
}
