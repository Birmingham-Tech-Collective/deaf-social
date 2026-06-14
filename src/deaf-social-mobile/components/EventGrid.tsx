/**
 * EventGrid — responsive multi-column grid of EventCards.
 *
 * Renders events in rows of `numColumns`. Incomplete final rows are padded
 * with invisible flex spacers so cards maintain uniform width.
 */
import { View } from "react-native";
import { router } from "expo-router";
import { EventCard } from "@/components/EventCard";
import { EventListItem } from "@/utils/eventFormatting";
import { spacing } from "@/styles/spacing";

type Props = {
    events: EventListItem[];
    numColumns: number;
    /** Called when an event card is pressed. Defaults to router.push /events/:id */
    onPress?: (id: string) => void;
    /** Render the first card with featured (hero) styling */
    featuredFirst?: boolean;
    /** Event ids that should show the "new update" badge */
    unviewedUpdateIds?: Set<string>;
};

export function EventGrid({ events, numColumns, onPress, featuredFirst, unviewedUpdateIds }: Props) {
    const handlePress = onPress ?? ((id: string) => router.push(`/events/${id}`));

    if (numColumns <= 1) {
        return (
            <View>
                {events.map((item, index) => (
                    <EventCard
                        key={item.id}
                        title={item.title}
                        when={item.when}
                        where={item.where}
                        peopleGoing={item.peopleGoing}
                        coverImageUrl={item.coverImageUrl}
                        featured={featuredFirst && index === 0}
                        hasUnviewedUpdate={unviewedUpdateIds?.has(item.id)}
                        onPress={() => handlePress(item.id)}
                    />
                ))}
            </View>
        );
    }

    // Chunk events into rows of numColumns
    const rows: EventListItem[][] = [];
    for (let i = 0; i < events.length; i += numColumns) {
        rows.push(events.slice(i, i + numColumns));
    }

    return (
        <View>
            {rows.map((row, rowIndex) => (
                <View
                    key={rowIndex}
                    style={{ flexDirection: "row", gap: spacing.md }}
                >
                    {row.map((item, colIndex) => (
                        <EventCard
                            key={item.id}
                            title={item.title}
                            when={item.when}
                            where={item.where}
                            peopleGoing={item.peopleGoing}
                            coverImageUrl={item.coverImageUrl}
                            featured={featuredFirst && rowIndex === 0 && colIndex === 0}
                            hasUnviewedUpdate={unviewedUpdateIds?.has(item.id)}
                            onPress={() => handlePress(item.id)}
                            style={{ flex: 1 }}
                        />
                    ))}
                    {/* Pad incomplete final row so cards keep uniform width */}
                    {Array.from({ length: numColumns - row.length }).map((_, i) => (
                        <View key={`pad-${i}`} style={{ flex: 1 }} />
                    ))}
                </View>
            ))}
        </View>
    );
}
