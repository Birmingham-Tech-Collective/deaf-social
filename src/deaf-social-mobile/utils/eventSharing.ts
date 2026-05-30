import { Platform, Share } from "react-native";
import { EventDto } from "@/api/events";

/**
 * Generates a platform-aware deep link or absolute web URL for an event
 * @param eventId - The event ID
 * @returns Deep link for mobile, absolute URL for web
 */
export function generateEventShareUrl(eventId: string): string {
  const isWeb = Platform.OS === "web";

  if (isWeb) {
    // Web: Build absolute URL from current location
    const webBaseUrl = typeof window !== "undefined"
      ? `${window.location.protocol}//${window.location.host}`
      : process.env.EXPO_PUBLIC_WEB_BASE_URL || "";

    if (!webBaseUrl) {
      console.warn("Unable to determine web base URL");
      return `/events/${eventId}`;
    }

    const url = `${webBaseUrl}/events/${eventId}`;
    console.log("Share URL:", url);
    return url;
  }

  // Mobile: Use deep link scheme
  return `deafsocialmobile://events/${eventId}`;
}

/**
 * Formats event details into a shareable message
 * @param event - The event to format
 * @returns Formatted share message
 */
export function generateShareMessage(event: EventDto): string {
  const startDate = new Date(event.startAtUtc).toLocaleString();
  const location = event.location?.locationName || (event.location?.onlineUrl ? "Online" : "TBA");
  const description = event.description ? event.description.substring(0, 100) : "";

  let message = `Event: ${event.title}\n`;
  message += `Date & Time: ${startDate}\n`;
  message += `Location: ${location}\n`;

  if (description) {
    message += `Description: ${description}${event.description && event.description.length > 100 ? "..." : ""}\n`;
  }

  return message;
}

/**
 * Opens native share sheet or web fallback for an event
 * Handles platform-specific sharing on iOS/Android and web
 * @param event - The event to share
 * @param eventId - The event ID (for generating link)
 */
export async function shareEvent(event: EventDto, eventId: string): Promise<void> {
  const isWeb = Platform.OS === "web";
  const shareUrl = generateEventShareUrl(eventId);
  const shareMessage = generateShareMessage(event);

  if (isWeb) {
    // Web: Try Web Share API, fallback to clipboard
    await shareEventWeb(shareMessage, shareUrl);
  } else {
    // iOS/Android: Use native Share API
    await Share.share({
      message: shareMessage,
      url: shareUrl, // iOS only - fallback if Share API not fully supported
      title: `Share: ${event.title}`,
    });
  }
}

/**
 * Handles web sharing with fallback to clipboard
 * Tries Web Share API first, falls back to copying link to clipboard
 */
async function shareEventWeb(message: string, url: string): Promise<void> {
  const fullMessage = `${message}Join: ${url}`;

  // Try Web Share API if available (modern browsers)
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({
        title: `Deaf Social — ${event.title}`,
        text: message,
        url: url,
      });
      return;
    } catch (err: any) {
      // User cancelled share or API error - silently fail
      if (err.name !== "AbortError") {
        console.debug("Web Share API error:", err.message);
      }
      return;
    }
  }

  // Fallback: Copy to clipboard
  try {
    // Create a temporary text to copy
    const textToCopy = `${message}Join: ${url}`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(textToCopy);
      // Note: Toast notification should be shown by the calling component
    } else {
      // Older browser fallback - try execCommand
      const textArea = document.createElement("textarea");
      textArea.value = textToCopy;
      textArea.style.position = "fixed";
      textArea.style.left = "-999999px";
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
    }
  } catch (err) {
    console.error("Failed to copy link:", err);
  }
}
