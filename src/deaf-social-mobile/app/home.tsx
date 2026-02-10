import { useLocalSearchParams, router } from "expo-router";
import { useContext, useEffect, useState } from "react";
import { FlatList, RefreshControl, SafeAreaView, StyleSheet, View } from "react-native";
import { Appbar, Text, useTheme } from "react-native-paper";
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
    const { isDark, toggleTheme } = useContext(ThemeContext);
    const theme = useTheme();

    useEffect(() => {
        (async () => {
            if (mode !== "auth") return;

            const accessToken = await getValidAccessToken();
            if (!accessToken) {
                setError("Session expired. Please sign in again.");
                return;
            }

            try {
                const data = await fetchMe(accessToken);
                setMe(data);
            } catch (e: any) {
                console.log("Error getting access token", e);
                setError(e?.message ?? "Failed to load /me");
            }
        })();
    }, [mode]);

    const displayName = me?.name ?? me?.email ?? "Guest";

    type EventListItem = {
        id: string;
        title: string;
        when: string;
        where: string;
        peopleGoing: number;
    };

    const mapEvent = (evt: EventDto): EventListItem => ({
        id: evt.id,
        title: evt.title,
        when: new Date(evt.startAtUtc).toLocaleString(),
        where: evt.location?.locationName ?? "TBA",
        peopleGoing: evt.guestCount,
    });

    const {
        data: events = [],
        isLoading: isLoadingEvents,
        isFetching: isFetchingEvents,
        refetch: refetchEvents,
        error: eventsError,
    } = useQuery<EventListItem[], Error>({
        queryKey: ["events"],
        queryFn: async () => {
            const response = await searchEvents();
            return (response?.events ?? []).map(mapEvent);
        },
    });

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
            <Appbar.Header>
                <Appbar.Action icon="menu" onPress={() => setMenuOpen(true)} />
                <Appbar.Content title="Events" subtitle="Find your next meetup" />
                <Appbar.Action icon="plus" onPress={() => router.push("/create-event")} />
                <Appbar.Action icon="filter-variant" onPress={() => {}} />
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
});
