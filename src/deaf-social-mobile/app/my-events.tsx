import { router } from "expo-router";
import { useEffect, useMemo } from "react";
import { ActivityIndicator, FlatList, RefreshControl, SectionList, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar, IconButton, Text, useTheme } from "react-native-paper";
import { EventCard } from "@/components/EventCard";
import { commonStyles } from "@/styles/common";
import { spacing } from "@/styles/spacing";
import { useAuthMe } from "@/hooks/useAuthMe";
import { useSearchEvents } from "@/hooks/useSearchEvents";
import { Filters } from "@/hooks/useEventFilters";
import { EventListItem } from "@/utils/eventFormatting";

const MY_EVENTS_FILTERS: Filters = {
    searchText: "",
    city: null,
    datePreset: null,
    customStartDate: null,
    customEndDate: null,
    viewPastEvents: true,
    onlyMyEvents: true,
    tags: [],
};

type Section = { title: string; data: EventListItem[] };

export default function MyEvents() {
    const theme = useTheme();
    const { isMeLoaded, isAuthenticated } = useAuthMe();

    useEffect(() => {
        if (isMeLoaded && !isAuthenticated) {
            router.replace("/");
        }
    }, [isMeLoaded, isAuthenticated]);

    const { data: events = [], isLoading, isFetching, refetch } = useSearchEvents(MY_EVENTS_FILTERS);

    const sections = useMemo<Section[]>(() => {
        const now = new Date();
        const upcoming = events
            .filter((e) => new Date(e.startAtUtc) >= now)
            .sort((a, b) => new Date(a.startAtUtc).getTime() - new Date(b.startAtUtc).getTime());
        const past = events
            .filter((e) => new Date(e.startAtUtc) < now)
            .sort((a, b) => new Date(b.startAtUtc).getTime() - new Date(a.startAtUtc).getTime());

        const result: Section[] = [];
        if (upcoming.length > 0) result.push({ title: "UPCOMING", data: upcoming });
        if (past.length > 0) result.push({ title: "PAST", data: past });
        return result;
    }, [events]);

    if (!isMeLoaded) {
        return (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.background }}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    return (
        <SafeAreaView style={[commonStyles.safe, { backgroundColor: theme.colors.background }]}>
            <View style={styles.header}>
                <IconButton icon="arrow-left" onPress={() => router.back()} style={styles.backBtn} />
                <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.onBackground }]}>
                    My Events
                </Text>
            </View>

            {isLoading ? (
                <View style={commonStyles.centerContainer}>
                    <ActivityIndicator size="large" color={theme.colors.primary} />
                </View>
            ) : sections.length === 0 ? (
                <View style={commonStyles.centerContainer}>
                    <Avatar.Icon
                        size={80}
                        icon="calendar-account-outline"
                        style={{ backgroundColor: theme.colors.surfaceVariant }}
                        color={theme.colors.onSurfaceVariant}
                    />
                    <Text variant="titleMedium">No events yet</Text>
                    <Text variant="bodySmall" style={{ textAlign: "center", marginTop: spacing.xs }}>
                        Events you create or RSVP to will appear here.
                    </Text>
                </View>
            ) : (
                <SectionList
                    sections={sections}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={{ paddingHorizontal: spacing.sm, paddingBottom: spacing.xl }}
                    stickySectionHeadersEnabled={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={isFetching}
                            onRefresh={refetch}
                            tintColor={theme.colors.primary}
                            colors={[theme.colors.primary]}
                        />
                    }
                    renderSectionHeader={({ section }) => (
                        <View style={styles.sectionLabel}>
                            <Text
                                variant="labelSmall"
                                style={[styles.sectionLabelText, { color: theme.colors.onSurfaceVariant }]}
                            >
                                {section.title}
                            </Text>
                        </View>
                    )}
                    renderItem={({ item }) => (
                        <EventCard
                            title={item.title}
                            when={item.when}
                            where={item.where}
                            peopleGoing={item.peopleGoing}
                            coverImageUrl={item.coverImageUrl}
                            featured={false}
                            onPress={() => router.push(`/events/${item.id}`)}
                        />
                    )}
                />
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingRight: spacing.sm,
        paddingTop: spacing.sm,
    },
    backBtn: {
        margin: 0,
    },
    title: {
        fontWeight: "700",
        paddingHorizontal: spacing.xs,
    },
    sectionLabel: {
        paddingHorizontal: spacing.xs,
        paddingTop: spacing.lg,
        paddingBottom: spacing.sm,
    },
    sectionLabelText: {
        fontWeight: "700",
        letterSpacing: 1,
    },
});
