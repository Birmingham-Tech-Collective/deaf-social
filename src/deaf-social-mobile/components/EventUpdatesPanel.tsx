import { useState } from "react";
import { View, StyleSheet } from "react-native";
import { Button, Divider, List, Text, TextInput, useTheme } from "react-native-paper";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getEventUpdates, postEventUpdate, EventUpdateDto } from "@/api/events";
import { spacing } from "@/styles/spacing";

type Props = {
    eventId: string;
    isOrganiser: boolean;
};

export function EventUpdatesPanel({ eventId, isOrganiser }: Props) {
    const theme = useTheme();
    const queryClient = useQueryClient();
    const [expanded, setExpanded] = useState(false);
    const [message, setMessage] = useState("");

    const { data, isLoading, error } = useQuery({
        queryKey: ["event", eventId, "updates"],
        enabled: expanded,
        queryFn: () => getEventUpdates(eventId),
    });

    const mutation = useMutation({
        mutationFn: (msg: string) => postEventUpdate(eventId, msg),
        onSuccess: () => {
            setMessage("");
            queryClient.invalidateQueries({ queryKey: ["event", eventId, "updates"] });
        },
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
                {isOrganiser && (
                    <View style={styles.compose}>
                        <TextInput
                            label="Post an update to attendees"
                            mode="outlined"
                            multiline
                            numberOfLines={3}
                            value={message}
                            onChangeText={setMessage}
                            maxLength={4000}
                        />
                        <Button
                            mode="contained"
                            onPress={() => mutation.mutate(message)}
                            loading={mutation.isPending}
                            disabled={mutation.isPending || !message.trim()}
                            style={styles.sendButton}
                        >
                            Send update
                        </Button>
                        {mutation.isError && (
                            <Text style={{ color: theme.colors.error }}>
                                {(mutation.error as Error)?.message ?? "Failed to post update"}
                            </Text>
                        )}
                    </View>
                )}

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
    compose: {
        gap: spacing.sm,
        marginBottom: spacing.md,
    },
    sendButton: {
        alignSelf: "flex-end",
    },
    empty: {
        fontStyle: "italic",
    },
    updateItem: {
        paddingVertical: spacing.sm,
        gap: spacing.xs,
    },
});
