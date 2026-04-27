import { useLocalSearchParams, router } from "expo-router";
import { useState } from "react";
import { Image, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Appbar, Button, Card, Modal, Portal, Snackbar, Text, TextInput, useTheme } from "react-native-paper";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { bookEvent, cancelEventBooking, cloneEvent, getEvent, getEventAttendees, EventDetailResponse, Attendee } from "@/api/events";
import { getValidAccessToken } from "@/auth/auth";
import { useFeatureFlag } from "@/contexts/FeatureFlagsContext";
import { RestrictedAccessView } from "@/components/RestrictedAccessView";
import { FeatureFlags } from "@/constants/featureFlags";
import { shareEvent } from "@/utils/eventSharing";

export default function EventDetails() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const theme = useTheme();
    const queryClient = useQueryClient();
    const isApplicationAccessEnabled = useFeatureFlag(FeatureFlags.ApplicationAccess);
    const isWeb = Platform.OS === "web";
    const isAndroid = Platform.OS === "android";
    const DateTimePicker = isWeb || isAndroid
        ? null
        : require("@react-native-community/datetimepicker").default;
    const DateTimePickerAndroid = isAndroid
        ? require("@react-native-community/datetimepicker").DateTimePickerAndroid
        : null;
    const [actionError, setActionError] = useState<string | null>(null);
    const [cloneOpen, setCloneOpen] = useState(false);
    const [cloneTitle, setCloneTitle] = useState("");
    const [cloneStartAt, setCloneStartAt] = useState<Date | null>(null);
    const [cloneStartAtText, setCloneStartAtText] = useState("");
    const [showCloneDatePicker, setShowCloneDatePicker] = useState(false);
    const [cloneSubmitting, setCloneSubmitting] = useState(false);
    const [shareSnackbarVisible, setShareSnackbarVisible] = useState(false);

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

    const getDefaultCloneStartAtText = () => {
        if (!event?.startAtUtc) return "";
        const next = new Date(event.startAtUtc);
        next.setDate(next.getDate() + 7);
        return next.toISOString().slice(0, 16);
    };

    const getDefaultCloneStartAt = () => {
        if (!event?.startAtUtc) return null;
        const next = new Date(event.startAtUtc);
        next.setDate(next.getDate() + 7);
        return next;
    };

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

    const openCloneModal = () => {
        setActionError(null);
        setCloneTitle(event?.title ? `${event.title} Copy` : "");
        const defaultCloneStartAt = getDefaultCloneStartAt();
        setCloneStartAt(defaultCloneStartAt);
        setCloneStartAtText(getDefaultCloneStartAtText());
        setCloneOpen(true);
    };

    const openAndroidCloneDateTimePicker = async () => {
        if (!DateTimePickerAndroid) return;
        const current = cloneStartAt ?? getDefaultCloneStartAt() ?? new Date();
        let selectedDate = current;
        await new Promise<void>((resolve) => {
            DateTimePickerAndroid.open({
                value: current,
                mode: "date",
                onChange: (_, date) => {
                    if (date) {
                        const next = new Date(date);
                        next.setHours(current.getHours(), current.getMinutes(), 0, 0);
                        selectedDate = next;
                        setCloneStartAt(next);
                        setCloneStartAtText(next.toISOString().slice(0, 16));
                    }
                    resolve();
                },
            });
        });
        await new Promise<void>((resolve) => {
            DateTimePickerAndroid.open({
                value: selectedDate,
                mode: "time",
                onChange: (_, time) => {
                    if (time) {
                        const next = new Date(selectedDate);
                        next.setHours(time.getHours(), time.getMinutes(), 0, 0);
                        selectedDate = next;
                        setCloneStartAt(next);
                        setCloneStartAtText(next.toISOString().slice(0, 16));
                    }
                    resolve();
                },
            });
        });
    };

    const onClone = async () => {
        if (!event) return;

        setActionError(null);
        const token = await getValidAccessToken();
        if (!token) {
            router.replace("/");
            return;
        }

        const parsedStart = cloneStartAt ?? new Date(cloneStartAtText);
        if ((!cloneStartAt && !cloneStartAtText.trim()) || Number.isNaN(parsedStart.getTime())) {
            setActionError("Clone start date is invalid. Use ISO format like 2026-03-07T18:30.");
            return;
        }

        try {
            setCloneSubmitting(true);
            const clonedEventId = await cloneEvent(event.id, {
                startAtUtc: parsedStart.toISOString(),
                title: cloneTitle.trim() || null,
            });
            setCloneOpen(false);
            await queryClient.invalidateQueries({ queryKey: ["events"] });
            await queryClient.invalidateQueries({ queryKey: ["event", id] });
            router.push(`/events/${clonedEventId}`);
        } catch (e: any) {
            setActionError(e?.message ?? "Failed to clone event");
        } finally {
            setCloneSubmitting(false);
        }
    };

    const onShare = async () => {
        if (!event || !id) return;
        try {
            await shareEvent(event, String(id));
            // Show snackbar confirmation on web
            if (isWeb) {
                setShareSnackbarVisible(true);
            }
        } catch (e: any) {
            console.error("Failed to share event:", e);
            // Silently fail - user cancelled or share not available
        }
    };

    if (!isApplicationAccessEnabled) {
        return <RestrictedAccessView showBackButton={true} onBackPress={() => router.back()} />;
    }

    return (
        <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <Appbar.Header>
                <Appbar.BackAction onPress={() => router.back()} />
                <Appbar.Content title={event?.title ?? "Event"} />
                {event && <Appbar.Action icon="share-variant" onPress={onShare} />}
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
                            {event.coverImageUrl ? (
                                <Image
                                    source={{ uri: event.coverImageUrl }}
                                    style={styles.cover}
                                    resizeMode="cover"
                                />
                            ) : (
                                <View style={[styles.cover, { backgroundColor: theme.colors.tertiary }]} />
                            )}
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
                            <>
                                <Button mode="contained-tonal" onPress={openCloneModal}>
                                    Clone event
                                </Button>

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
                            </>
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

            <Portal>
                <Modal
                    visible={cloneOpen}
                    onDismiss={() => setCloneOpen(false)}
                    contentContainerStyle={[styles.cloneModal, { backgroundColor: theme.colors.surface }]}
                >
                    <Text variant="titleLarge">Clone event</Text>
                    <TextInput
                        label="Title"
                        mode="outlined"
                        value={cloneTitle}
                        onChangeText={setCloneTitle}
                    />
                    <TextInput
                        label={isWeb ? "Start date/time (local ISO)" : "Start date/time"}
                        mode="outlined"
                        value={
                            isWeb
                                ? cloneStartAtText
                                : cloneStartAt
                                    ? cloneStartAt.toLocaleString()
                                    : ""
                        }
                        onChangeText={(value) => {
                            setCloneStartAtText(value);
                            if (isWeb) {
                                const next = new Date(value);
                                setCloneStartAt(Number.isNaN(next.getTime()) ? null : next);
                            }
                        }}
                        placeholder="2026-03-07T18:30"
                        editable={isWeb}
                    />
                    {!isWeb && (
                        <>
                            <Button
                                mode="outlined"
                                onPress={() =>
                                    isAndroid ? openAndroidCloneDateTimePicker() : setShowCloneDatePicker(true)
                                }
                            >
                                Pick date and time
                            </Button>
                            {showCloneDatePicker && DateTimePicker && (
                                <DateTimePicker
                                    value={cloneStartAt ?? getDefaultCloneStartAt() ?? new Date()}
                                    mode="datetime"
                                    display={Platform.OS === "ios" ? "spinner" : "default"}
                                    onChange={(_, date) => {
                                        setShowCloneDatePicker(false);
                                        if (date) {
                                            setCloneStartAt(date);
                                            setCloneStartAtText(date.toISOString().slice(0, 16));
                                        }
                                    }}
                                />
                            )}
                        </>
                    )}
                    <Text variant="bodySmall">
                        The clone will keep the same details and create a new event row.
                    </Text>
                    <View style={styles.cloneActions}>
                        <Button mode="text" onPress={() => setCloneOpen(false)} disabled={cloneSubmitting}>
                            Cancel
                        </Button>
                        <Button mode="contained" onPress={onClone} loading={cloneSubmitting} disabled={cloneSubmitting}>
                            Clone
                        </Button>
                    </View>
                </Modal>
            </Portal>

            <Snackbar
                visible={shareSnackbarVisible}
                onDismiss={() => setShareSnackbarVisible(false)}
                duration={2000}
            >
                Link copied to clipboard
            </Snackbar>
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
    cloneModal: {
        margin: 16,
        padding: 16,
        borderRadius: 16,
        gap: 12,
    },
    cloneActions: {
        flexDirection: "row",
        justifyContent: "flex-end",
        gap: 12,
    },
});
