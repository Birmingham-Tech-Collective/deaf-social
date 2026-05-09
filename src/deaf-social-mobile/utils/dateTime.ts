/**
 * Date and time utilities for event creation and display.
 */

/**
 * Convert minutes to HH:MM:SS duration string format.
 */
export function toDurationString(totalMinutes: number): string {
  const safeMinutes = Number.isFinite(totalMinutes) ? Math.max(1, Math.round(totalMinutes)) : 60;
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;
  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:00`;
}

/**
 * Get the user's current timezone, falling back to UTC if unavailable.
 */
export function getTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";
  } catch {
    return "UTC";
  }
}

/**
 * Parse ISO string to Date, returning null if invalid.
 */
export function parseDateInput(value: string): Date | null {
  if (!value.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

/**
 * Convert Date to ISO string, returning null if invalid.
 */
export function dateToISOString(date: Date | null): string | null {
  if (!date || Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

/**
 * Format a UTC date string for display: "12 May 2026, 14:30"
 */
export function formatEventDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
