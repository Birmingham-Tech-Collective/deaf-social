import { useCallback, useState } from "react";
import { CityName } from "@/constants/cities";

export type DatePreset = "today" | "this_week" | "next_week" | "custom";

export type Filters = {
    searchText: string;
    city: CityName | null;
    datePreset: DatePreset | null;
    customStartDate: Date | null;
    customEndDate: Date | null;
    viewPastEvents: boolean;
    onlyMyEvents: boolean;
    tags: string[];
};

const defaultFilters: Filters = {
    searchText: "",
    city: null,
    datePreset: null,
    customStartDate: null,
    customEndDate: null,
    viewPastEvents: false,
    onlyMyEvents: false,
    tags: [],
};

export function useEventFilters() {
    const [filters, setFilters] = useState<Filters>(defaultFilters);
    const [draft, setDraft] = useState<Filters>(defaultFilters);
    const [filterError, setFilterError] = useState<string | null>(null);
    const [filterOpen, setFilterOpen] = useState(false);

    const openFilter = useCallback(() => {
        setDraft(filters);
        setFilterError(null);
        setFilterOpen(true);
    }, [filters]);

    const cancelFilter = useCallback(() => {
        setDraft(filters);
        setFilterOpen(false);
    }, [filters]);

    const toggleQuickTag = useCallback((tag: string) => {
        setFilters((prev) => {
            const newTags = prev.tags.includes(tag)
                ? prev.tags.filter((t) => t !== tag)
                : [...prev.tags, tag];
            return { ...prev, tags: newTags };
        });
        setDraft((prev) => {
            const newTags = prev.tags.includes(tag)
                ? prev.tags.filter((t) => t !== tag)
                : [...prev.tags, tag];
            return { ...prev, tags: newTags };
        });
    }, []);

    const clearQuickTags = useCallback(() => {
        setFilters((prev) => ({ ...prev, tags: [] }));
        setDraft((prev) => ({ ...prev, tags: [] }));
    }, []);

    const applyFilters = useCallback(() => {
        if (
            draft.datePreset === "custom" &&
            draft.customStartDate &&
            draft.customEndDate &&
            draft.customStartDate > draft.customEndDate
        ) {
            setFilterError("Start date must be before end date.");
            return;
        }

        setFilters(draft);
        setFilterOpen(false);
    }, [draft]);

    return {
        filters,
        draft,
        setDraft,
        filterError,
        filterOpen,
        openFilter,
        cancelFilter,
        applyFilters,
        toggleQuickTag,
        clearQuickTags,
    };
}
