/**
 * Form validation utilities.
 */

/**
 * Validate event creation form.
 */
export function validateEventForm(params: {
  title: string;
  accessibilityInfo: string;
  startAt: Date | null;
  durationMinutes: string;
  locationType: number;
  locationName: string;
  onlineUrl: string;
}): string | null {
  const { title, accessibilityInfo, startAt, durationMinutes, locationType, locationName, onlineUrl } = params;

  if (!title.trim()) return "Title is required.";
  if (!accessibilityInfo.trim()) return "Accessibility information is required.";

  if (!startAt || Number.isNaN(startAt.getTime())) {
    return "Start date/time is required.";
  }

  if (!durationMinutes.trim() || Number.isNaN(Number(durationMinutes))) {
    return "Duration must be a number of minutes.";
  }

  const LOCATION_IN_PERSON = 0;
  const LOCATION_ONLINE = 1;

  if (locationType === LOCATION_IN_PERSON && !locationName) {
    return "Please select or enter a location.";
  }

  if (locationType === LOCATION_ONLINE && !onlineUrl.trim()) {
    return "Online URL is required for online events.";
  }

  return null;
}

/**
 * Validate date filter range.
 */
export function validateDateRange(
  startAfterText: string,
  startBeforeText: string,
  parseDate: (value: string) => string | null
): { error: string | null; parsedStart: string | null; parsedEnd: string | null } {
  const parsedStartAfter = parseDate(startAfterText);
  const parsedStartBefore = parseDate(startBeforeText);

  if (startAfterText.trim() && !parsedStartAfter) {
    return { error: "Start date is invalid. Use ISO format e.g. 2026-02-10T18:30", parsedStart: null, parsedEnd: null };
  }

  if (startBeforeText.trim() && !parsedStartBefore) {
    return { error: "End date is invalid. Use ISO format e.g. 2026-02-12T18:30", parsedStart: null, parsedEnd: null };
  }

  if (parsedStartAfter && parsedStartBefore && parsedStartAfter > parsedStartBefore) {
    return { error: "Start date must be before end date.", parsedStart: null, parsedEnd: null };
  }

  return { error: null, parsedStart: parsedStartAfter, parsedEnd: parsedStartBefore };
}
