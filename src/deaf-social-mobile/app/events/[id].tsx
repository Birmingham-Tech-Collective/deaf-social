import { useLocalSearchParams, router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Linking, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Appbar, Button, Menu, Modal, Portal, Snackbar, Text, TextInput, useTheme } from "react-native-paper";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { bookEvent, cancelEventBooking, cloneEvent, getEvent, getEventAttendees, postEventUpdate, EventDetailResponse, Attendee } from "@/api/events";
import { useFeatureFlag } from "@/contexts/FeatureFlagsContext";
import { RestrictedAccessView } from "@/components/RestrictedAccessView";
import { EventCard } from "@/components/EventCard";
import { ImageGallery } from "@/components/ImageGallery";
import { EventUpdatesPanel } from "@/components/EventUpdatesPanel";
import { FeatureFlags } from "@/constants/featureFlags";
import { commonStyles } from "@/styles/common";
import { spacing } from "@/styles/spacing";
import { grid } from "@/styles/grid";
import { useAuthMe } from "@/hooks/useAuthMe";
import { useInvalidateFeatureFlags } from "@/hooks/useFeatureFlagsQuery";
import { shareEvent } from "@/utils/eventSharing";
import { openInMaps, copyLocationToClipboard } from "@/utils/locationActions";

export default function EventDetails() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const theme = useTheme();
    const queryClient = useQueryClient();
    const { isAuthenticated, isMeLoaded } = useAuthMe();

    // Invalidate feature flags and event queries when auth state changes
    const invalidateFeatureFlags = useInvalidateFeatureFlags();
    useEffect(() => {
        if (isMeLoaded) {
            invalidateFeatureFlags();
            // Invalidate event queries so they refetch with updated auth state
            queryClient.invalidateQueries({ queryKey: ["event"] });
        }
    }, [isMeLoaded, isAuthenticated, invalidateFeatureFlags, queryClient]);

    const isApplicationAccessEnabled = useFeatureFlag(FeatureFlags.ApplicationAccess);
    const isWeb = Platform.OS === "web";
    const isAndroid = Platform.OS === "android";
    const DateTimePicker = isWeb || isAndroid
        ? null
        : require("@react-native-community/datetimepicker").default;
    const DateTimePickerAndroid = isAndroid
        ? require("@react-native-community/datetimepicker").DateTimePickerAndroid
        : null;
    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [cloneOpen, setCloneOpen] = useState(false);
    const [cloneTitle, setCloneTitle] = useState("");
    const [cloneStartAt, setCloneStartAt] = useState<Date | null>(null);
    const [cloneStartAtText, setCloneStartAtText] = useState("");
    const [showCloneDatePicker, setShowCloneDatePicker] = useState(false);
    const [cloneSubmitting, setCloneSubmitting] = useState(false);
    const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);
    const [organiserMenuOpen, setOrganiserMenuOpen] = useState(false);
    const [updateModalOpen, setUpdateModalOpen] = useState(false);
    const [updateMessage, setUpdateMessage] = useState("");

    const postUpdateMutation = useMutation({
        mutationFn: (message: string) => postEventUpdate(String(id), message),
        onSuccess: () => {
            setUpdateMessage("");
            setUpdateModalOpen(false);
            queryClient.invalidateQueries({ queryKey: ["event", id, "updates"] });
            setSnackbarMessage("Update sent to attendees");
        },
    });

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
    const sortedImages = event ? [...event.images].sort((a, b) => a.sortOrder - b.sortOrder) : [];
    const nonCoverImages = sortedImages.filter((img) => !img.isCover);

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

    const onRsvp = useCallback(async () => {
        if (!event) return;
        setActionError(null);
        if (!isAuthenticated) {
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
    }, [event, isAuthenticated, data?.isGoing, queryClient, id]);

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

    const onClone = useCallback(async () => {
        if (!event) return;

        setActionError(null);
        if (!isAuthenticated) {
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
    }, [event, isAuthenticated, cloneStartAt, cloneStartAtText, cloneTitle, queryClient, id]);

    const onShare = async () => {
        if (!event || !id) return;
        try {
            await shareEvent(event, String(id));
            if (isWeb) {
                setSnackbarMessage("Link copied to clipboard");
            }
        } catch (e: any) {
            console.error("Failed to share event:", e);
        }
    };

    const onOpenInMaps = async () => {
        if (!event?.location) return;
        try {
            await openInMaps(event.location);
        } catch {
            setActionError("Could not open maps");
        }
    };

    const onCopyAddress = async () => {
        if (!event?.location) return;
        try {
            await copyLocationToClipboard(event.location);
            setSnackbarMessage("Address copied to clipboard");
        } catch {
            setActionError("Could not copy address");
        }
    };

    // Only check ApplicationAccess for authenticated users
    if (isAuthenticated && !isApplicationAccessEnabled) {
        return <RestrictedAccessView showBackButton={true} onBackPress={() => router.back()} />;
    }

    const handleBack = () => {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace("/home");
        }
    };

    return (
        <View style={[commonStyles.safe, { backgroundColor: theme.colors.background }]}>
            <Appbar.Header>
                <Appbar.BackAction onPress={handleBack} />
                <Appbar.Content title={event?.title ?? "Event"} />
                {event && data?.isOrganiser && (
                    <Menu
                        visible={organiserMenuOpen}
                        onDismiss={() => setOrganiserMenuOpen(false)}
                        anchorPosition="bottom"
                        anchor={
                            <Appbar.Action icon="dots-vertical" onPress={() => setOrganiserMenuOpen(true)} />
                        }
                    >
                        <Menu.Item
                            leadingIcon="bell-ring-outline"
                            onPress={() => { setOrganiserMenuOpen(false); setUpdateModalOpen(true); }}
                            title="Post update"
                        />
                        <Menu.Item
                            leadingIcon="content-copy"
                            onPress={() => { setOrganiserMenuOpen(false); openCloneModal(); }}
                            title="Clone event"
                        />
                    </Menu>
                )}
                {event && <Appbar.Action icon="share-variant" onPress={onShare} />}
            </Appbar.Header>

            <ScrollView contentContainerStyle={styles.scrollContent}>
                <View style={styles.detailContainer}>
                {isLoading && <Text variant="titleMedium">Loading event...</Text>}
                {error && (
                    <Text style={{ color: theme.colors.error }}>
                        {error.message ?? "Failed to load event"}
                    </Text>
                )}

                {event && (
                    <>
                        <EventCard
                            variant="full"
                            title={event.title}
                            coverImageUrl={event.coverImageUrl}
                            date={new Date(event.startAtUtc).toLocaleString()}
                            location={event.location?.locationName}
                            description={event.description}
                            accessibilityInfo={event.accessibilityInformation}
                            guestCount={event.guestCount}
                            tags={event.tags}
                            onCoverPress={sortedImages.length > 0 ? () => setLightboxIndex(0) : undefined}
                        />

                        {nonCoverImages.length > 0 && (
                            <ImageGallery
                                images={sortedImages}
                                thumbnailImages={nonCoverImages}
                                lightboxIndex={lightboxIndex}
                                onOpen={setLightboxIndex}
                                onClose={() => setLightboxIndex(null)}
                            />
                        )}

                        {event.videoUrl && (
                            <Button
                                mode="outlined"
                                icon="play-circle-outline"
                                onPress={() => Linking.openURL(event.videoUrl!)}
                            >
                                Information video
                            </Button>
                        )}

                        {event.location?.locationType === 0 && (
                            <View style={styles.locationActions}>
                                <Button icon="map" mode="outlined" onPress={onOpenInMaps} style={styles.locationButton}>
                                    Open in Maps
                                </Button>
                                <Button icon="content-copy" mode="outlined" onPress={onCopyAddress} style={styles.locationButton}>
                                    Copy Address
                                </Button>
                            </View>
                        )}

                        {data?.isOrganiser && (
                            <>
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

                        <EventUpdatesPanel eventId={String(id)} />
                    </>
                )}

                {!isLoading && !event && !error && (
                    <Button mode="outlined" onPress={() => refetch()}>
                        Try again
                    </Button>
                )}
                </View>
            </ScrollView>

            <Portal>
                <Modal
                    visible={updateModalOpen}
                    onDismiss={() => setUpdateModalOpen(false)}
                    contentContainerStyle={[commonStyles.modal, { backgroundColor: theme.colors.surface }]}
                >
                    <Text variant="titleLarge">Post update to attendees</Text>
                    <TextInput
                        label="Message"
                        mode="outlined"
                        multiline
                        numberOfLines={4}
                        value={updateMessage}
                        onChangeText={setUpdateMessage}
                        maxLength={4000}
                        placeholder="e.g. Venue has changed to the main hall"
                    />
                    {postUpdateMutation.isError && (
                        <Text style={{ color: theme.colors.error }}>
                            {(postUpdateMutation.error as Error)?.message ?? "Failed to send update"}
                        </Text>
                    )}
                    <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: spacing.md }}>
                        <Button mode="text" onPress={() => setUpdateModalOpen(false)} disabled={postUpdateMutation.isPending}>
                            Cancel
                        </Button>
                        <Button
                            mode="contained"
                            onPress={() => postUpdateMutation.mutate(updateMessage)}
                            loading={postUpdateMutation.isPending}
                            disabled={postUpdateMutation.isPending || !updateMessage.trim()}
                        >
                            Send
                        </Button>
                    </View>
                </Modal>

                <Modal
                    visible={cloneOpen}
                    onDismiss={() => setCloneOpen(false)}
                    contentContainerStyle={[commonStyles.modal, { backgroundColor: theme.colors.surface }]}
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
                    <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: spacing.md }}>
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
                visible={snackbarMessage !== null}
                onDismiss={() => setSnackbarMessage(null)}
                duration={2000}
            >
                {snackbarMessage}
            </Snackbar>
        </View>
    );
}

const styles = StyleSheet.create({
    scrollContent: {
        flexGrow: 1,
        alignItems: "center",
        paddingBottom: spacing.xxxl,
    },
    detailContainer: {
        ...commonStyles.container,
        width: "100%",
        maxWidth: grid.detailMaxWidth,
    },
    locationActions: {
        flexDirection: "row",
        gap: spacing.sm,
    },
    locationButton: {
        flex: 1,
    },
});
