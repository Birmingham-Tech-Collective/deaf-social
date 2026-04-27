import { View } from "react-native";
import { Button, Modal, Portal, Switch, Text, TextInput, useTheme } from "react-native-paper";
import { Filters } from "@/hooks/useEventFilters";
import { commonStyles } from "@/styles/common";
import { spacing } from "@/styles/spacing";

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

    return (
        <Portal>
            <Modal
                visible={visible}
                onDismiss={onCancel}
                contentContainerStyle={[commonStyles.modal, { backgroundColor: theme.colors.surface }]}
            >
                <Text variant="titleLarge">Filters</Text>
                {error && <Text style={{ color: theme.colors.error }}>{error}</Text>}

                <TextInput
                    label="Name"
                    mode="outlined"
                    value={draft.searchText}
                    onChangeText={(v) => onDraftChange({ ...draft, searchText: v })}
                    placeholder="Search by event name"
                />

                <TextInput
                    label="Location"
                    mode="outlined"
                    value={draft.locationText}
                    onChangeText={(v) => onDraftChange({ ...draft, locationText: v })}
                    placeholder="Search by location name"
                />

                <TextInput
                    label="Start date/time (ISO)"
                    mode="outlined"
                    value={draft.startAfterText}
                    onChangeText={(v) => onDraftChange({ ...draft, startAfterText: v })}
                    placeholder="2026-02-10T18:30"
                />

                <TextInput
                    label="End date/time (ISO)"
                    mode="outlined"
                    value={draft.startBeforeText}
                    onChangeText={(v) => onDraftChange({ ...draft, startBeforeText: v })}
                    placeholder="2026-02-12T18:30"
                />

                <View style={commonStyles.row}>
                    <Text variant="bodyMedium">View past events</Text>
                    <Switch
                        value={draft.viewPastEvents}
                        onValueChange={(v) => onDraftChange({ ...draft, viewPastEvents: v })}
                    />
                </View>

                <View style={commonStyles.row}>
                    <Text variant="bodyMedium">Only my events</Text>
                    <Switch
                        value={draft.onlyMyEvents}
                        onValueChange={(v) => onDraftChange({ ...draft, onlyMyEvents: v })}
                    />
                </View>

                <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: spacing.md }}>
                    <Button mode="text" onPress={onCancel}>
                        Cancel
                    </Button>
                    <Button mode="contained" onPress={onApply}>
                        Apply
                    </Button>
                </View>
            </Modal>
        </Portal>
    );
}
