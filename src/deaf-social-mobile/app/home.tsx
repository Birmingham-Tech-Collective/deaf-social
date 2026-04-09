import { useLocalSearchParams, router } from "expo-router";
import { useContext, useEffect, useState } from "react";
import { FlatList, RefreshControl, SafeAreaView, StyleSheet, View } from "react-native";
import { Appbar, Button, Modal, Portal, Switch, Text, TextInput, useTheme } from "react-native-paper";
import { clearTokens, getValidAccessToken } from "@/auth/auth";
import { fetchMe, MeResponse } from "@/api/me";
import { EventCard } from "@/components/EventCard";
import { SideMenu } from "@/components/SideMenu";
import { ThemeContext } from "@/app/_layout";
import { EventDto, searchEvents } from "@/api/events";
import { useQuery } from "@tanstack/react-query";

export default function Home() {
    const { mode } = useLocalSearchParams<{ mode?: string }>();
    const [me, setMe] = useState<MeResponse | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const [filterOpen, setFilterOpen] = useState(false);
    const [filterError, setFilterError] = useState<string | null>(null);
    const [searchText, setSearchText] = useState("");
    const [locationText, setLocationText] = useState("");
    const [startAfterText, setStartAfterText] = useState("");
    const [startBeforeText, setStartBeforeText] = useState("");
    const [viewPastEvents, setViewPastEvents] = useState(false);
    const [onlyMyEvents, setOnlyMyEvents] = useState(false);
    const { isDark, toggleTheme } = useContext(ThemeContext);
    const theme = useTheme();

    useEffect(() => {
        (async () => {
            const accessToken = await getValidAccessToken();
            if (!accessToken) {
                return;
            }

            try {
                const data = await fetchMe();
                setMe(data);
            } catch (e: any) {
                console.log("Error loading /me", e);
                if (mode === "auth" || onlyMyEvents) {
                    setError(e?.message ?? "Failed to load /me");
                }
            }
        })();
    }, [mode, onlyMyEvents]);

    const displayName = me?.name ?? me?.email ?? "Guest";

    type EventListItem = {
        id: string;
        title: string;
        when: string;
        where: string;
        peopleGoing: number;
        coverImageUrl?: string | null;
    };

    const mapEvent = (evt: EventDto): EventListItem => ({
        id: evt.id,
        title: evt.title,
        when: new Date(evt.startAtUtc).toLocaleString(),
        where: evt.location?.locationName ?? "TBA",
        peopleGoing: evt.guestCount,
        coverImageUrl: evt.coverImageUrl ?? null,
    });

    const parseDateInput = (value: string) => {
        if (!value.trim()) return null;
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return null;
        return date.toISOString();
    };

    const applyFilters = () => {
        const parsedStartAfter = parseDateInput(startAfterText);
        const parsedStartBefore = parseDateInput(startBeforeText);

        if (startAfterText.trim() && !parsedStartAfter) {
            setFilterError("Start date is invalid. Use ISO format e.g. 2026-02-10T18:30");
            return;
        }
        if (startBeforeText.trim() && !parsedStartBefore) {
            setFilterError("End date is invalid. Use ISO format e.g. 2026-02-10T18:30");
            return;
        }
        if (parsedStartAfter && parsedStartBefore && parsedStartAfter > parsedStartBefore) {
            setFilterError("Start date must be before end date.");
            return;
        }

        setFilterError(null);
        setFilterOpen(false);
        refetchEvents();
    };

    const {
        data: events = [],
        isLoading: isLoadingEvents,
        isFetching: isFetchingEvents,
        refetch: refetchEvents,
        error: eventsError,
    } = useQuery<EventListItem[], Error>({
        queryKey: ["events", searchText, locationText, startAfterText, startBeforeText, viewPastEvents, onlyMyEvents],
        queryFn: async () => {
            const parsedStartAfter = parseDateInput(startAfterText);
            const parsedStartBefore = parseDateInput(startBeforeText);
            const effectiveStartAfter =
                viewPastEvents || parsedStartAfter ? parsedStartAfter : new Date().toISOString();

            const response = await searchEvents({
                searchText: searchText.trim() || null,
                startAfter: effectiveStartAfter ?? null,
                startBefore: parsedStartBefore ?? null,
                onlyMyEvents,
            });

            let items = (response?.events ?? []).map(mapEvent);
            const locationQuery = locationText.trim().toLowerCase();
            if (locationQuery) {
                items = items.filter((item) => item.where.toLowerCase().includes(locationQuery));
            }
            return items;
        },
    });

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
            <Appbar.Header>
                <Appbar.Action icon="menu" onPress={() => setMenuOpen(true)} />
                <Appbar.Content title="Events" subtitle="Find your next meetup" />
                <Appbar.Action icon="plus" onPress={() => router.push("/create-event")} />
                <Appbar.Action icon="filter-variant" onPress={() => setFilterOpen(true)} />
            </Appbar.Header>

            <View style={styles.container}>
                {error && <Text style={[styles.errorText, { color: theme.colors.secondary }]}>{error}</Text>}
                {eventsError && (
                    <Text style={[styles.errorText, { color: theme.colors.secondary }]}>
                        {eventsError instanceof Error ? eventsError.message : "Failed to load events"}
                    </Text>
                )}

                {isLoadingEvents ? (
                    <View style={styles.loadingState}>
                        <Text variant="titleMedium">Loading events...</Text>
                        <Text variant="bodySmall">Hang tight for a moment.</Text>
                    </View>
                ) : (
                    <FlatList
                        data={events}
                        keyExtractor={(item) => item.id}
                        contentContainerStyle={[
                            styles.listContent,
                            events.length === 0 && styles.listEmpty,
                        ]}
                        ListEmptyComponent={
                            <View style={styles.emptyState}>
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

            <SideMenu
                visible={menuOpen}
                userName={displayName}
                onDismiss={() => setMenuOpen(false)}
                isDark={isDark}
                onToggleTheme={toggleTheme}
                onCreateEvent={() => {
                    setMenuOpen(false);
                    router.push("/create-event");
                }}
                onSignOut={
                    mode === "auth"
                        ? async () => {
                              await clearTokens();
                              router.replace("/");
                          }
                        : undefined
                }
            />

            <Portal>
                <Modal
                    visible={filterOpen}
                    onDismiss={() => setFilterOpen(false)}
                    contentContainerStyle={[styles.filterModal, { backgroundColor: theme.colors.surface }]}
                >
                    <Text variant="titleLarge">Filters</Text>
                    {filterError && (
                        <Text style={{ color: theme.colors.error }}>{filterError}</Text>
                    )}

                    <TextInput
                        label="Name"
                        mode="outlined"
                        value={searchText}
                        onChangeText={setSearchText}
                        placeholder="Search by event name"
                    />

                    <TextInput
                        label="Location"
                        mode="outlined"
                        value={locationText}
                        onChangeText={setLocationText}
                        placeholder="Search by location name"
                    />

                    <TextInput
                        label="Start date/time (ISO)"
                        mode="outlined"
                        value={startAfterText}
                        onChangeText={setStartAfterText}
                        placeholder="2026-02-10T18:30"
                    />

                    <TextInput
                        label="End date/time (ISO)"
                        mode="outlined"
                        value={startBeforeText}
                        onChangeText={setStartBeforeText}
                        placeholder="2026-02-12T18:30"
                    />

                    <View style={styles.toggleRow}>
                        <Text variant="bodyMedium">View past events</Text>
                        <Switch value={viewPastEvents} onValueChange={setViewPastEvents} />
                    </View>

                    <View style={styles.toggleRow}>
                        <Text variant="bodyMedium">Only my events</Text>
                        <Switch value={onlyMyEvents} onValueChange={setOnlyMyEvents} />
                    </View>

                    <View style={styles.filterActions}>
                        <Button mode="text" onPress={() => setFilterOpen(false)}>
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
    safe: {
        flex: 1,
    },
    container: {
        flex: 1,
        padding: 16,
        gap: 12,
    },
    listContent: {
        paddingBottom: 12,
    },
    listEmpty: {
        flexGrow: 1,
    },
    emptyState: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 40,
        gap: 6,
    },
    loadingState: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 40,
        gap: 6,
    },
    errorText: {},
    filterModal: {
        margin: 16,
        padding: 16,
        borderRadius: 16,
        gap: 12,
    },
    toggleRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    filterActions: {
        flexDirection: "row",
        justifyContent: "flex-end",
        gap: 12,
    },
});
