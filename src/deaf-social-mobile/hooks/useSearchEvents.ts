import { useQuery } from "@tanstack/react-query";
import { searchEvents } from "@/api/events";
import { mapEvent, filterEventsByLocation, EventListItem } from "@/utils/eventFormatting";
import { parseDateInput } from "@/utils/dateTime";
import { Filters } from "./useEventFilters";

export function useSearchEvents(filters: Filters) {
    return useQuery<EventListItem[], Error>({
        queryKey: ["events", filters],
        queryFn: async () => {
            const parsedStartAfter = parseDateInput(filters.startAfterText);
            const parsedStartBefore = parseDateInput(filters.startBeforeText);
            const effectiveStartAfter =
                filters.viewPastEvents || parsedStartAfter
                    ? parsedStartAfter?.toISOString()
                    : new Date().toISOString();

            const response = await searchEvents({
                searchText: filters.searchText.trim() || null,
                startAfter: effectiveStartAfter ?? null,
                startBefore: parsedStartBefore?.toISOString() ?? null,
                onlyMyEvents: filters.onlyMyEvents,
                tags: filters.tags.length > 0 ? filters.tags : null,
            });

            let items = (response?.events ?? []).map(mapEvent);
            items = filterEventsByLocation(items, filters.locationText);
            return items;
        },
    });
}
