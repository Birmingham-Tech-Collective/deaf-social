import { router } from "expo-router";
import { useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, SafeAreaView, StyleSheet, View } from "react-native";
import { Appbar, Avatar, Text, useTheme } from "react-native-paper";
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
            // Invalidate event queries so they refetch with updated auth state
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

    // Loading state
    if (!isMeLoaded) {
        return (
            <View
                style={{
                    flex: 1,
                    justifyContent: "center",
                    alignItems: "center",
                    backgroundColor: theme.colors.background,
                }}
            >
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
                    onSignOut={handleSignOut}
                />
            </View>
        );
    }

    return (
        <SafeAreaView style={[commonStyles.safe, { backgroundColor: theme.colors.background }]}>
            <Appbar.Header>
                <Appbar.Action icon="menu" onPress={onMenuToggle} />
                <Appbar.Content title="Events" subtitle="Find your next meetup" />
                {isAuthenticated && isCreateEventEnabled && (
                    <Appbar.Action icon="plus" onPress={handleCreateEvent} />
                )}
                <Appbar.Action icon="filter-variant" onPress={openFilter} />
            </Appbar.Header>

            <View style={styles.body}>
                <SideMenu
                    inline={isWide}
                    visible={menuOpen}
                    userName={displayName}
                    onDismiss={onMenuToggle}
                    isDark={isDark}
                    onToggleTheme={toggleTheme}
                    onCreateEvent={isAuthenticated && isCreateEventEnabled ? handleCreateEvent : undefined}
                    onSignOut={isAuthenticated ? handleSignOut : undefined}
                    onSignIn={!isAuthenticated ? handleSignIn : undefined}
                />

                <View style={[commonStyles.container, { flex: 1 }]}>
                    {authError && (
                        <Text style={[commonStyles.errorText, { color: theme.colors.secondary }]}>
                            {authError}
                        </Text>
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
                            contentContainerStyle={events.length === 0 ? { flexGrow: 1, paddingHorizontal: spacing.sm } : { paddingHorizontal: spacing.sm }}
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
                            renderItem={({ item }) => (
                                <EventCard
                                    title={item.title}
                                    when={item.when}
                                    where={item.where}
                                    peopleGoing={item.peopleGoing}
                                    coverImageUrl={item.coverImageUrl}
                                    onPress={() => router.push(`/events/${item.id}`)}
                                    style={{ flex: 1 }}
                                />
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
    body: {
        flex: 1,
        flexDirection: "row",
    },
});
