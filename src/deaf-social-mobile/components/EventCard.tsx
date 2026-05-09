import { StyleSheet, StyleProp, View, ViewStyle } from "react-native";
import { Card, Chip, Text } from "react-native-paper";
import { EventCardCover } from "./EventCardCover";
import { spacing } from "@/styles/spacing";
import { getTagByLabel } from "@/constants/eventTags";

type CompactVariant = {
    variant?: "compact";
    when: string;
    where: string;
    peopleGoing: number;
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
};

export function EventCard(props: EventCardProps) {
    const { title, coverImageUrl, onPress, style } = props;
    const isCompact = !props.variant || props.variant === "compact";
    const onCoverPress = !isCompact ? (props as FullVariant).onCoverPress : undefined;

    return (
        <Card mode="elevated" style={[styles.card, style]} onPress={onPress}>
            <EventCardCover
                title={title}
                imageUrl={coverImageUrl}
                height={isCompact ? 110 : 180}
                onPress={onCoverPress}
            />
            <Card.Content style={styles.content}>
                {isCompact ? (
                    <>
                        <Text variant="titleMedium">{title}</Text>
                        <Text variant="bodySmall">{props.when}</Text>
                        <Text variant="bodySmall">{props.where}</Text>
                        <Text variant="bodySmall">
                            {props.peopleGoing > 0 ? `${props.peopleGoing} going` : "Be the first to go!"}
                        </Text>
                    </>
                ) : (
                    <>
                        <Text variant="bodyMedium">{props.date}</Text>
                        {props.location ? <Text variant="bodyMedium">{props.location}</Text> : null}
                        {props.description ? <Text variant="bodyMedium">{props.description}</Text> : null}
                        {props.tags && props.tags.length > 0 && (
                            <View style={styles.tagsRow}>
                                {props.tags.map((label) => {
                                    const tag = getTagByLabel(label);
                                    return (
                                        <Chip key={label} compact style={styles.tagChip}>
                                            {tag ? `${tag.emoji} ${label}` : label}
                                        </Chip>
                                    );
                                })}
                            </View>
                        )}
                        {props.accessibilityInfo ? (
                            <>
                                <Text variant="titleSmall" style={styles.sectionLabel}>Accessibility</Text>
                                <Text variant="bodyMedium">{props.accessibilityInfo}</Text>
                            </>
                        ) : null}
                        <Text variant="titleSmall" style={styles.sectionLabel}>Going</Text>
                        <Text variant="bodyMedium">{props.guestCount} people</Text>
                    </>
                )}
            </Card.Content>
        </Card>
    );
}

const BORDER_RADIUS = 20;

const styles = StyleSheet.create({
    card: {
        marginBottom: 12,
        borderRadius: BORDER_RADIUS,
        overflow: "hidden",
        minWidth: 0,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.18,
        shadowRadius: 12,
        elevation: 10,
    },
    content: {
        gap: 4,
        paddingTop: 12,
        paddingBottom: 14,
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
