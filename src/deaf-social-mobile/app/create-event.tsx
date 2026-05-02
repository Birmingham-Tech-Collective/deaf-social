import { useEffect, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Appbar, Button, Chip, List, SegmentedButtons, Text, TextInput, useTheme } from "react-native-paper";
import * as ImagePicker from "expo-image-picker";
import { createEvent } from "@/api/events";
import { EVENT_TAGS } from "@/constants/eventTags";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useFeatureFlag } from "@/contexts/FeatureFlagsContext";
import { RestrictedAccessView } from "@/components/RestrictedAccessView";
import { LocationSearchModal } from "@/components/LocationSearchModal";
import { EventDateTimePicker } from "@/components/EventDateTimePicker";
import { FeatureFlags } from "@/constants/featureFlags";
import { toDurationString, getTimezone } from "@/utils/dateTime";
import { uploadImagesParallel, pickImages } from "@/utils/imageUpload";
import { validateEventForm } from "@/utils/validation";
import { detectVideoPlatform, platformLabel } from "@/utils/videoEmbed";
import { commonStyles } from "@/styles/common";
import { grid } from "@/styles/grid";
import { spacing } from "@/styles/spacing";
import { useAuthMe } from "@/hooks/useAuthMe";
import { useInvalidateFeatureFlags } from "@/hooks/useFeatureFlagsQuery";
import { useLocationSearch } from "@/hooks/useLocationSearch";

const MAX_IMAGES = 3;

type LocationType = 0 | 1;
const LOCATION_IN_PERSON: LocationType = 0;
const LOCATION_ONLINE: LocationType = 1;

export default function CreateEvent() {
    const theme = useTheme();
    const queryClient = useQueryClient();
    const { isAuthenticated, isMeLoaded } = useAuthMe();

    const invalidateFeatureFlags = useInvalidateFeatureFlags();
    useEffect(() => {
        if (isMeLoaded) invalidateFeatureFlags();
    }, [isMeLoaded, isAuthenticated, invalidateFeatureFlags]);

    const isApplicationAccessEnabled = useFeatureFlag(FeatureFlags.ApplicationAccess);
    const isCreateEventEnabled = useFeatureFlag(FeatureFlags.CreateEvent);

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [startAt, setStartAt] = useState<Date | null>(null);
    const [durationMinutes, setDurationMinutes] = useState("90");
    const [maxCapacity, setMaxCapacity] = useState("");
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [locationType, setLocationType] = useState<LocationType>(LOCATION_IN_PERSON);
    const [onlineUrl, setOnlineUrl] = useState("");
    const [selectedImages, setSelectedImages] = useState<ImagePicker.ImagePickerAsset[]>([]);
    const [videoUrl, setVideoUrl] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [imageUploadWarning, setImageUploadWarning] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const {
        locationName,
        selectedLocation,
        locationQuery,
        setLocationQuery,
        locationResults,
        locationModalOpen,
        setLocationModalOpen,
        loadingPlaces,
        loadingDetails,
        onSelectPlace,
    } = useLocationSearch(locationType, setError);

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

        const validationError = validateEventForm({
            title,
            startAt,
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

        const trimmedVideoUrl = videoUrl.trim();
        if (trimmedVideoUrl && !detectVideoPlatform(trimmedVideoUrl)) {
            setError("Video URL must be a YouTube, Instagram or Facebook video link.");
            return;
        }

        const request = {
            title: title.trim(),
            description: description.trim() || null,
            startAtUtc: startAt!.toISOString(),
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
            videoUrl: videoUrl.trim() || null,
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

    if (!isMeLoaded) {
        return (
            <View style={[commonStyles.safe, { backgroundColor: theme.colors.background, justifyContent: "center", alignItems: "center" }]}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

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
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                automaticallyAdjustKeyboardInsets
            >
            <View style={styles.contentContainer}>
                <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                    Share the details so others can join.
                </Text>

                {error && (
                    <Text style={[commonStyles.errorText, { color: theme.colors.error }]}>{error}</Text>
                )}

                <TextInput label="Title" mode="outlined" value={title} onChangeText={setTitle} />

                <TextInput
                    label="Description"
                    mode="outlined"
                    value={description}
                    onChangeText={setDescription}
                    multiline
                />

                <EventDateTimePicker value={startAt} onChange={setStartAt} />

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
                        setLocationType(Number(value) as LocationType);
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
                                    <Button mode="text" compact onPress={() => removeImage(index)}>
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

                <View style={commonStyles.section}>
                    <Text variant="labelLarge">Video (optional)</Text>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        Paste a YouTube, Instagram or Facebook video link
                    </Text>
                    <TextInput
                        label="Video URL"
                        mode="outlined"
                        value={videoUrl}
                        onChangeText={setVideoUrl}
                        autoCapitalize="none"
                        keyboardType="url"
                    />
                    {videoUrl.trim() !== "" && !detectVideoPlatform(videoUrl.trim()) && (
                        <Text style={{ color: theme.colors.error }}>
                            URL must be a YouTube, Instagram or Facebook video link
                        </Text>
                    )}
                    {videoUrl.trim() !== "" && (() => {
                        const platform = detectVideoPlatform(videoUrl.trim());
                        return platform ? (
                            <Text style={{ color: theme.colors.primary }}>
                                ✓ {platformLabel[platform]} video detected
                            </Text>
                        ) : null;
                    })()}
                </View>

                <Button mode="contained" onPress={onSubmit} loading={submitting} disabled={submitting}>
                    Create event
                </Button>
            </View>
            </ScrollView>

            <LocationSearchModal
                visible={locationModalOpen}
                onDismiss={() => setLocationModalOpen(false)}
                locationQuery={locationQuery}
                onChangeQuery={setLocationQuery}
                results={locationResults}
                onSelectPlace={onSelectPlace}
                loadingPlaces={loadingPlaces}
                loadingDetails={loadingDetails}
            />
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    scrollContent: {
        flexGrow: 1,
        alignItems: "center",
    },
    contentContainer: {
        ...commonStyles.container,
        width: "100%",
        maxWidth: grid.detailMaxWidth,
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
