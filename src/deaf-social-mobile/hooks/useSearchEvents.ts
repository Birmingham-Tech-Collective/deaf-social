import { useQuery } from "@tanstack/react-query";
import { searchEvents } from "@/api/events";
import { mapEvent, EventListItem } from "@/utils/eventFormatting";
import { Filters } from "./useEventFilters";
import { CITIES } from "@/constants/cities";

function resolveDateRange(filters: Filters): { startAfter: string | null; startBefore: string | null } {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    if (filters.datePreset === "today") {
        const end = new Date(todayStart);
        end.setHours(23, 59, 59, 999);
        return { startAfter: todayStart.toISOString(), startBefore: end.toISOString() };
    }

    if (filters.datePreset === "next_week") {
        const startOfNextWeek = new Date(todayStart);
        const daysUntilMonday = ((8 - startOfNextWeek.getDay()) % 7) || 7;
        startOfNextWeek.setDate(startOfNextWeek.getDate() + daysUntilMonday);
        const endOfNextWeek = new Date(startOfNextWeek);
        endOfNextWeek.setDate(endOfNextWeek.getDate() + 6);
        endOfNextWeek.setHours(23, 59, 59, 999);
        return { startAfter: startOfNextWeek.toISOString(), startBefore: endOfNextWeek.toISOString() };
    }

    if (filters.datePreset === "this_week") {
        const end = new Date(todayStart);
        const daysUntilSunday = (7 - end.getDay()) % 7 || 7;
        end.setDate(end.getDate() + daysUntilSunday);
        end.setHours(23, 59, 59, 999);
        return { startAfter: todayStart.toISOString(), startBefore: end.toISOString() };
    }

    if (filters.datePreset === "custom") {
        return {
            startAfter: filters.customStartDate?.toISOString() ?? null,
            startBefore: filters.customEndDate?.toISOString() ?? null,
        };
    }

    // No preset — show upcoming events by default unless viewPastEvents is on
    return {
        startAfter: filters.viewPastEvents ? null : new Date().toISOString(),
        startBefore: null,
    };
}

export function useSearchEvents(filters: Filters) {
    return useQuery<EventListItem[], Error>({
        queryKey: ["events", filters],
        queryFn: async () => {
            const { startAfter, startBefore } = resolveDateRange(filters);
            const cityCoords = filters.city ? CITIES[filters.city] : null;

            const response = await searchEvents({
                searchText: filters.searchText.trim() || null,
                startAfter,
                startBefore,
                onlyMyEvents: filters.onlyMyEvents,
                tags: filters.tags.length > 0 ? filters.tags : null,
                latitude: cityCoords?.lat ?? null,
                longitude: cityCoords?.lng ?? null,
                radiusKm: cityCoords?.radiusKm ?? null,
                sortDescending: filters.viewPastEvents,
            });

            return (response?.events ?? []).map(mapEvent);
        },
    });
}
