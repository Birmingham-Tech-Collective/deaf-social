/**
 * Common style patterns used across multiple pages and components.
 */
import { StyleSheet } from "react-native";
import { spacing } from "./spacing";
import { grid } from "./grid";

export const commonStyles = StyleSheet.create({
  // Layout containers
  safe: {
    flex: 1,
  },
  container: {
    padding: spacing.lg,
    gap: spacing.md,
    flexGrow: 1,
    paddingBottom: spacing.xxxl,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  spacedColumn: {
    gap: spacing.md,
  },

  // Modal styles
  modal: {
    margin: spacing.lg,
    padding: spacing.lg,
    borderRadius: 16,
    maxHeight: "85%",
    gap: spacing.md,
    alignSelf: "center",
    width: "100%",
    maxWidth: grid.detailMaxWidth,
  },
  modalResults: {
    flexGrow: 0,
  },

  // Text styles
  errorText: {
    paddingVertical: spacing.xs,
  },
  helperText: {
    paddingHorizontal: spacing.xs,
  },

  // Image styles
  imageRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  imageThumbWrapper: {
    alignItems: "center",
    gap: spacing.xs,
  },
  imageThumb: {
    width: 80,
    height: 80,
    borderRadius: 8,
  },

  // Section styles
  section: {
    gap: spacing.md,
  },
  sectionTitle: {
    marginBottom: spacing.sm,
  },
});
