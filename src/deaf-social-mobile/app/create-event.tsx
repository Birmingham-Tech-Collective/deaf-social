import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Appbar, Banner, Button, HelperText, List, Modal, Portal, SegmentedButtons, Text, TextInput, useTheme } from "react-native-paper";
import * as Crypto from "expo-crypto";
import * as ImagePicker from "expo-image-picker";
import { createEvent, finalizeEventImage, presignEventImage } from "@/api/events";
import { fetchPlaceDetails, PlaceDetails, PlacePrediction, searchPlaces } from "@/api/places";
import { getValidAccessToken } from "@/auth/auth";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useFeatureFlag } from "@/contexts/FeatureFlagsContext";
import { RestrictedAccessView } from "@/components/RestrictedAccessView";
import { FeatureFlags } from "@/constants/featureFlags";

const MAX_IMAGES = 3;

async function uploadImage(
    eventId: string,
    asset: ImagePicker.ImagePickerAsset
): Promise<void> {
    const fileName = asset.fileName ?? `image-${Date.now()}.jpg`;
    const contentType = asset.mimeType ?? "image/jpeg";
    const fileSizeBytes = asset.fileSize ?? 0;

    const { intentId, uploadUrl } = await presignEventImage(eventId, fileName, contentType, fileSizeBytes);

    const response = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body: await fetch(asset.uri).then((r) => r.blob()),
    });

    if (!response.ok) {
        throw new Error(`Upload failed with status ${response.status}`);
    }

    await finalizeEventImage(eventId, intentId);
}

async function uploadImagesParallel(
    eventId: string,
    assets: ImagePicker.ImagePickerAsset[]
): Promise<{ succeeded: number; failed: number }> {
    const CONCURRENCY = 2;
    let succeeded = 0;
    let failed = 0;
    const queue = [...assets];

    async function runWorker() {
        while (queue.length > 0) {
            const asset = queue.shift()!;
            try {
                await uploadImage(eventId, asset);
                succeeded++;
            } catch {
                failed++;
            }
        }
    }

    const workers = Array.from({ length: Math.min(CONCURRENCY, assets.length) }, runWorker);
    await Promise.all(workers);
    return { succeeded, failed };
}

type LocationType = 0 | 1;

const LOCATION_IN_PERSON: LocationType = 0;
const LOCATION_ONLINE: LocationType = 1;

function toDurationString(totalMinutes: number) {
    const safeMinutes = Number.isFinite(totalMinutes) ? Math.max(1, Math.round(totalMinutes)) : 60;
    const hours = Math.floor(safeMinutes / 60);
    const minutes = safeMinutes % 60;
    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:00`;
}

function getTimezone() {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";
    } catch {
        return "UTC";
    }
}

export default function CreateEvent() {
    const theme = useTheme();
    const queryClient = useQueryClient();
    const isApplicationAccessEnabled = useFeatureFlag(FeatureFlags.ApplicationAccess);
    const isCreateEventEnabled = useFeatureFlag(FeatureFlags.CreateEvent);
    const isWeb = Platform.OS === "web";
    const isAndroid = Platform.OS === "android";
    const [isGuest, setIsGuest] = useState(false);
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
    const [tags, setTags] = useState("");
    const [accessibilityInfo, setAccessibilityInfo] = useState("");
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

    useEffect(() => {
        getValidAccessToken().then((token) => {
            if (!token) setIsGuest(true);
        });
    }, []);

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

    const validateForm = () => {
        if (!title.trim()) return "Title is required.";
        if (!accessibilityInfo.trim()) return "Accessibility information is required.";
        const parsedStartAt = startAt ?? (startAtText ? new Date(startAtText) : null);
        if (!parsedStartAt || Number.isNaN(parsedStartAt.getTime())) {
            return "Start date/time is required.";
        }
        if (!durationMinutes.trim() || Number.isNaN(Number(durationMinutes))) {
            return "Duration must be a number of minutes.";
        }
        if (locationType === LOCATION_IN_PERSON && !locationName) {
            return "Please select or enter a location.";
        }
        if (locationType === LOCATION_ONLINE && !onlineUrl.trim()) {
            return "Online URL is required for online events.";
        }
        return null;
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

    const pickImages = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsMultipleSelection: true,
            selectionLimit: MAX_IMAGES - selectedImages.length,
            quality: 0.8,
        });
        if (!result.canceled) {
            setSelectedImages((prev) => [...prev, ...result.assets].slice(0, MAX_IMAGES));
        }
    };

    const removeImage = (index: number) => {
        setSelectedImages((prev) => prev.filter((_, i) => i !== index));
    };

    const onSubmit = async () => {
        setError(null);
        setImageUploadWarning(null);
        const validationError = validateForm();
        if (validationError) {
            setError(validationError);
            return;
        }

        const accessToken = await getValidAccessToken();
        if (!accessToken) {
            setError("Session expired. Please sign in again.");
            return;
        }

        const resolvedStartAt = startAt ?? new Date(startAtText);
        const request = {
            title: title.trim(),
            description: description.trim() || null,
            startAtUtc: resolvedStartAt.toISOString(),
            duration: toDurationString(Number(durationMinutes)),
            maxCapacity: maxCapacity.trim() ? Number(maxCapacity) : null,
            tags: tags.trim()
                ? tags
                      .split(",")
                      .map((tag) => tag.trim())
                      .filter(Boolean)
                : null,
            accessibilityInformation: accessibilityInfo.trim(),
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
            style={[styles.safe, { backgroundColor: theme.colors.background }]}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
        >
            <Appbar.Header>
                <Appbar.BackAction onPress={() => router.back()} />
                <Appbar.Content title="Create Event" />
            </Appbar.Header>

            <Banner
                visible={isGuest}
                icon="account-lock"
                actions={[
                    { label: "Sign in", onPress: () => router.replace("/") },
                ]}
            >
                You need to be signed in to create events.
            </Banner>

            <ScrollView
                contentContainerStyle={styles.container}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                automaticallyAdjustKeyboardInsets
            >
                <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                    Share the details so others can join.
                </Text>

                {error && (
                    <Text style={[styles.errorText, { color: theme.colors.error }]}>{error}</Text>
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

                <TextInput
                    label="Tags (comma-separated)"
                    mode="outlined"
                    value={tags}
                    onChangeText={setTags}
                />

                <TextInput
                    label="Accessibility information"
                    mode="outlined"
                    value={accessibilityInfo}
                    onChangeText={setAccessibilityInfo}
                    multiline
                />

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
                    <View style={styles.locationSection}>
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

                <View style={styles.imagesSection}>
                    <Text variant="labelLarge">Images (optional, up to {MAX_IMAGES})</Text>
                    {selectedImages.length > 0 && (
                        <View style={styles.imageRow}>
                            {selectedImages.map((asset, index) => (
                                <View key={asset.uri} style={styles.imageThumbWrapper}>
                                    <Image source={{ uri: asset.uri }} style={styles.imageThumb} />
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
                        <Button mode="outlined" onPress={pickImages} icon="image-plus">
                            {selectedImages.length === 0 ? "Add images" : "Add more"}
                        </Button>
                    )}
                    {imageUploadWarning && (
                        <Text style={[styles.errorText, { color: theme.colors.error }]}>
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
                        styles.locationModal,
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
                    <ScrollView keyboardShouldPersistTaps="handled" style={styles.locationResults}>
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
    safe: {
        flex: 1,
    },
    container: {
        padding: 16,
        gap: 12,
        flexGrow: 1,
        paddingBottom: 32,
    },
    errorText: {
        paddingVertical: 4,
    },
    locationSection: {
        gap: 8,
    },
    locationModal: {
        margin: 16,
        padding: 16,
        borderRadius: 16,
        maxHeight: "85%",
        gap: 12,
    },
    locationResults: {
        flexGrow: 0,
    },
    imagesSection: {
        gap: 8,
    },
    imageRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    imageThumbWrapper: {
        alignItems: "center",
        gap: 2,
    },
    imageThumb: {
        width: 80,
        height: 80,
        borderRadius: 8,
    },
    dateTimeRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
    },
    dateTimeInfo: {
        flex: 1,
        gap: 4,
    },
    webDateWrapper: {
        gap: 6,
    },
    webDateLabel: {
        paddingHorizontal: 2,
    },
});
