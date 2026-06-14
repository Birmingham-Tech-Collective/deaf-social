import { useState } from "react";
import { View, StyleSheet } from "react-native";
import { Avatar, Divider, List, Text, useTheme } from "react-native-paper";
import { useQuery } from "@tanstack/react-query";
import { getEventUpdates, EventUpdateDto } from "@/api/events";
import { spacing } from "@/styles/spacing";

type Props = {
    eventId: string;
    /** Updates can only be posted by the organiser, so they author every entry. */
    organiserName?: string | null;
};

export function EventUpdatesPanel({ eventId, organiserName }: Props) {
    const theme = useTheme();
    const [expanded, setExpanded] = useState(false);

    const { data, isLoading, error } = useQuery({
        queryKey: ["event", eventId, "updates"],
        enabled: expanded,
        queryFn: () => getEventUpdates(eventId),
    });

    const updates = data?.updates ?? [];

    return (
        <List.Accordion
            title="Event Updates"
            description={!expanded ? "Tap to view updates from the organiser" : undefined}
            expanded={expanded}
            onPress={() => setExpanded((v) => !v)}
            left={(props) => <List.Icon {...props} icon="bell-outline" />}
        >
            <View style={styles.content}>
                {isLoading && <Text variant="bodyMedium">Loading updates...</Text>}
                {error && (
                    <Text style={{ color: theme.colors.error }}>
                        {(error as Error)?.message ?? "Failed to load updates"}
                    </Text>
                )}
                {!isLoading && !error && updates.length === 0 && (
                    <Text variant="bodyMedium" style={styles.empty}>
                        No updates yet.
                    </Text>
                )}
                {updates.map((update, index) => (
                    <View key={update.id}>
                        <UpdateItem update={update} organiserName={organiserName} />
                        {index < updates.length - 1 && <Divider />}
                    </View>
                ))}
            </View>
        </List.Accordion>
    );
}

function UpdateItem({ update, organiserName }: { update: EventUpdateDto; organiserName?: string | null }) {
    const theme = useTheme();
    const timestamp = new Date(update.createdAtUtc).toLocaleString();
    const initial = organiserName?.trim().slice(0, 1).toUpperCase() || "?";

    return (
        <View style={styles.updateItem}>
            <Avatar.Text
                size={28}
                label={initial}
                style={{ backgroundColor: theme.colors.primaryContainer }}
                labelStyle={{ color: theme.colors.onPrimaryContainer, fontSize: 12 }}
            />
            <View style={styles.updateContent}>
                <View style={styles.updateMeta}>
                    {organiserName ? (
                        <Text variant="labelLarge">{organiserName}</Text>
                    ) : null}
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {timestamp}
                    </Text>
                </View>
                <Text variant="bodyMedium">{update.message}</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    content: {
        // List.Accordion clones children with childV3 { paddingLeft: 40 } to indent them
        // under the title. Override paddingLeft to 16 so the update avatars line up in the
        // same column as the accordion's bell icon (which has marginLeft: 16).
        paddingLeft: spacing.lg,
        paddingRight: spacing.md,
        paddingBottom: spacing.md,
        gap: spacing.sm,
    },
    empty: {
        fontStyle: "italic",
    },
    updateItem: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: spacing.sm,
        paddingVertical: spacing.sm,
    },
    updateContent: {
        flex: 1,
        gap: spacing.xs,
    },
    updateMeta: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: spacing.sm,
    },
});
