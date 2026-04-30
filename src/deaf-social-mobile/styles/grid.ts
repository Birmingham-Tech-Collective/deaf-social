import { spacing } from "./spacing";

export const grid = {
    /** Minimum card width before wrapping to the next row (used in event list) */
    cardMinWidth: 280,
    /** Max width of multi-column content areas (e.g. event list grid) */
    contentMaxWidth: 1200,
    /** Max width of single-column detail pages (e.g. event detail) */
    detailMaxWidth: 800,
    gap: spacing.md,
} as const;
