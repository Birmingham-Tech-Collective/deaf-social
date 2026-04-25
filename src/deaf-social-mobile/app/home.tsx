import { useLocalSearchParams, router } from "expo-router";
import { useContext, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, SafeAreaView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Appbar, Avatar, Button, Modal, Portal, Switch, Text, TextInput, useTheme } from "react-native-paper";
import { clearTokens, getValidAccessToken } from "@/auth/auth";
import { fetchMe, MeResponse } from "@/api/me";
import { EventCard } from "@/components/EventCard";
import { SideMenu } from "@/components/SideMenu";
import { RestrictedAccessView } from "@/components/RestrictedAccessView";
import { ThemeContext } from "@/app/_layout";
import { EventDto, searchEvents } from "@/api/events";
import { useQuery } from "@tanstack/react-query";
import { useFeatureFlag } from "@/contexts/FeatureFlagsContext";
import { FeatureFlags } from "@/constants/featureFlags";
import { mapEvent, filterEventsByLocation, EventListItem } from "@/utils/eventFormatting";
import { parseDateInput } from "@/utils/dateTime";
import { validateDateRange } from "@/utils/validation";
import { commonStyles } from "@/styles/common";
import { spacing } from "@/styles/spacing";

type Filters = {
    searchText: string;
    locationText: string;
    startAfterText: string;
    startBeforeText: string;
    viewPastEvents: boolean;
    onlyMyEvents: boolean;
};

const defaultFilters: Filters = {
    searchText: "",
    locationText: "",
    startAfterText: "",
    startBeforeText: "",
    viewPastEvents: false,
    onlyMyEvents: false,
};

export default function Home() {
    const { mode } = useLocalSearchParams<{ mode?: string }>();
    const [me, setMe] = useState<MeResponse | null>(null);
    const [isMeLoaded, setIsMeLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const [filterOpen, setFilterOpen] = useState(false);
    const [filterError, setFilterError] = useState<string | null>(null);

    // filters drives the query — only updated when the user presses Apply
    const [filters, setFilters] = useState<Filters>(defaultFilters);
    // draft is bound to the form inputs — discarded on Cancel
    const [draft, setDraft] = useState<Filters>(defaultFilters);

    const { width } = useWindowDimensions();
    const isWide = width >= 900;
    const numColumns = isWide ? 3 : 1;
    const { isDark, toggleTheme } = useContext(ThemeContext);
    const theme = useTheme();
    const isApplicationAccessEnabled = useFeatureFlag(FeatureFlags.ApplicationAccess);
    const isCreateEventEnabled = useFeatureFlag(FeatureFlags.CreateEvent);

    useEffect(() => {
        (async () => {
            try {
                const accessToken = await getValidAccessToken();
                if (!accessToken) {
                    setMe(null);
                    setIsMeLoaded(true);
                    return;
                }

                try {
                    const data = await fetchMe();
                    setMe(data);
                    setIsMeLoaded(true);
                } catch (e: any) {
                    console.log("Error loading /me", e);
                    setMe(null);
                    setIsMeLoaded(true);
                    if (mode === "auth" || filters.onlyMyEvents) {
                        setError(e?.message ?? "Failed to load /me");
                    }
                }
            } finally {
                setIsMeLoaded(true);
            }
        })();
    }, [mode, filters.onlyMyEvents]);

    const displayName = me?.name ?? me?.email ?? "Guest";
    const isAuthenticated = !!me && isMeLoaded;

    const openFilter = () => {
        setDraft(filters);
        setFilterError(null);
        setFilterOpen(true);
    };

    const cancelFilter = () => {
        setDraft(filters);
        setFilterOpen(false);
    };

    const applyFilters = () => {
        const { error, parsedStart, parsedEnd } = validateDateRange(
            draft.startAfterText,
            draft.startBeforeText,
            (value) => {
                const date = parseDateInput(value);
                return date ? date.toISOString() : null;
            }
        );

        if (error) {
            setFilterError(error);
            return;
        }

        setFilters(draft);
        setFilterOpen(false);
    };

    const {
        data: events = [],
        isLoading: isLoadingEvents,
        isFetching: isFetchingEvents,
        refetch: refetchEvents,
        error: eventsError,
    } = useQuery<EventListItem[], Error>({
        queryKey: ["events", filters],
        queryFn: async () => {
            const parsedStartAfter = parseDateInput(filters.startAfterText);
            const parsedStartBefore = parseDateInput(filters.startBeforeText);
            const effectiveStartAfter =
                filters.viewPastEvents || parsedStartAfter ? parsedStartAfter?.toISOString() : new Date().toISOString();

            const response = await searchEvents({
                searchText: filters.searchText.trim() || null,
                startAfter: effectiveStartAfter ?? null,
                startBefore: parsedStartBefore?.toISOString() ?? null,
                onlyMyEvents: filters.onlyMyEvents,
            });

            let items = (response?.events ?? []).map(mapEvent);
            items = filterEventsByLocation(items, filters.locationText);
            return items;
        },
    });

    // Show loading while checking authentication
    if (!isMeLoaded) {
        return (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.background }}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    // Only check ApplicationAccess for authenticated users
    if (isAuthenticated && !isApplicationAccessEnabled) {
        return (
            <View style={{ flex: 1, flexDirection: "row" }}>
                <RestrictedAccessView
                    showMenu={true}
                    onMenuPress={() => setMenuOpen(!menuOpen)}
                />
                <SideMenu
                    inline={isWide}
                    visible={menuOpen}
                    userName={displayName}
                    onDismiss={() => setMenuOpen(false)}
                    isDark={isDark}
                    onToggleTheme={toggleTheme}
                    onSignOut={
                        isAuthenticated
                            ? async () => {
                                  await clearTokens();
                                  router.replace("/");
                              }
                            : undefined
                    }
                />
            </View>
        );
    }

    return (
        <SafeAreaView style={[commonStyles.safe, { backgroundColor: theme.colors.background }]}>
            <Appbar.Header>
                <Appbar.Action icon="menu" onPress={() => setMenuOpen(!menuOpen)} />
                <Appbar.Content title="Events" subtitle="Find your next meetup" />
                {isAuthenticated && isCreateEventEnabled && (
                    <Appbar.Action icon="plus" onPress={() => router.push("/create-event")} />
                )}
                <Appbar.Action icon="filter-variant" onPress={openFilter} />
            </Appbar.Header>

            <View style={styles.body}>
                <SideMenu
                    inline={isWide}
                    visible={menuOpen}
                    userName={displayName}
                    onDismiss={() => setMenuOpen(false)}
                    isDark={isDark}
                    onToggleTheme={toggleTheme}
                    onCreateEvent={
                        isAuthenticated && isCreateEventEnabled
                            ? () => {
                                  setMenuOpen(false);
                                  router.push("/create-event");
                              }
                            : undefined
                    }
                    onSignOut={
                        isAuthenticated
                            ? async () => {
                                  await clearTokens();
                                  router.replace("/");
                              }
                            : undefined
                    }
                />

                <View style={commonStyles.container}>
                    {error && <Text style={[commonStyles.errorText, { color: theme.colors.secondary }]}>{error}</Text>}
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
                            key={String(numColumns)}
                            data={events}
                            keyExtractor={(item) => item.id}
                            numColumns={numColumns}
                            columnWrapperStyle={numColumns > 1 ? { gap: spacing.md } : undefined}
                            contentContainerStyle={
                                events.length === 0 ? { flexGrow: 1 } : {}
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
                            renderItem={({ item }) => (
                                <EventCard
                                    title={item.title}
                                    when={item.when}
                                    where={item.where}
                                    peopleGoing={item.peopleGoing}
                                    coverImageUrl={item.coverImageUrl}
                                    onPress={() => router.push(`/events/${item.id}`)}
                                    style={numColumns > 1 ? { flex: 1 } : undefined}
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

            <Portal>
                <Modal
                    visible={filterOpen}
                    onDismiss={cancelFilter}
                    contentContainerStyle={[commonStyles.modal, { backgroundColor: theme.colors.surface }]}
                >
                    <Text variant="titleLarge">Filters</Text>
                    {filterError && (
                        <Text style={{ color: theme.colors.error }}>{filterError}</Text>
                    )}

                    <TextInput
                        label="Name"
                        mode="outlined"
                        value={draft.searchText}
                        onChangeText={(v) => setDraft((prev) => ({ ...prev, searchText: v }))}
                        placeholder="Search by event name"
                    />

                    <TextInput
                        label="Location"
                        mode="outlined"
                        value={draft.locationText}
                        onChangeText={(v) => setDraft((prev) => ({ ...prev, locationText: v }))}
                        placeholder="Search by location name"
                    />

                    <TextInput
                        label="Start date/time (ISO)"
                        mode="outlined"
                        value={draft.startAfterText}
                        onChangeText={(v) => setDraft((prev) => ({ ...prev, startAfterText: v }))}
                        placeholder="2026-02-10T18:30"
                    />

                    <TextInput
                        label="End date/time (ISO)"
                        mode="outlined"
                        value={draft.startBeforeText}
                        onChangeText={(v) => setDraft((prev) => ({ ...prev, startBeforeText: v }))}
                        placeholder="2026-02-12T18:30"
                    />

                    <View style={commonStyles.row}>
                        <Text variant="bodyMedium">View past events</Text>
                        <Switch
                            value={draft.viewPastEvents}
                            onValueChange={(v) => setDraft((prev) => ({ ...prev, viewPastEvents: v }))}
                        />
                    </View>

                    <View style={commonStyles.row}>
                        <Text variant="bodyMedium">Only my events</Text>
                        <Switch
                            value={draft.onlyMyEvents}
                            onValueChange={(v) => setDraft((prev) => ({ ...prev, onlyMyEvents: v }))}
                        />
                    </View>

                    <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: spacing.md }}>
                        <Button mode="text" onPress={cancelFilter}>
                            Cancel
                        </Button>
                        <Button mode="contained" onPress={applyFilters}>
                            Apply
                        </Button>
                    </View>
                </Modal>
            </Portal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    body: {
        flex: 1,
        flexDirection: "row",
    },
});
