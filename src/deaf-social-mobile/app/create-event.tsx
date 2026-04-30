import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Appbar, Button, Chip, HelperText, List, Modal, Portal, SegmentedButtons, Text, TextInput, useTheme } from "react-native-paper";
import * as Crypto from "expo-crypto";
import * as ImagePicker from "expo-image-picker";
import { createEvent } from "@/api/events";
import { EVENT_TAGS } from "@/constants/eventTags";
import { fetchPlaceDetails, PlaceDetails, PlacePrediction, searchPlaces } from "@/api/places";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useFeatureFlag } from "@/contexts/FeatureFlagsContext";
import { RestrictedAccessView } from "@/components/RestrictedAccessView";
import { FeatureFlags } from "@/constants/featureFlags";
import { toDurationString, getTimezone } from "@/utils/dateTime";
import { uploadImagesParallel, pickImages } from "@/utils/imageUpload";
import { validateEventForm } from "@/utils/validation";
import { commonStyles } from "@/styles/common";
import { spacing } from "@/styles/spacing";
import { useAuthMe } from "@/hooks/useAuthMe";
import { useInvalidateFeatureFlags } from "@/hooks/useFeatureFlagsQuery";

const MAX_IMAGES = 3;

type LocationType = 0 | 1;

const LOCATION_IN_PERSON: LocationType = 0;
const LOCATION_ONLINE: LocationType = 1;

export default function CreateEvent() {
    const theme = useTheme();
    const queryClient = useQueryClient();
    const { isAuthenticated, isMeLoaded } = useAuthMe();

    // Invalidate feature flags when auth state changes so they get refetched
    const invalidateFeatureFlags = useInvalidateFeatureFlags();
    useEffect(() => {
        if (isMeLoaded) {
            invalidateFeatureFlags();
        }
    }, [isMeLoaded, isAuthenticated, invalidateFeatureFlags]);

    const isApplicationAccessEnabled = useFeatureFlag(FeatureFlags.ApplicationAccess);
    const isCreateEventEnabled = useFeatureFlag(FeatureFlags.CreateEvent);
    const isWeb = Platform.OS === "web";
    const isAndroid = Platform.OS === "android";
    const DateTimePicker = isWeb || isAndroid
        ? null
        : require("@react-native-community/datetimepicker").default;
    const DateTimePickerAndroid = isAndroid
        ? require("@react-native-community/datetimepicker").DateTimePickerAndroid
        : null;
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [startAt, setStartAt] = useState<Date | null>(null);
    const [startAtText, setStartAtText] = useState("");
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [durationMinutes, setDurationMinutes] = useState("90");
    const [maxCapacity, setMaxCapacity] = useState("");
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [locationType, setLocationType] = useState<LocationType>(LOCATION_IN_PERSON);
    const [locationQuery, setLocationQuery] = useState("");
    const [onlineUrl, setOnlineUrl] = useState("");
    const [locationResults, setLocationResults] = useState<PlacePrediction[]>([]);
    const [selectedLocation, setSelectedLocation] = useState<PlaceDetails | null>(null);
    const [locationModalOpen, setLocationModalOpen] = useState(false);
    const [sessionToken, setSessionToken] = useState(() => Crypto.randomUUID());
    const [loadingPlaces, setLoadingPlaces] = useState(false);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [selectedImages, setSelectedImages] = useState<ImagePicker.ImagePickerAsset[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [imageUploadWarning, setImageUploadWarning] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const deferredLocationQuery = useDeferredValue(locationQuery);

    const locationName = useMemo(() => {
        if (selectedLocation?.name) return selectedLocation.name;
        return locationQuery.trim();
    }, [locationQuery, selectedLocation]);

    useEffect(() => {
        if (locationType !== LOCATION_IN_PERSON) {
            setLocationResults([]);
            setSelectedLocation(null);
            return;
        }

        if (!locationModalOpen) return;

        const trimmed = deferredLocationQuery.trim();
        if (trimmed.length < 4) {
            setLocationResults([]);
            return;
        }

        const handle = setTimeout(async () => {
            try {
                setLoadingPlaces(true);
                const results = await searchPlaces(trimmed, sessionToken);
                setLocationResults(results);
            } catch (e: any) {
                setError(e?.message ?? "Failed to search places");
            } finally {
                setLoadingPlaces(false);
            }
        }, 800);

        return () => clearTimeout(handle);
    }, [deferredLocationQuery, locationType, sessionToken, locationModalOpen]);

    const onSelectPlace = async (prediction: PlacePrediction) => {
        try {
            setLoadingDetails(true);
            const details = await fetchPlaceDetails(prediction.placeId, sessionToken);
            setSelectedLocation(details);
            setLocationQuery(details.name || prediction.description);
            setLocationResults([]);
            setSessionToken(Crypto.randomUUID());
            setLocationModalOpen(false);
        } catch (e: any) {
            setError(e?.message ?? "Failed to load place details");
        } finally {
            setLoadingDetails(false);
        }
    };


    const openAndroidDateTimePicker = async () => {
        if (!DateTimePickerAndroid) return;
        const current = startAt ?? new Date();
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
                        setStartAt(next);
                        setStartAtText(next.toISOString().slice(0, 16));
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
                        setStartAt(next);
                        setStartAtText(next.toISOString().slice(0, 16));
                    }
                    resolve();
                },
            });
        });
    };

    const onPickImages = async () => {
        const assets = await pickImages(selectedImages.length, MAX_IMAGES);
        if (assets.length > 0) {
            setSelectedImages((prev) => [...prev, ...assets].slice(0, MAX_IMAGES));
        }
    };

    const removeImage = (index: number) => {
        setSelectedImages((prev) => prev.filter((_, i) => i !== index));
    };

    const onSubmit = async () => {
        setError(null);
        setImageUploadWarning(null);
        const resolvedStartAt = startAt ?? (startAtText ? new Date(startAtText) : null);
        const validationError = validateEventForm({
            title,
            startAt: resolvedStartAt,
            durationMinutes,
            locationType,
            locationName,
            onlineUrl,
        });
        if (validationError) {
            setError(validationError);
            return;
        }

        if (!isAuthenticated) {
            setError("Session expired. Please sign in again.");
            return;
        }

        const request = {
            title: title.trim(),
            description: description.trim() || null,
            startAtUtc: resolvedStartAt.toISOString(),
            duration: toDurationString(Number(durationMinutes)),
            maxCapacity: maxCapacity.trim() ? Number(maxCapacity) : null,
            tags: selectedTags.length > 0 ? selectedTags : null,
            accessibilityInformation: "",
            location:
                locationType === LOCATION_ONLINE
                    ? {
                          locationType: LOCATION_ONLINE,
                          locationName: "Online",
                          locationDescription: null,
                          placeId: null,
                          onlineUrl: onlineUrl.trim(),
                          postcode: null,
                          latitude: null,
                          longitude: null,
                      }
                    : {
                          locationType: LOCATION_IN_PERSON,
                          locationName,
                          locationDescription: selectedLocation?.formattedAddress ?? null,
                          placeId: selectedLocation?.placeId ?? null,
                          onlineUrl: null,
                          postcode: selectedLocation?.postcode ?? null,
                          latitude: selectedLocation?.latitude ?? null,
                          longitude: selectedLocation?.longitude ?? null,
                      },
            timezone: getTimezone(),
        };

        try {
            setSubmitting(true);
            const eventId = await createEvent(request);

            if (selectedImages.length > 0) {
                const { failed } = await uploadImagesParallel(eventId, selectedImages);
                if (failed > 0) {
                    setImageUploadWarning(
                        `${failed} image${failed > 1 ? "s" : ""} failed to upload. The event was created successfully.`
                    );
                }
            }

            await queryClient.invalidateQueries({ queryKey: ["events"] });
            router.replace("/home");
        } catch (e: any) {
            setError(e?.message ?? "Failed to create event.");
        } finally {
            setSubmitting(false);
        }
    };

    if (!isApplicationAccessEnabled) {
        return <RestrictedAccessView showBackButton={true} onBackPress={() => router.back()} />;
    }

    if (!isAuthenticated) {
        return (
            <RestrictedAccessView
                title="Sign in required"
                message="You need to be signed in to create events."
                showBackButton={true}
                onBackPress={() => router.back()}
            />
        );
    }

    if (!isCreateEventEnabled) {
        return (
            <RestrictedAccessView
                title="Event creation unavailable"
                message="Event creation is not available at this time."
                showBackButton={true}
                onBackPress={() => router.back()}
            />
        );
    }

    return (
    <KeyboardAvoidingView
            style={[commonStyles.safe, { backgroundColor: theme.colors.background }]}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
        >
            <Appbar.Header>
                <Appbar.BackAction onPress={() => router.back()} />
                <Appbar.Content title="Create Event" />
            </Appbar.Header>

            <ScrollView
                contentContainerStyle={commonStyles.container}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                automaticallyAdjustKeyboardInsets
            >
                <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                    Share the details so others can join.
                </Text>

                {error && (
                    <Text style={[commonStyles.errorText, { color: theme.colors.error }]}>{error}</Text>
                )}

                <TextInput
                    label="Title"
                    mode="outlined"
                    value={title}
                    onChangeText={setTitle}
                />

                <TextInput
                    label="Description"
                    mode="outlined"
                    value={description}
                    onChangeText={setDescription}
                    multiline
                />

                {isWeb ? (
                    <View style={styles.webDateWrapper}>
                        <Text variant="labelSmall" style={[styles.webDateLabel, { color: theme.colors.onSurfaceVariant }]}>
                            Start date/time
                        </Text>
                        {/* @ts-ignore — raw HTML input is valid on React Native Web */}
                        <input
                            type="datetime-local"
                            value={startAtText}
                            onChange={(e: any) => {
                                const val = e.target.value;
                                setStartAtText(val);
                                const d = new Date(val);
                                if (!Number.isNaN(d.getTime())) setStartAt(d);
                            }}
                            style={{
                                width: "100%",
                                padding: 14,
                                fontSize: 16,
                                borderRadius: 4,
                                border: `1px solid ${theme.colors.outline}`,
                                backgroundColor: theme.colors.surface,
                                color: theme.colors.onSurface,
                                boxSizing: "border-box",
                            } as any}
                        />
                    </View>
                ) : (
                    <>
                        <View style={styles.dateTimeRow}>
                            <View style={styles.dateTimeInfo}>
                                <Text variant="labelLarge">Start date/time</Text>
                                <Text variant="bodyMedium">
                                    {startAt ? startAt.toLocaleString() : "Select date and time"}
                                </Text>
                            </View>
                            <Button
                                mode="outlined"
                                onPress={() =>
                                    isAndroid ? openAndroidDateTimePicker() : setShowDatePicker(true)
                                }
                            >
                                Pick
                            </Button>
                        </View>
                        <HelperText type="info" visible>
                            Time will be saved in UTC with your local timezone.
                        </HelperText>
                        {showDatePicker && DateTimePicker && (
                            <DateTimePicker
                                value={startAt ?? new Date()}
                                mode="datetime"
                                display={Platform.OS === "ios" ? "spinner" : "default"}
                                onChange={(_, date) => {
                                    setShowDatePicker(false);
                                    if (date) {
                                        setStartAt(date);
                                        setStartAtText(date.toISOString().slice(0, 16));
                                    }
                                }}
                            />
                        )}
                    </>
                )}

                <TextInput
                    label="Duration (minutes)"
                    mode="outlined"
                    keyboardType="numeric"
                    value={durationMinutes}
                    onChangeText={setDurationMinutes}
                />

                <TextInput
                    label="Max capacity (optional)"
                    mode="outlined"
                    keyboardType="numeric"
                    value={maxCapacity}
                    onChangeText={setMaxCapacity}
                />

                <View style={commonStyles.section}>
                    <Text variant="labelLarge">Tags</Text>
                    <View style={styles.tagsRow}>
                        {EVENT_TAGS.map((tag) => {
                            const selected = selectedTags.includes(tag.label);
                            return (
                                <Chip
                                    key={tag.label}
                                    selected={selected}
                                    onPress={() =>
                                        setSelectedTags((prev) =>
                                            selected
                                                ? prev.filter((t) => t !== tag.label)
                                                : [...prev, tag.label]
                                        )
                                    }
                                    style={styles.tagChip}
                                >
                                    {`${tag.emoji} ${tag.label}`}
                                </Chip>
                            );
                        })}
                    </View>
                </View>

                <SegmentedButtons
                    value={String(locationType)}
                    onValueChange={(value) => {
                        const next = Number(value) as LocationType;
                        setLocationType(next);
                        setError(null);
                    }}
                    buttons={[
                        { value: String(LOCATION_IN_PERSON), label: "In-person" },
                        { value: String(LOCATION_ONLINE), label: "Online" },
                    ]}
                />

                {locationType === LOCATION_IN_PERSON ? (
                    <View style={commonStyles.section}>
                        {selectedLocation && (
                            <List.Item
                                title={selectedLocation.name}
                                description={selectedLocation.formattedAddress}
                                left={(props) => <List.Icon {...props} icon="map-marker" />}
                            />
                        )}
                        <Button mode="outlined" onPress={() => setLocationModalOpen(true)}>
                            {selectedLocation ? "Change location" : "Search location"}
                        </Button>
                    </View>
                ) : (
                    <TextInput
                        label="Online meeting URL"
                        mode="outlined"
                        value={onlineUrl}
                        onChangeText={setOnlineUrl}
                    />
                )}

                <View style={commonStyles.section}>
                    <Text variant="labelLarge">Images (optional, up to {MAX_IMAGES})</Text>
                    {selectedImages.length > 0 && (
                        <View style={commonStyles.imageRow}>
                            {selectedImages.map((asset, index) => (
                                <View key={asset.uri} style={commonStyles.imageThumbWrapper}>
                                    <Image source={{ uri: asset.uri }} style={commonStyles.imageThumb} />
                                    <Button
                                        mode="text"
                                        compact
                                        onPress={() => removeImage(index)}
                                    >
                                        Remove
                                    </Button>
                                </View>
                            ))}
                        </View>
                    )}
                    {selectedImages.length < MAX_IMAGES && (
                        <Button mode="outlined" onPress={onPickImages} icon="image-plus">
                            {selectedImages.length === 0 ? "Add images" : "Add more"}
                        </Button>
                    )}
                    {imageUploadWarning && (
                        <Text style={[commonStyles.errorText, { color: theme.colors.error }]}>
                            {imageUploadWarning}
                        </Text>
                    )}
                </View>

                <Button
                    mode="contained"
                    onPress={onSubmit}
                    loading={submitting}
                    disabled={submitting}
                >
                    Create event
                </Button>
            </ScrollView>

            <Portal>
                <Modal
                    visible={locationModalOpen}
                    onDismiss={() => setLocationModalOpen(false)}
                    contentContainerStyle={[
                        commonStyles.modal,
                        { backgroundColor: theme.colors.surface },
                    ]}
                >
                    <Text variant="titleLarge">Search location</Text>
                    <TextInput
                        label="Search"
                        mode="outlined"
                        autoFocus
                        value={locationQuery}
                        onChangeText={(value) => {
                            setLocationQuery(value);
                            setSelectedLocation(null);
                        }}
                    />
                    {loadingPlaces && <Text variant="bodySmall">Searching locations...</Text>}
                    {loadingDetails && <Text variant="bodySmall">Loading location details...</Text>}
                    <ScrollView keyboardShouldPersistTaps="handled" style={commonStyles.modalResults}>
                        {locationResults.map((result) => (
                            <List.Item
                                key={result.placeId}
                                title={result.mainText ?? result.description}
                                description={result.secondaryText ?? result.description}
                                onPress={() => onSelectPlace(result)}
                                left={(props) => <List.Icon {...props} icon="map-marker" />}
                            />
                        ))}
                    </ScrollView>
                    <Button mode="text" onPress={() => setLocationModalOpen(false)}>
                        Close
                    </Button>
                </Modal>
            </Portal>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    dateTimeRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.md,
    },
    dateTimeInfo: {
        flex: 1,
        gap: spacing.xs,
    },
    webDateWrapper: {
        gap: spacing.sm,
    },
    webDateLabel: {
        paddingHorizontal: spacing.xs,
    },
    tagsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: spacing.xs,
    },
    tagChip: {
        alignSelf: "flex-start",
    },
});
