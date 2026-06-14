/**
 * Event formatting and mapping utilities.
 */
import { EventDto } from "@/api/events";
import { formatEventDate } from "@/utils/dateTime";

export type EventListItem = {
  id: string;
  title: string;
  when: string;
  where: string;
  peopleGoing: number;
  coverImageUrl?: string | null;
  startAtUtc: string;
  latestUpdateAtUtc?: string | null;
};

/**
 * Map EventDto from API to display-friendly EventListItem.
 */
export function mapEvent(evt: EventDto): EventListItem {
  return {
    id: evt.id,
    title: evt.title,
    when: formatEventDate(evt.startAtUtc),
    where: evt.location?.locationName ?? "TBA",
    peopleGoing: evt.guestCount,
    coverImageUrl: evt.coverImageUrl ?? null,
    startAtUtc: evt.startAtUtc,
    latestUpdateAtUtc: evt.latestUpdateAtUtc ?? null,
  };
}

/**
 * Filter events by location text.
 */
export function filterEventsByLocation(
  events: EventListItem[],
  locationQuery: string
): EventListItem[] {
  const query = locationQuery.trim().toLowerCase();
  if (!query) return events;
  return events.filter((item) => item.where.toLowerCase().includes(query));
}
