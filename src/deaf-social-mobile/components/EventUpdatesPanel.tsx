import { useState } from "react";
import { View, StyleSheet } from "react-native";
import { Divider, List, Text, useTheme } from "react-native-paper";
import { useQuery } from "@tanstack/react-query";
import { getEventUpdates, EventUpdateDto } from "@/api/events";
import { spacing } from "@/styles/spacing";

type Props = {
    eventId: string;
};

export function EventUpdatesPanel({ eventId }: Props) {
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
                        <UpdateItem update={update} />
                        {index < updates.length - 1 && <Divider />}
                    </View>
                ))}
            </View>
        </List.Accordion>
    );
}

function UpdateItem({ update }: { update: EventUpdateDto }) {
    const theme = useTheme();
    const timestamp = new Date(update.createdAtUtc).toLocaleString();

    return (
        <View style={styles.updateItem}>
            <Text variant="bodyMedium">{update.message}</Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                {timestamp}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    content: {
        paddingHorizontal: spacing.md,
        paddingBottom: spacing.md,
        gap: spacing.sm,
    },
    empty: {
        fontStyle: "italic",
    },
    updateItem: {
        paddingVertical: spacing.sm,
        gap: spacing.xs,
    },
});
