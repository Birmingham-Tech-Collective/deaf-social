import { router } from "expo-router";
import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar, IconButton, Text, useTheme } from "react-native-paper";
import { useQueryClient } from "@tanstack/react-query";
import { clearTokens } from "@/auth/auth";
import { EventGrid } from "@/components/EventGrid";
import { SideMenu } from "@/components/SideMenu";
import { ThemeContext } from "@/app/_layout";
import { commonStyles } from "@/styles/common";
import { spacing } from "@/styles/spacing";
import { useAuthMe } from "@/hooks/useAuthMe";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useSearchEvents } from "@/hooks/useSearchEvents";
import { useUnviewedUpdates } from "@/hooks/useUnviewedUpdates";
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
    const { isDark, toggleTheme } = useContext(ThemeContext);
    const theme = useTheme();
    const { isMeLoaded, isAuthenticated, displayName } = useAuthMe();
    const { isWide, numColumns } = useResponsiveLayout();
    const queryClient = useQueryClient();

    const [menuOpen, setMenuOpen] = useState(false);
    const onMenuToggle = useCallback(() => setMenuOpen((v) => !v), []);

    const handleSignOut = useCallback(async () => {
        await clearTokens(queryClient);
        router.replace("/");
    }, [queryClient]);

    useEffect(() => {
        if (isMeLoaded && !isAuthenticated) {
            router.replace("/");
        }
    }, [isMeLoaded, isAuthenticated]);

    const { data: events = [], isLoading, isFetching, refetch } = useSearchEvents(MY_EVENTS_FILTERS);
    const unviewedUpdateIds = useUnviewedUpdates(events);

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
            <View style={styles.body}>
                <SideMenu
                    inline={isWide}
                    visible={menuOpen}
                    userName={displayName}
                    onDismiss={onMenuToggle}
                    isDark={isDark}
                    onToggleTheme={toggleTheme}
                    onEvents={() => router.push("/home")}
                    onMyEvents={() => {}}
                    onCreateEvent={() => router.push("/create-event")}
                    onSignOut={isAuthenticated ? handleSignOut : undefined}
                    onSignIn={!isAuthenticated ? () => router.replace("/") : undefined}
                />
                <View style={styles.content}>
            <View style={styles.header}>
                <IconButton icon="menu" onPress={onMenuToggle} style={styles.menuBtn} />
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
                <ScrollView
                    contentContainerStyle={{ paddingHorizontal: spacing.sm, paddingBottom: spacing.xl }}
                    refreshControl={
                        <RefreshControl
                            refreshing={isFetching}
                            onRefresh={refetch}
                            tintColor={theme.colors.primary}
                            colors={[theme.colors.primary]}
                        />
                    }
                >
                    {sections.map((section) => (
                        <View key={section.title}>
                            <View style={styles.sectionLabel}>
                                <Text
                                    variant="labelSmall"
                                    style={[styles.sectionLabelText, { color: theme.colors.onSurfaceVariant }]}
                                >
                                    {section.title}
                                </Text>
                            </View>
                            <EventGrid
                                events={section.data}
                                numColumns={numColumns}
                                unviewedUpdateIds={unviewedUpdateIds}
                            />
                        </View>
                    ))}
                </ScrollView>
            )}
                </View>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    body: {
        flex: 1,
        flexDirection: "row",
    },
    content: {
        flex: 1,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingRight: spacing.sm,
        paddingTop: spacing.sm,
    },
    menuBtn: {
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
