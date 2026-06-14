import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { EventListItem } from "@/utils/eventFormatting";
import { getViewedUpdates, hasUnviewedUpdate } from "@/utils/eventUpdateViews";

/** Shared query key for the locally-stored "updates viewed" map. */
export const VIEWED_UPDATES_QUERY_KEY = ["viewedUpdates"] as const;

/**
 * Returns the set of event ids that have an organiser update this device hasn't seen yet.
 * The viewed-store is read via React Query so that marking an event viewed (and invalidating
 * this key from the detail screen) re-derives the badges on the list automatically.
 */
export function useUnviewedUpdates(events: EventListItem[]): Set<string> {
    const { data: viewed = {} } = useQuery({
        queryKey: VIEWED_UPDATES_QUERY_KEY,
        queryFn: getViewedUpdates,
        staleTime: 0,
    });

    return useMemo(() => {
        const ids = new Set<string>();
        for (const e of events) {
            if (hasUnviewedUpdate(viewed, e.id, e.latestUpdateAtUtc)) {
                ids.add(e.id);
            }
        }
        return ids;
    }, [events, viewed]);
}
