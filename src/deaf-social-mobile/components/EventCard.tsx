import { StyleSheet, StyleProp, View, ViewStyle } from "react-native";
import { Card, Chip, Icon, Text, useTheme } from "react-native-paper";
import { EventCardCover } from "./EventCardCover";
import { spacing } from "@/styles/spacing";
import { getTagByLabel } from "@/constants/eventTags";

type CompactVariant = {
    variant?: "compact";
    when: string;
    where: string;
    peopleGoing: number;
    /** Renders with a taller hero image and slightly elevated shadow */
    featured?: boolean;
};

type FullVariant = {
    variant: "full";
    date: string;
    location?: string | null;
    description?: string | null;
    accessibilityInfo?: string | null;
    guestCount: number;
    tags?: string[] | null;
    onCoverPress?: () => void;
};

type EventCardProps = (CompactVariant | FullVariant) & {
    title: string;
    coverImageUrl?: string | null;
    onPress?: () => void;
    style?: StyleProp<ViewStyle>;
    /** Shows a "new update" badge on the cover; clears once the event is viewed. */
    hasUnviewedUpdate?: boolean;
};

/** Parse "17 May 2026, 17:29" → { day: "17", month: "MAY" } */
function parseDateBadge(when: string): { day: string; month: string } | null {
    const parts = when.trim().split(/[\s,]+/);
    const day = Number(parts[0]);
    const month = parts[1];
    if (!isNaN(day) && month && isNaN(Number(month))) {
        return { day: String(day), month: month.slice(0, 3).toUpperCase() };
    }
    return null;
}

/** Stable avatar colour from title string */
const AVATAR_COLORS = ["#7C5CD9", "#E07B6A", "#3F8B68", "#5C8AD9", "#D9A95C"];
function avatarColor(seed: string, index: number): string {
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return AVATAR_COLORS[(h + index) % AVATAR_COLORS.length];
}

export function EventCard(props: EventCardProps) {
    const { title, coverImageUrl, onPress, style, hasUnviewedUpdate } = props;
    const theme = useTheme();
    const isCompact = !props.variant || props.variant === "compact";
    const isFeatured = isCompact && !!(props as CompactVariant).featured;
    const onCoverPress = !isCompact ? (props as FullVariant).onCoverPress : undefined;
    const badge = isCompact ? parseDateBadge((props as CompactVariant).when) : null;

    const coverHeight = isCompact ? (isFeatured ? 180 : 120) : 200;

    return (
        <Card
            mode="elevated"
            style={[styles.card, isFeatured && styles.cardFeatured, style]}
            onPress={onPress}
        >
            <View style={styles.imageWrapper}>
                <EventCardCover
                    title={title}
                    imageUrl={coverImageUrl}
                    height={coverHeight}
                    onPress={onCoverPress}
                />
                {/* Date badge — top-left overlay */}
                {badge && (
                    <View style={styles.dateBadge}>
                        <Text style={[styles.dateBadgeMonth, { color: "#F4A82C" }]}>{badge.month}</Text>
                        <Text style={[styles.dateBadgeDay, { color: "#1A1B2E" }]}>{badge.day}</Text>
                    </View>
                )}
                {/* New-update badge — top-right overlay; clears once the event is viewed */}
                {hasUnviewedUpdate && (
                    <View
                        style={[styles.updateBadge, { backgroundColor: theme.colors.primary }]}
                        accessibilityLabel="New update"
                    >
                        <Icon source="bell-ring" size={15} color={theme.colors.onPrimary} />
                    </View>
                )}
            </View>

            <Card.Content style={styles.content}>
                {isCompact ? (
                    <>
                        <Text variant="titleMedium" style={{ color: theme.colors.onSurface }}>{title}</Text>

                        {/* Location row */}
                        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                            {(props as CompactVariant).where}
                        </Text>

                        {/* Attendee row */}
                        <View style={styles.attendeeRow}>
                            {(props as CompactVariant).peopleGoing > 0 ? (
                                <>
                                    {/* Three stacked colour circles */}
                                    <View style={styles.avatarStack}>
                                        {[0, 1, 2].map((i) => (
                                            <View
                                                key={i}
                                                style={[
                                                    styles.avatar,
                                                    { backgroundColor: avatarColor(title, i), marginLeft: i > 0 ? -8 : 0 },
                                                ]}
                                            />
                                        ))}
                                    </View>
                                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginLeft: 6 }}>
                                        {(props as CompactVariant).peopleGoing} going
                                    </Text>
                                </>
                            ) : (
                                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                                    Be the first to go!
                                </Text>
                            )}
                        </View>
                    </>
                ) : (
                    <>
                        <Text variant="bodyMedium">{(props as FullVariant).date}</Text>
                        {(props as FullVariant).location ? (
                            <Text variant="bodyMedium">{(props as FullVariant).location}</Text>
                        ) : null}
                        {(props as FullVariant).description ? (
                            <Text variant="bodyMedium">{(props as FullVariant).description}</Text>
                        ) : null}
                        {(props as FullVariant).tags && (props as FullVariant).tags!.length > 0 && (
                            <View style={styles.tagsRow}>
                                {(props as FullVariant).tags!.map((label) => {
                                    const tag = getTagByLabel(label);
                                    return (
                                        <Chip key={label} compact style={styles.tagChip}>
                                            {tag ? `${tag.emoji} ${label}` : label}
                                        </Chip>
                                    );
                                })}
                            </View>
                        )}
                        {(props as FullVariant).accessibilityInfo ? (
                            <>
                                <Text variant="titleSmall" style={styles.sectionLabel}>Accessibility</Text>
                                <Text variant="bodyMedium">{(props as FullVariant).accessibilityInfo}</Text>
                            </>
                        ) : null}
                        <Text variant="titleSmall" style={styles.sectionLabel}>Going</Text>
                        <Text variant="bodyMedium">{(props as FullVariant).guestCount} people</Text>
                    </>
                )}
            </Card.Content>
        </Card>
    );
}

const styles = StyleSheet.create({
    card: {
        marginBottom: 12,
        borderRadius: 20,
        overflow: "hidden",
        minWidth: 0,
        shadowColor: "#1A1B2E",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 12,
        elevation: 4,
    },
    cardFeatured: {
        shadowOpacity: 0.10,
        shadowRadius: 24,
        elevation: 8,
    },
    imageWrapper: {
        position: "relative",
    },
    dateBadge: {
        position: "absolute",
        top: 10,
        left: 10,
        backgroundColor: "rgba(255,255,255,0.96)",
        borderRadius: 10,
        paddingHorizontal: 8,
        paddingVertical: 5,
        alignItems: "center",
        minWidth: 40,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    updateBadge: {
        position: "absolute",
        top: 10,
        right: 10,
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 3,
    },
    dateBadgeMonth: {
        fontSize: 9,
        fontWeight: "700",
        letterSpacing: 0.6,
    },
    dateBadgeDay: {
        fontSize: 18,
        fontWeight: "700",
        lineHeight: 20,
    },
    content: {
        gap: 5,
        paddingTop: 14,
        paddingBottom: 16,
    },
    attendeeRow: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 2,
    },
    avatarStack: {
        flexDirection: "row",
    },
    avatar: {
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 1.5,
        borderColor: "#fff",
    },
    sectionLabel: {
        marginTop: spacing.sm,
    },
    tagsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: spacing.xs,
        marginTop: spacing.xs,
    },
    tagChip: {
        alignSelf: "flex-start",
    },
});
