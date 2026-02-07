import { StyleSheet, View } from "react-native";
import { Card, Text, useTheme } from "react-native-paper";

type EventCardProps = {
    title: string;
    when: string;
    where: string;
    peopleGoing: number;
};

export function EventCard({ title, when, where, peopleGoing }: EventCardProps) {
    const theme = useTheme();
    return (
        <Card mode="elevated" style={styles.card}>
            <View style={[styles.cover, { backgroundColor: theme.colors.tertiary }]} />
            <Card.Content style={styles.content}>
                <Text variant="titleMedium">{title}</Text>
                <Text variant="bodySmall">{when}</Text>
                <Text variant="bodySmall">{where}</Text>
                <Text variant="bodySmall">{peopleGoing} going</Text>
            </Card.Content>
        </Card>
    );
}

const styles = StyleSheet.create({
    card: {
        marginBottom: 12,
    },
    cover: {
        height: 110,
    },
    content: {
        gap: 4,
        paddingTop: 12,
    },
});
