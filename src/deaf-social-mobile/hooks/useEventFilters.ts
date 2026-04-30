import { useCallback, useState } from "react";
import { parseDateInput } from "@/utils/dateTime";
import { validateDateRange } from "@/utils/validation";

export type Filters = {
    searchText: string;
    locationText: string;
    startAfterText: string;
    startBeforeText: string;
    viewPastEvents: boolean;
    onlyMyEvents: boolean;
    tags: string[];
};

const defaultFilters: Filters = {
    searchText: "",
    locationText: "",
    startAfterText: "",
    startBeforeText: "",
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

    const applyFilters = useCallback(() => {
        const { error } = validateDateRange(
            draft.startAfterText,
            draft.startBeforeText,
            (value) => {
                const date = parseDateInput(value);
                return date ? date.toISOString() : null;
            }
        );

        if (error) {
            setFilterError(error);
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
    };
}
