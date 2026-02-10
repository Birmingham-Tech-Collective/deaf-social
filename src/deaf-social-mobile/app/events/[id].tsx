import { useLocalSearchParams, router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Appbar, Button, Card, Text, useTheme } from "react-native-paper";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { bookEvent, cancelEventBooking, getEvent, getEventAttendees, EventDetailResponse, Attendee } from "@/api/events";
import { getValidAccessToken } from "@/auth/auth";

export default function EventDetails() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const theme = useTheme();
    const queryClient = useQueryClient();
    const [actionError, setActionError] = useState<string | null>(null);

    const {
        data,
        isLoading,
        error,
        refetch,
    } = useQuery<EventDetailResponse, Error>({
        queryKey: ["event", id],
        enabled: Boolean(id),
        queryFn: async () => getEvent(String(id)),
    });

    const event = data?.event;

    const {
        data: attendees = [],
        isLoading: isLoadingAttendees,
        error: attendeesError,
    } = useQuery<Attendee[], Error>({
        queryKey: ["event", id, "attendees"],
        enabled: Boolean(id) && Boolean(data?.isOrganiser),
        queryFn: async () => getEventAttendees(String(id)),
    });

    const onRsvp = async () => {
        if (!event) return;
        setActionError(null);
        const token = await getValidAccessToken();
        if (!token) {
            router.replace("/");
            return;
        }

        try {
            if (data?.isGoing) {
                await cancelEventBooking(event.id);
            } else {
                await bookEvent(event.id);
            }
            await queryClient.invalidateQueries({ queryKey: ["event", id] });
            await queryClient.invalidateQueries({ queryKey: ["events"] });
        } catch (e: any) {
            setActionError(e?.message ?? "Failed to update RSVP");
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <Appbar.Header>
                <Appbar.BackAction onPress={() => router.back()} />
                <Appbar.Content title={event?.title ?? "Event"} />
            </Appbar.Header>

            <ScrollView contentContainerStyle={styles.content}>
                {isLoading && <Text variant="titleMedium">Loading event...</Text>}
                {error && (
                    <Text style={{ color: theme.colors.error }}>
                        {error.message ?? "Failed to load event"}
                    </Text>
                )}

                {event && (
                    <>
                        <Card mode="elevated">
                            <View style={[styles.cover, { backgroundColor: theme.colors.tertiary }]} />
                            <Card.Content style={styles.cardContent}>
                                <Text variant="bodyMedium">
                                    {new Date(event.startAtUtc).toLocaleString()}
                                </Text>
                                <Text variant="bodyMedium">{event.location?.locationName}</Text>
                                {event.description ? (
                                    <Text variant="bodyMedium">{event.description}</Text>
                                ) : null}
                            </Card.Content>
                        </Card>

                        <View style={styles.meta}>
                            <Text variant="titleSmall">Accessibility</Text>
                            <Text variant="bodyMedium">{event.accessibilityInformation}</Text>
                            <Text variant="titleSmall">Going</Text>
                            <Text variant="bodyMedium">{event.guestCount} people</Text>
                        </View>

                        {data?.isOrganiser && (
                            <View style={styles.meta}>
                                <Text variant="titleSmall">Attendees</Text>
                                {isLoadingAttendees && (
                                    <Text variant="bodyMedium">Loading attendees...</Text>
                                )}
                                {attendeesError && (
                                    <Text style={{ color: theme.colors.error }}>
                                        {attendeesError.message ?? "Failed to load attendees"}
                                    </Text>
                                )}
                                {!isLoadingAttendees && attendees.length === 0 && (
                                    <Text variant="bodyMedium">No attendees yet.</Text>
                                )}
                                {attendees.map((attendee) => (
                                    <Text key={attendee.id} variant="bodyMedium">
                                        {attendee.name}
                                    </Text>
                                ))}
                            </View>
                        )}

                        {!data?.isOrganiser && (
                            <>
                                <Button mode="contained" onPress={onRsvp}>
                                    {data?.isGoing ? "Cancel RSVP" : "I'm going"}
                                </Button>
                                {actionError && (
                                    <Text style={{ color: theme.colors.error }}>{actionError}</Text>
                                )}
                            </>
                        )}
                    </>
                )}

                {!isLoading && !event && !error && (
                    <Button mode="outlined" onPress={() => refetch()}>
                        Try again
                    </Button>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        padding: 16,
        gap: 16,
        paddingBottom: 32,
    },
    cover: {
        height: 180,
    },
    cardContent: {
        gap: 6,
        paddingTop: 12,
    },
    meta: {
        gap: 6,
    },
});
