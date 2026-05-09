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
    { key: "custom", label: "Custom" },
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
                    <Text variant="titleLarge" style={styles.title}>Filters</Text>
                    {error && <Text style={[styles.error, { color: theme.colors.error }]}>{error}</Text>}

                    <TextInput
                        label="Search by name"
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

                    <Text variant="labelLarge" style={styles.sectionLabel}>Date</Text>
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

                    <Text variant="labelLarge" style={styles.sectionLabel}>Tags</Text>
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

                    {!draft.datePreset && (
                        <View style={[commonStyles.row, styles.toggle]}>
                            <Text variant="bodyMedium">View past events</Text>
                            <Switch
                                value={draft.viewPastEvents}
                                onValueChange={(v) => onDraftChange({ ...draft, viewPastEvents: v })}
                            />
                        </View>
                    )}

                    <View style={[commonStyles.row, styles.toggle]}>
                        <Text variant="bodyMedium">Only my events</Text>
                        <Switch
                            value={draft.onlyMyEvents}
                            onValueChange={(v) => onDraftChange({ ...draft, onlyMyEvents: v })}
                        />
                    </View>

                    <View style={styles.actions}>
                        <Button mode="text" onPress={onCancel}>Cancel</Button>
                        <Button mode="contained" onPress={onApply}>Apply</Button>
                    </View>
                </ScrollView>
            </Modal>
        </Portal>
    );
}

const styles = StyleSheet.create({
    scroll: {
        flexGrow: 0,
    },
    title: {
        marginBottom: spacing.sm,
    },
    nameInput: {
        marginTop: spacing.sm,
    },
    error: {
        marginBottom: spacing.sm,
    },
    sectionLabel: {
        marginTop: spacing.md,
        marginBottom: spacing.sm,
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
    toggle: {
        marginTop: spacing.md,
    },
    actions: {
        flexDirection: "row",
        justifyContent: "flex-end",
        gap: spacing.md,
        marginTop: spacing.lg,
    },
});
