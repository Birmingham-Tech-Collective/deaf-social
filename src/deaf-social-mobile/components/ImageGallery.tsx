import { useRef } from "react";
import { Dimensions, FlatList, Image, Pressable, StyleSheet, View } from "react-native";
import { IconButton, Modal, Portal, Text, useTheme } from "react-native-paper";
import { spacing } from "@/styles/spacing";

type ImageItem = {
    id: string;
    url: string;
};

type Props = {
    /** All images in order — used for lightbox navigation */
    images: ImageItem[];
    /** Subset shown as thumbnails (typically non-cover images) */
    thumbnailImages: ImageItem[];
    lightboxIndex: number | null;
    onOpen: (index: number) => void;
    onClose: () => void;
    /** Used to build accessible labels — images have no caption of their own */
    eventTitle?: string;
};

const THUMBNAIL_SIZE = 80;
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

export function ImageGallery({ images, thumbnailImages, lightboxIndex, onOpen, onClose, eventTitle }: Props) {
    const theme = useTheme();
    const lightboxRef = useRef<FlatList>(null);

    if (images.length === 0) return null;

    const goTo = (index: number) => {
        const clamped = Math.max(0, Math.min(images.length - 1, index));
        onOpen(clamped);
        lightboxRef.current?.scrollToIndex({ index: clamped, animated: true });
    };

    const onLightboxScroll = (e: any) => {
        const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
        if (index !== lightboxIndex) {
            onOpen(index);
        }
    };

    return (
        <>
            {thumbnailImages.length > 0 && (
                <View style={styles.thumbnailRow}>
                    {thumbnailImages.map((img) => {
                        const fullIndex = images.findIndex((i) => i.id === img.id);
                        const label = eventTitle
                            ? `Photo ${fullIndex + 1} of ${images.length} for ${eventTitle}`
                            : `Photo ${fullIndex + 1} of ${images.length}`;
                        return (
                            <Pressable key={img.id} onPress={() => onOpen(fullIndex)} style={styles.thumbnail}>
                                <Image
                                    source={{ uri: img.url }}
                                    style={styles.thumbnailImage}
                                    resizeMode="cover"
                                    accessibilityLabel={label}
                                />
                            </Pressable>
                        );
                    })}
                </View>
            )}

            <Portal>
                <Modal
                    visible={lightboxIndex !== null}
                    onDismiss={onClose}
                    contentContainerStyle={[styles.lightbox, { backgroundColor: theme.colors.background }]}
                >
                    <View style={styles.lightboxHeader}>
                        <Text variant="bodyMedium" style={styles.counter}>
                            {lightboxIndex !== null ? `${lightboxIndex + 1} / ${images.length}` : ""}
                        </Text>
                        <IconButton icon="close" accessibilityLabel="Close image viewer" onPress={onClose} />
                    </View>

                    <FlatList
                        ref={lightboxRef}
                        data={images}
                        keyExtractor={(item) => item.id}
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        initialScrollIndex={lightboxIndex ?? 0}
                        getItemLayout={(_, index) => ({
                            length: SCREEN_WIDTH,
                            offset: SCREEN_WIDTH * index,
                            index,
                        })}
                        onMomentumScrollEnd={onLightboxScroll}
                        renderItem={({ item, index }) => (
                            <View style={styles.lightboxSlide}>
                                <Image
                                    source={{ uri: item.url }}
                                    style={styles.lightboxImage}
                                    resizeMode="contain"
                                    accessibilityLabel={
                                        eventTitle
                                            ? `Photo ${index + 1} of ${images.length} for ${eventTitle}`
                                            : `Photo ${index + 1} of ${images.length}`
                                    }
                                />
                            </View>
                        )}
                    />

                    {images.length > 1 && (
                        <View style={styles.lightboxNav}>
                            <IconButton
                                icon="chevron-left"
                                accessibilityLabel="Previous image"
                                size={32}
                                disabled={lightboxIndex === 0}
                                onPress={() => goTo((lightboxIndex ?? 0) - 1)}
                            />
                            <View style={styles.dots}>
                                {images.map((img, i) => (
                                    <View
                                        key={img.id}
                                        style={[
                                            styles.dot,
                                            { backgroundColor: i === lightboxIndex ? theme.colors.primary : theme.colors.outlineVariant },
                                        ]}
                                    />
                                ))}
                            </View>
                            <IconButton
                                icon="chevron-right"
                                accessibilityLabel="Next image"
                                size={32}
                                disabled={lightboxIndex === images.length - 1}
                                onPress={() => goTo((lightboxIndex ?? 0) + 1)}
                            />
                        </View>
                    )}
                </Modal>
            </Portal>
        </>
    );
}

const styles = StyleSheet.create({
    thumbnailRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: spacing.sm,
        marginBottom: spacing.md,
    },
    thumbnail: {
        width: THUMBNAIL_SIZE,
        height: THUMBNAIL_SIZE,
        borderRadius: 8,
        overflow: "hidden",
    },
    thumbnailImage: {
        width: "100%",
        height: "100%",
    },
    lightbox: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        margin: 0,
    },
    lightboxHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: spacing.sm,
        paddingTop: spacing.sm,
    },
    counter: {
        paddingLeft: spacing.md,
    },
    lightboxSlide: {
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT - 160,
        justifyContent: "center",
        alignItems: "center",
    },
    lightboxImage: {
        width: SCREEN_WIDTH,
        height: "100%",
    },
    lightboxNav: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.md,
    },
    dots: {
        flexDirection: "row",
        gap: spacing.xs,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
});
