import { ScrollView, StyleSheet, View } from "react-native";
import { Button, Chip, Modal, Portal, Switch, Text, TextInput, useTheme } from "react-native-paper";
import { Filters, DatePreset } from "@/hooks/useEventFilters";
import { CityName, CITIES } from "@/constants/cities";
import { EVENT_TAGS } from "@/constants/eventTags";
import { EventDateTimePicker } from "@/components/EventDateTimePicker";
import { commonStyles } from "@/styles/common";
import { spacing } from "@/styles/spacing";

const CITY_NAMES = Object.keys(CITIES) as CityName[];
const DATE_PRESETS: { key: DatePreset; label: string }[] = [
    { key: "today", label: "Today" },
    { key: "this_week", label: "This week" },
    { key: "next_week", label: "Next week" },
    { key: "custom", label: "Pick dates" },
];

type EventFilterModalProps = {
    visible: boolean;
    draft: Filters;
    onDraftChange: (draft: Filters) => void;
    error: string | null;
    onApply: () => void;
    onCancel: () => void;
};

export function EventFilterModal({
    visible,
    draft,
    onDraftChange,
    error,
    onApply,
    onCancel,
}: EventFilterModalProps) {
    const theme = useTheme();

    const toggleCity = (city: CityName) =>
        onDraftChange({ ...draft, city: draft.city === city ? null : city });

    const togglePreset = (preset: DatePreset) =>
        onDraftChange({
            ...draft,
            datePreset: draft.datePreset === preset ? null : preset,
            customStartDate: preset !== "custom" ? null : draft.customStartDate,
            customEndDate: preset !== "custom" ? null : draft.customEndDate,
        });

    const toggleTag = (label: string) => {
        const selected = draft.tags.includes(label);
        onDraftChange({
            ...draft,
            tags: selected ? draft.tags.filter((t) => t !== label) : [...draft.tags, label],
        });
    };

    return (
        <Portal>
            <Modal
                visible={visible}
                onDismiss={onCancel}
                contentContainerStyle={[commonStyles.modal, { backgroundColor: theme.colors.surface }]}
            >
                <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll}>
                    {/* Header row: title + Reset */}
                    <View style={styles.titleRow}>
                        <Text variant="titleLarge" style={styles.title}>Filters</Text>
                        <Button
                            mode="text"
                            compact
                            onPress={() =>
                                onDraftChange({
                                    searchText: "",
                                    city: null,
                                    datePreset: null,
                                    customStartDate: null,
                                    customEndDate: null,
                                    viewPastEvents: false,
                                    onlyMyEvents: false,
                                    tags: [],
                                })
                            }
                        >
                            Reset
                        </Button>
                    </View>

                    {error && <Text style={[styles.error, { color: theme.colors.error }]}>{error}</Text>}

                    <TextInput
                        label="Search by name"
                        // Paper's visual `label` is not wired to the underlying input on web,
                        // so set an explicit accessible name for WCAG 4.1.2.
                        accessibilityLabel="Search by name"
                        mode="outlined"
                        value={draft.searchText}
                        onChangeText={(v) => onDraftChange({ ...draft, searchText: v })}
                        style={styles.nameInput}
                    />

                    <Text variant="labelLarge" style={styles.sectionLabel}>City</Text>
                    <View style={styles.pillRow}>
                        {CITY_NAMES.map((city) => (
                            <Chip
                                key={city}
                                selected={draft.city === city}
                                onPress={() => toggleCity(city)}
                                style={styles.pill}
                            >
                                {city}
                            </Chip>
                        ))}
                    </View>

                    <Text variant="labelLarge" style={styles.sectionLabel}>When</Text>
                    <View style={styles.pillRow}>
                        {DATE_PRESETS.map(({ key, label }) => (
                            <Chip
                                key={key}
                                selected={draft.datePreset === key}
                                onPress={() => togglePreset(key)}
                                style={styles.pill}
                            >
                                {label}
                            </Chip>
                        ))}
                    </View>

                    {draft.datePreset === "custom" && (
                        <View style={styles.customDates}>
                            <EventDateTimePicker
                                label="From"
                                value={draft.customStartDate}
                                onChange={(d) => onDraftChange({ ...draft, customStartDate: d })}
                            />
                            <EventDateTimePicker
                                label="To"
                                value={draft.customEndDate}
                                onChange={(d) => onDraftChange({ ...draft, customEndDate: d })}
                            />
                        </View>
                    )}

                    <Text variant="labelLarge" style={styles.sectionLabel}>Type of meet</Text>
                    <View style={styles.pillRow}>
                        {EVENT_TAGS.map((tag) => (
                            <Chip
                                key={tag.label}
                                selected={draft.tags.includes(tag.label)}
                                onPress={() => toggleTag(tag.label)}
                                style={styles.pill}
                            >
                                {`${tag.emoji} ${tag.label}`}
                            </Chip>
                        ))}
                    </View>

                    {/* Toggle rows */}
                    <View style={[styles.toggleCard, { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.outline }]}>
                        {!draft.datePreset && (
                            <View style={[styles.toggleRow, styles.toggleRowBorder, { borderColor: theme.colors.outline }]}>
                                <Text variant="bodyMedium">View past events</Text>
                                <Switch
                                    accessibilityLabel="View past events"
                                    value={draft.viewPastEvents}
                                    onValueChange={(v) => onDraftChange({ ...draft, viewPastEvents: v })}
                                />
                            </View>
                        )}
                        <View style={styles.toggleRow}>
                            <Text variant="bodyMedium">Only my events</Text>
                            <Switch
                                accessibilityLabel="Only my events"
                                value={draft.onlyMyEvents}
                                onValueChange={(v) => onDraftChange({ ...draft, onlyMyEvents: v })}
                            />
                        </View>
                    </View>

                    {/* Full-width Apply + ghost Cancel */}
                    <Button
                        mode="contained"
                        onPress={onApply}
                        style={[styles.applyButton, { backgroundColor: theme.colors.onBackground }]}
                        contentStyle={styles.applyButtonContent}
                        labelStyle={{ color: theme.colors.background, fontSize: 16, fontWeight: "600" }}
                    >
                        Show events
                    </Button>
                    <Button mode="text" onPress={onCancel} style={styles.cancelButton}>
                        Cancel
                    </Button>
                </ScrollView>
            </Modal>
        </Portal>
    );
}

const styles = StyleSheet.create({
    scroll: {
        flexGrow: 0,
    },
    titleRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: spacing.xs,
    },
    title: {
        fontWeight: "700",
    },
    nameInput: {
        marginTop: spacing.xs,
        marginBottom: spacing.xs,
    },
    error: {
        marginBottom: spacing.sm,
    },
    sectionLabel: {
        marginTop: spacing.md,
        marginBottom: spacing.sm,
        fontWeight: "700",
        letterSpacing: 0.5,
    },
    pillRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: spacing.xs,
    },
    pill: {
        alignSelf: "flex-start",
    },
    customDates: {
        gap: spacing.md,
        marginTop: spacing.sm,
    },
    toggleCard: {
        marginTop: spacing.lg,
        borderRadius: 14,
        borderWidth: 1,
        overflow: "hidden",
    },
    toggleRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 14,
        paddingHorizontal: spacing.md,
    },
    toggleRowBorder: {
        borderBottomWidth: 1,
    },
    applyButton: {
        marginTop: spacing.lg,
        borderRadius: 14,
    },
    applyButtonContent: {
        height: 52,
    },
    cancelButton: {
        marginTop: spacing.sm,
        marginBottom: spacing.xs,
    },
});
