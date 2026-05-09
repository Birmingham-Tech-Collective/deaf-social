import { useEffect, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Button, Chip, Text, TextInput, useTheme } from "react-native-paper";
import { EventDateTimePicker } from "@/components/EventDateTimePicker";
import * as ImagePicker from "expo-image-picker";
import { createEvent } from "@/api/events";
import { EVENT_TAGS } from "@/constants/eventTags";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useFeatureFlag } from "@/contexts/FeatureFlagsContext";
import { RestrictedAccessView } from "@/components/RestrictedAccessView";
import { LocationSearchModal } from "@/components/LocationSearchModal";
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
const MAX_TAGS = 3;
const TOTAL_STEPS = 3;

type LocationType = 0 | 1;
const LOCATION_IN_PERSON: LocationType = 0;
const LOCATION_ONLINE: LocationType = 1;

const STEP_META = [
    { label: "THE BASICS", heading: "What's the plan?", hint: "A short title is fine — you'll add details next." },
    { label: "THE DETAILS", heading: "Tell them more.", hint: "Help people know what to expect." },
    { label: "FINISHING TOUCHES", heading: "Almost there.", hint: "Add photos or a video to make it pop." },
] as const;

const WHERE_OPTIONS = [
    { type: LOCATION_IN_PERSON, icon: "📍", label: "In person" },
    { type: LOCATION_ONLINE, icon: "💻", label: "Online" },
] as const;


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

    const [step, setStep] = useState(1);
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

    const toggleTag = (label: string) => {
        setSelectedTags((prev) => {
            if (prev.includes(label)) return prev.filter((t) => t !== label);
            if (prev.length >= MAX_TAGS) return prev;
            return [...prev, label];
        });
    };

    const onPickImages = async () => {
        const assets = await pickImages(selectedImages.length, MAX_IMAGES);
        if (assets.length > 0) setSelectedImages((prev) => [...prev, ...assets].slice(0, MAX_IMAGES));
    };

    const removeImage = (index: number) => setSelectedImages((prev) => prev.filter((_, i) => i !== index));

    const validateStep = (s: number): string | null => {
        if (s === 1) {
            if (!title.trim()) return "Title is required.";
            if (!startAt) return "Date and time is required.";
            if (locationType === LOCATION_IN_PERSON && !locationName) return "Please select a location.";
            if (locationType === LOCATION_ONLINE && !onlineUrl.trim()) return "Online URL is required.";
        }
        return null;
    };

    const goNext = () => {
        const err = validateStep(step);
        if (err) { setError(err); return; }
        setError(null);
        setStep((s) => s + 1);
    };

    const goPrev = () => {
        setError(null);
        setStep((s) => s - 1);
    };

    const onSubmit = async () => {
        setError(null);
        setImageUploadWarning(null);

        const validationError = validateEventForm({ title, startAt, durationMinutes, locationType, locationName, onlineUrl });
        if (validationError) { setError(validationError); return; }
        if (!isAuthenticated) { setError("Session expired. Please sign in again."); return; }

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
            location: locationType === LOCATION_ONLINE
                ? { locationType: LOCATION_ONLINE, locationName: "Online", locationDescription: null, placeId: null, onlineUrl: onlineUrl.trim(), postcode: null, latitude: null, longitude: null }
                : { locationType: LOCATION_IN_PERSON, locationName, locationDescription: selectedLocation?.formattedAddress ?? null, placeId: selectedLocation?.placeId ?? null, onlineUrl: null, postcode: selectedLocation?.postcode ?? null, latitude: selectedLocation?.latitude ?? null, longitude: selectedLocation?.longitude ?? null },
            timezone: getTimezone(),
            videoUrl: videoUrl.trim() || null,
        };

        try {
            setSubmitting(true);
            const eventId = await createEvent(request);
            if (selectedImages.length > 0) {
                const { failed } = await uploadImagesParallel(eventId, selectedImages);
                if (failed > 0) setImageUploadWarning(`${failed} image${failed > 1 ? "s" : ""} failed to upload. The event was created.`);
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
    if (!isApplicationAccessEnabled) return <RestrictedAccessView showBackButton onBackPress={() => router.back()} />;
    if (!isAuthenticated) return <RestrictedAccessView title="Sign in required" message="You need to be signed in to create events." showBackButton onBackPress={() => router.back()} />;
    if (!isCreateEventEnabled) return <RestrictedAccessView title="Event creation unavailable" message="Event creation is not available at this time." showBackButton onBackPress={() => router.back()} />;

    const meta = STEP_META[step - 1];
    const isLastStep = step === TOTAL_STEPS;
    const progressPct = `${(step / TOTAL_STEPS) * 100}%`;

    return (
        <KeyboardAvoidingView
            style={[commonStyles.safe, { backgroundColor: theme.colors.background }]}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
        >
            {/* Step nav bar */}
            <View style={[styles.stepNav, { borderBottomColor: theme.colors.surfaceVariant }]}>
                <TouchableOpacity onPress={step === 1 ? () => router.back() : goPrev} style={styles.navBtn}>
                    <Text style={[styles.navText, { color: theme.colors.onSurfaceVariant }]}>
                        {step === 1 ? "Cancel" : "← Back"}
                    </Text>
                </TouchableOpacity>
                <Text style={[styles.stepCounter, { color: theme.colors.onBackground }]}>
                    Step {step} of {TOTAL_STEPS}
                </Text>
                {isLastStep ? (
                    <TouchableOpacity onPress={onSubmit} disabled={submitting} style={styles.navBtn}>
                        <Text style={[styles.navText, { color: theme.colors.primary }]}>
                            {submitting ? "Creating…" : "Create ✓"}
                        </Text>
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity onPress={goNext} style={styles.navBtn}>
                        <Text style={[styles.navText, { color: theme.colors.primary }]}>Next</Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* Progress bar */}
            <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceVariant }]}>
                <View style={[styles.progressFill, { width: progressPct as any, backgroundColor: theme.colors.primary }]} />
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                automaticallyAdjustKeyboardInsets
            >
                <View style={styles.contentContainer}>
                    {/* Step heading */}
                    <Text style={[styles.stepLabel, { color: theme.colors.primary }]}>{meta.label}</Text>
                    <Text style={[styles.stepHeading, { color: theme.colors.onBackground }]}>{meta.heading}</Text>
                    <Text style={[styles.stepHint, { color: theme.colors.onSurfaceVariant }]}>{meta.hint}</Text>

                    {error && (
                        <Text style={[commonStyles.errorText, { color: theme.colors.error }]}>{error}</Text>
                    )}

                    {/* ── Step 1 ── */}
                    {step === 1 && (
                        <>
                            <View style={styles.field}>
                                <Text style={[styles.fieldLabel, { color: theme.colors.onSurfaceVariant }]}>TITLE</Text>
                                <TextInput
                                    mode="outlined"
                                    value={title}
                                    onChangeText={setTitle}
                                    placeholder="Quiet Coffee + BSL Social"
                                    style={styles.textInput}
                                />
                            </View>

                            <View style={styles.field}>
                                <Text style={[styles.fieldLabel, { color: theme.colors.onSurfaceVariant }]}>WHERE</Text>
                                <View style={styles.whereRow}>
                                    {WHERE_OPTIONS.map(({ type, icon, label }) => {
                                        const selected = locationType === type;
                                        return (
                                            <Pressable
                                                key={type}
                                                onPress={() => { setLocationType(type); setError(null); }}
                                                style={[
                                                    styles.whereButton,
                                                    { borderColor: selected ? theme.colors.primary : theme.colors.outline, backgroundColor: selected ? theme.colors.surface : theme.colors.background },
                                                ]}
                                            >
                                                <Text style={styles.whereIcon}>{icon}</Text>
                                                <Text style={[styles.whereLabel, { color: selected ? theme.colors.primary : theme.colors.onSurface }]}>{label}</Text>
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            </View>

                            {locationType === LOCATION_IN_PERSON ? (
                                <View style={styles.field}>
                                    <Text style={[styles.fieldLabel, { color: theme.colors.onSurfaceVariant }]}>PLACE</Text>
                                    <Pressable
                                        onPress={() => setLocationModalOpen(true)}
                                        style={[styles.placeRow, { borderColor: theme.colors.outline, backgroundColor: theme.colors.background }]}
                                    >
                                        <Text style={styles.placeIcon}>🔍</Text>
                                        <Text style={[styles.placeName, { color: locationName ? theme.colors.onSurface : theme.colors.onSurfaceVariant }]} numberOfLines={1}>
                                            {locationName || "Search for a venue…"}
                                        </Text>
                                        <Text style={{ color: theme.colors.onSurfaceVariant }}>›</Text>
                                    </Pressable>
                                </View>
                            ) : (
                                <View style={styles.field}>
                                    <Text style={[styles.fieldLabel, { color: theme.colors.onSurfaceVariant }]}>LINK</Text>
                                    <TextInput mode="outlined" label="Meeting URL" value={onlineUrl} onChangeText={setOnlineUrl} autoCapitalize="none" keyboardType="url" style={styles.textInput} />
                                </View>
                            )}

                            <View style={styles.field}>
                                <EventDateTimePicker value={startAt} onChange={setStartAt} />
                            </View>

                            <View style={styles.field}>
                                <Text style={[styles.fieldLabel, { color: theme.colors.onSurfaceVariant }]}>
                                    VIBE — PICK UP TO {MAX_TAGS}
                                </Text>
                                <View style={styles.tagsRow}>
                                    {EVENT_TAGS.map((tag) => {
                                        const selected = selectedTags.includes(tag.label);
                                        const atLimit = !selected && selectedTags.length >= MAX_TAGS;
                                        return (
                                            <Chip
                                                key={tag.label}
                                                selected={selected}
                                                onPress={() => toggleTag(tag.label)}
                                                disabled={atLimit}
                                                style={styles.tagChip}
                                            >
                                                {`${tag.emoji} ${tag.label}`}
                                            </Chip>
                                        );
                                    })}
                                </View>
                            </View>
                        </>
                    )}

                    {/* ── Step 2 ── */}
                    {step === 2 && (
                        <>
                            <View style={styles.field}>
                                <Text style={[styles.fieldLabel, { color: theme.colors.onSurfaceVariant }]}>DESCRIPTION</Text>
                                <TextInput mode="outlined" value={description} onChangeText={setDescription} multiline numberOfLines={4} placeholder="What's happening? Who's it for?" style={styles.textInput} />
                            </View>

                            <View style={styles.field}>
                                <Text style={[styles.fieldLabel, { color: theme.colors.onSurfaceVariant }]}>DURATION (MINUTES)</Text>
                                <TextInput mode="outlined" keyboardType="numeric" value={durationMinutes} onChangeText={setDurationMinutes} style={styles.textInput} />
                            </View>

                            <View style={styles.field}>
                                <Text style={[styles.fieldLabel, { color: theme.colors.onSurfaceVariant }]}>MAX CAPACITY (OPTIONAL)</Text>
                                <TextInput mode="outlined" keyboardType="numeric" value={maxCapacity} onChangeText={setMaxCapacity} placeholder="Leave blank for unlimited" style={styles.textInput} />
                            </View>
                        </>
                    )}

                    {/* ── Step 3 ── */}
                    {step === 3 && (
                        <>
                            <View style={styles.field}>
                                <Text style={[styles.fieldLabel, { color: theme.colors.onSurfaceVariant }]}>IMAGES (OPTIONAL, UP TO {MAX_IMAGES})</Text>
                                {selectedImages.length > 0 && (
                                    <View style={commonStyles.imageRow}>
                                        {selectedImages.map((asset, index) => (
                                            <View key={asset.uri} style={commonStyles.imageThumbWrapper}>
                                                <Image source={{ uri: asset.uri }} style={commonStyles.imageThumb} />
                                                <Button mode="text" compact onPress={() => removeImage(index)}>Remove</Button>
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
                                    <Text style={[commonStyles.errorText, { color: theme.colors.error }]}>{imageUploadWarning}</Text>
                                )}
                            </View>

                            <View style={styles.field}>
                                <Text style={[styles.fieldLabel, { color: theme.colors.onSurfaceVariant }]}>VIDEO (OPTIONAL)</Text>
                                <Text style={[styles.stepHint, { color: theme.colors.onSurfaceVariant }]}>
                                    Paste a YouTube, Instagram or Facebook link
                                </Text>
                                <TextInput mode="outlined" label="Video URL" value={videoUrl} onChangeText={setVideoUrl} autoCapitalize="none" keyboardType="url" style={styles.textInput} />
                                {videoUrl.trim() !== "" && !detectVideoPlatform(videoUrl.trim()) && (
                                    <Text style={{ color: theme.colors.error }}>Must be a YouTube, Instagram or Facebook link</Text>
                                )}
                                {videoUrl.trim() !== "" && (() => {
                                    const platform = detectVideoPlatform(videoUrl.trim());
                                    return platform ? <Text style={{ color: theme.colors.primary }}>✓ {platformLabel[platform]} video detected</Text> : null;
                                })()}
                            </View>
                        </>
                    )}

                    {/* Continue / Create button */}
                    <Button
                        mode="contained"
                        onPress={isLastStep ? onSubmit : goNext}
                        loading={submitting}
                        disabled={submitting}
                        style={styles.continueBtn}
                        contentStyle={styles.continueBtnContent}
                    >
                        {isLastStep ? "Create event" : `Continue → ${STEP_META[step].label.split(" ").map(w => w[0] + w.slice(1).toLowerCase()).join(" ")}`}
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
    stepNav: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderBottomWidth: 1,
    },
    navBtn: {
        minWidth: 70,
    },
    navText: {
        fontSize: 15,
    },
    stepCounter: {
        fontSize: 14,
        fontWeight: "600",
    },
    progressTrack: {
        height: 3,
    },
    progressFill: {
        height: 3,
    },
    scrollContent: {
        flexGrow: 1,
        alignItems: "center",
    },
    contentContainer: {
        ...commonStyles.container,
        width: "100%",
        maxWidth: grid.detailMaxWidth,
        gap: spacing.lg,
    },
    stepLabel: {
        fontSize: 11,
        fontWeight: "700",
        letterSpacing: 1.5,
        marginBottom: -spacing.sm,
    },
    stepHeading: {
        fontSize: 28,
        fontWeight: "700",
        lineHeight: 34,
    },
    stepHint: {
        fontSize: 14,
        marginTop: -spacing.sm,
    },
    field: {
        gap: spacing.sm,
    },
    fieldLabel: {
        fontSize: 11,
        fontWeight: "600",
        letterSpacing: 1.2,
    },
    textInput: {
        backgroundColor: "transparent",
    },
    whereRow: {
        flexDirection: "row",
        gap: spacing.md,
    },
    whereButton: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: spacing.lg,
        borderRadius: 12,
        borderWidth: 1.5,
        gap: spacing.xs,
    },
    whereIcon: {
        fontSize: 22,
    },
    whereLabel: {
        fontSize: 13,
        fontWeight: "600",
    },
    placeRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: 10,
        borderWidth: 1,
    },
    placeIcon: {
        fontSize: 16,
    },
    placeName: {
        flex: 1,
        fontSize: 15,
    },
    tagsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: spacing.xs,
    },
    tagChip: {
        alignSelf: "flex-start",
    },
    continueBtn: {
        marginTop: spacing.sm,
        borderRadius: 12,
    },
    continueBtnContent: {
        paddingVertical: spacing.sm,
    },
});
