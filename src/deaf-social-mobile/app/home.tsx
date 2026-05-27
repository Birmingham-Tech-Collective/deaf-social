import { router } from "expo-router";
import { useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar, IconButton, Text, useTheme } from "react-native-paper";
import { useQueryClient } from "@tanstack/react-query";
import { clearTokens } from "@/auth/auth";
import { EventCard } from "@/components/EventCard";
import { SideMenu } from "@/components/SideMenu";
import { RestrictedAccessView } from "@/components/RestrictedAccessView";
import { EventFilterModal } from "@/components/EventFilterModal";
import { ThemeContext } from "@/app/_layout";
import { useFeatureFlag } from "@/contexts/FeatureFlagsContext";
import { FeatureFlags } from "@/constants/featureFlags";
import { commonStyles } from "@/styles/common";
import { spacing } from "@/styles/spacing";
import { useAuthMe } from "@/hooks/useAuthMe";
import { useEventFilters } from "@/hooks/useEventFilters";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useSearchEvents } from "@/hooks/useSearchEvents";
import { useInvalidateFeatureFlags } from "@/hooks/useFeatureFlagsQuery";

export default function Home() {
    const { isDark, toggleTheme } = useContext(ThemeContext);
    const theme = useTheme();

    // Auth
    const { me, isMeLoaded, isAuthenticated, error: authError, displayName } = useAuthMe();

    // Invalidate feature flags and event queries when auth state changes
    const invalidateFeatureFlags = useInvalidateFeatureFlags();
    const queryClient = useQueryClient();
    useEffect(() => {
        if (isMeLoaded) {
            invalidateFeatureFlags();
            queryClient.invalidateQueries({ queryKey: ["events"] });
            queryClient.invalidateQueries({ queryKey: ["event"] });
        }
    }, [isMeLoaded, isAuthenticated, invalidateFeatureFlags, queryClient]);

    // UI
    const { isWide, numColumns } = useResponsiveLayout();
    const isApplicationAccessEnabled = useFeatureFlag(FeatureFlags.ApplicationAccess);
    const isCreateEventEnabled = useFeatureFlag(FeatureFlags.CreateEvent);

    // Menu
    const [menuOpen, setMenuOpen] = useState(false);
    const onMenuToggle = useCallback(() => setMenuOpen((v) => !v), []);

    // Filters & Search
    const { filters, draft, setDraft, filterError, filterOpen, openFilter, cancelFilter, applyFilters } =
        useEventFilters();
    const {
        data: events = [],
        isLoading: isLoadingEvents,
        isFetching: isFetchingEvents,
        refetch: refetchEvents,
        error: eventsError,
    } = useSearchEvents(filters);

    const handleSignOut = useCallback(async () => {
        await clearTokens(queryClient);
        router.replace("/");
    }, [queryClient]);

    const handleSignIn = useCallback(() => {
        router.replace("/");
    }, []);

    const handleCreateEvent = useCallback(() => {
        router.push("/create-event");
    }, []);

    const handleMyEvents = useCallback(() => {
        router.push("/my-events");
    }, []);

    // Loading state
    if (!isMeLoaded) {
        return (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.background }}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    // Restricted access
    if (isAuthenticated && !isApplicationAccessEnabled) {
        return (
            <View style={{ flex: 1, flexDirection: "row" }}>
                <RestrictedAccessView showMenu={true} onMenuPress={onMenuToggle} />
                <SideMenu
                    inline={isWide}
                    visible={menuOpen}
                    userName={displayName}
                    onDismiss={onMenuToggle}
                    isDark={isDark}
                    onToggleTheme={toggleTheme}
                    onMyEvents={handleMyEvents}
                    onSignOut={handleSignOut}
                />
            </View>
        );
    }

    const headerPrefix = (() => {
        const preset = filters.datePreset;
        const city = filters.city;
        if (preset === "today" && city) return `Today in`;
        if (preset === "today") return "Events";
        if (preset === "this_week" && city) return "This week in";
        if (preset === "this_week") return "Events";
        if (preset === "next_week" && city) return "Next week in";
        if (preset === "next_week") return "Events";
        if (city) return "Events in";
        return "Find your next";
    })();

    const headerTitle = (() => {
        const preset = filters.datePreset;
        const city = filters.city;
        if (city) return city;
        if (preset === "today") return "Today";
        if (preset === "this_week") return "This week";
        if (preset === "next_week") return "Next week";
        return "Meetup";
    })();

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
                    onCreateEvent={isAuthenticated && isCreateEventEnabled ? handleCreateEvent : undefined}
                    onMyEvents={isAuthenticated ? handleMyEvents : undefined}
                    onSignOut={isAuthenticated ? handleSignOut : undefined}
                    onSignIn={!isAuthenticated ? handleSignIn : undefined}
                />

                <View style={styles.content}>
                    <View style={styles.headerTop}>
                        <IconButton icon="menu" onPress={onMenuToggle} style={styles.menuBtn} />
                        <View style={styles.headerTitle}>
                            <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                                {headerPrefix}
                            </Text>
                            <Text variant="headlineSmall" style={[styles.headerTitleText, { color: theme.colors.onBackground }]}>
                                {headerTitle}
                            </Text>
                        </View>
                        <View style={styles.headerActions}>
                            <IconButton icon="magnify" onPress={openFilter} />
                            {isAuthenticated && isCreateEventEnabled && (
                                <IconButton
                                    icon="plus"
                                    mode="contained"
                                    containerColor={theme.colors.primary}
                                    iconColor={theme.colors.onPrimary}
                                    onPress={handleCreateEvent}
                                />
                            )}
                        </View>
                    </View>

                    {authError && (
                        <Text style={[commonStyles.errorText, { color: theme.colors.secondary }]}>{authError}</Text>
                    )}
                    {eventsError && (
                        <Text style={[commonStyles.errorText, { color: theme.colors.secondary }]}>
                            {eventsError instanceof Error ? eventsError.message : "Failed to load events"}
                        </Text>
                    )}

                    {isLoadingEvents ? (
                        <View style={commonStyles.centerContainer}>
                            <Text variant="titleMedium">Loading events...</Text>
                            <Text variant="bodySmall">Hang tight for a moment.</Text>
                        </View>
                    ) : (
                        <FlatList
                            style={{ flex: 1 }}
                            key={String(numColumns)}
                            data={events}
                            keyExtractor={(item) => item.id}
                            numColumns={numColumns}
                            columnWrapperStyle={numColumns > 1 ? { gap: spacing.md } : undefined}
                            contentContainerStyle={
                                events.length === 0
                                    ? { flexGrow: 1, paddingHorizontal: spacing.sm }
                                    : { paddingHorizontal: spacing.sm, paddingBottom: spacing.xl }
                            }
                            ListEmptyComponent={
                                <View style={commonStyles.centerContainer}>
                                    <Avatar.Icon
                                        size={80}
                                        icon="calendar-blank-outline"
                                        style={{ backgroundColor: theme.colors.surfaceVariant }}
                                        color={theme.colors.onSurfaceVariant}
                                    />
                                    <Text variant="titleMedium">No events found</Text>
                                    <Text variant="bodySmall">
                                        Try adjusting your filters or check back later.
                                    </Text>
                                </View>
                            }
                            renderItem={({ item, index }) => (
                                <>
                                    {/* "Featured this week" label above the first event */}
                                    {index === 0 && numColumns === 1 && (
                                        <View style={styles.sectionLabel}>
                                            <View style={[styles.sectionDot, { backgroundColor: theme.colors.secondary }]} />
                                            <Text variant="labelSmall" style={[styles.sectionLabelText, { color: theme.colors.onSurfaceVariant }]}>
                                                FEATURED THIS WEEK
                                            </Text>
                                        </View>
                                    )}
                                    {/* "More upcoming" label above the second event */}
                                    {index === 1 && numColumns === 1 && (
                                        <View style={[styles.sectionLabel, { marginTop: spacing.xs }]}>
                                            <Text variant="labelSmall" style={[styles.sectionLabelText, { color: theme.colors.onSurfaceVariant }]}>
                                                MORE UPCOMING
                                            </Text>
                                        </View>
                                    )}
                                    <EventCard
                                        title={item.title}
                                        when={item.when}
                                        where={item.where}
                                        peopleGoing={item.peopleGoing}
                                        coverImageUrl={item.coverImageUrl}
                                        featured={index === 0 && numColumns === 1}
                                        onPress={() => router.push(`/events/${item.id}`)}
                                        style={{ flex: 1 }}
                                    />
                                </>
                            )}
                            refreshControl={
                                <RefreshControl
                                    refreshing={isFetchingEvents}
                                    onRefresh={() => refetchEvents()}
                                    tintColor={theme.colors.primary}
                                    colors={[theme.colors.primary]}
                                />
                            }
                        />
                    )}
                </View>
            </View>

            <EventFilterModal
                visible={filterOpen}
                draft={draft}
                onDraftChange={setDraft}
                error={filterError}
                onApply={applyFilters}
                onCancel={cancelFilter}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    content: {
        flex: 1,
    },
    headerTop: {
        flexDirection: "row",
        alignItems: "center",
        paddingRight: spacing.sm,
        paddingTop: spacing.sm,
    },
    menuBtn: {
        margin: 0,
    },
    headerTitle: {
        flex: 1,
        paddingHorizontal: spacing.xs,
    },
    headerTitleText: {
        fontWeight: "700",
    },
    headerActions: {
        flexDirection: "row",
        alignItems: "center",
    },
    body: {
        flex: 1,
        flexDirection: "row",
    },
    sectionLabel: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: spacing.xs,
        paddingTop: spacing.md,
        paddingBottom: spacing.sm,
    },
    sectionDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    sectionLabelText: {
        fontWeight: "700",
        letterSpacing: 1,
    },
});
