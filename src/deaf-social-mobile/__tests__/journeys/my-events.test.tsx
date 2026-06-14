/**
 * My Events Journey
 *
 * Exercises app/my-events.tsx across four scenarios:
 *   • Unauthenticated — redirected to / without rendering the list (auth guard)
 *   • Authenticated, no events — shows "No events yet" empty state
 *   • Authenticated, upcoming events only — UPCOMING section visible, PAST absent
 *   • Authenticated, past + upcoming events — both sections rendered
 *
 * Auth guard regression: if isMeLoaded is true but isAuthenticated is false,
 * the screen must call router.replace("/") rather than render a page that
 * would briefly flash before redirect.
 *
 * Section split regression: the component splits events by startAtUtc relative
 * to now() — events in the future land in UPCOMING, events in the past land
 * in PAST.  This test pins both branches so a change to the split logic is caught.
 */

import React from "react";
import { screen, waitFor } from "@testing-library/react-native";
import { http, HttpResponse } from "msw";
import { server } from "../setup/server";
import { BASE } from "../setup/handlers";
import { renderWithProviders } from "../utils/renderWithProviders";
import { eventFixture, meFixture } from "../utils/fixtures";
import type { EventDto } from "@/api/events";
import MyEvents from "@/app/my-events";

// ─── Module mocks ─────────────────────────────────────────────────────────────

// apiFetch calls getValidAccessToken() for auth:"required" requests.
// MY_EVENTS_FILTERS has onlyMyEvents: true, which sets auth:"required" in
// searchEvents() — so every authenticated render needs a token mock.
jest.mock("@/auth/auth", () => ({
    getValidAccessToken: jest.fn(() => Promise.resolve(null)),
    addTokenChangeListener: jest.fn(() => () => {}),
    clearTokens: jest.fn(() => Promise.resolve()),
    saveTokens: jest.fn(() => Promise.resolve()),
    setSessionAccessToken: jest.fn(),
    exchangeCodeForTokens: jest.fn(() => Promise.resolve()),
    getAuthConfig: jest.fn(),
    nowSeconds: jest.fn(() => Math.floor(Date.now() / 1000)),
    isTokenValid: jest.fn(() => false),
}));

jest.mock("expo-router", () => ({
    router: {
        replace: jest.fn(),
        push: jest.fn(),
        back: jest.fn(),
        canGoBack: jest.fn(() => true),
    },
    useRouter: jest.fn(),
    Stack: { Screen: () => null },
}));

// Control auth state directly — auth logic is tested separately in auth tests.
jest.mock("@/hooks/useAuthMe", () => ({
    useAuthMe: jest.fn(),
}));

// Prevent the invalidation hook from triggering real queries.
jest.mock("@/hooks/useFeatureFlagsQuery", () => ({
    useFeatureFlagsQuery: jest.fn(() => ({ data: {}, isLoading: false, error: null })),
    useInvalidateFeatureFlags: jest.fn(() => jest.fn()),
}));

// ─── Typed mock helpers ───────────────────────────────────────────────────────

import { useAuthMe } from "@/hooks/useAuthMe";

const mockUseAuthMe = useAuthMe as jest.Mock;
const mockRouter = (
    jest.requireMock("expo-router") as { router: { replace: jest.Mock; push: jest.Mock; back: jest.Mock } }
).router;
const mockGetValidAccessToken = (
    jest.requireMock("@/auth/auth") as { getValidAccessToken: jest.Mock }
).getValidAccessToken;

const GUEST_AUTH = {
    me: null,
    isMeLoaded: true,
    isAuthenticated: false,
    error: null,
    displayName: "Guest",
};

const USER_AUTH = {
    me: meFixture,
    isMeLoaded: true,
    isAuthenticated: true,
    error: null,
    displayName: meFixture.name ?? "",
};

// ─── Extra fixtures ───────────────────────────────────────────────────────────

// Starts in the past (before the current test date, 2026-05-27)
const pastEventFixture: EventDto = {
    ...eventFixture,
    id: "event-past",
    title: "Past Deaf Social",
    startAtUtc: "2026-04-10T14:00:00Z",
};

// Starts in the future (after the current test date, 2026-05-27)
// eventFixture already has startAtUtc: "2026-06-15T18:00:00Z" — rename for clarity
const upcomingEventFixture: EventDto = {
    ...eventFixture,
    id: "event-upcoming",
    title: "Upcoming Deaf Social",
    startAtUtc: "2026-06-15T18:00:00Z",
};

// Helper: build a standard MSW response for the search endpoint
function searchResponse(events: EventDto[]) {
    return HttpResponse.json({
        events,
        page: 1,
        pageSize: 20,
        totalCount: events.length,
        totalPages: events.length > 0 ? 1 : 0,
    });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("My Events Journey", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        // Default to authenticated — override per test for guest scenarios.
        mockUseAuthMe.mockReturnValue(USER_AUTH);
        mockGetValidAccessToken.mockResolvedValue("mock-access-token");
    });

    // ══════════════════════════════════════════════════════════════════════════
    // Auth guard
    // ══════════════════════════════════════════════════════════════════════════

    describe("Auth guard", () => {
        /**
         * REGRESSION — unauthenticated users must be redirected immediately.
         *
         * The guard fires in a useEffect: if isMeLoaded && !isAuthenticated,
         * router.replace("/") is called.  If this effect is removed or its
         * condition is wrong, guests can view (or briefly flash) the My Events
         * screen, which should only be accessible after sign-in.
         */
        it("redirects to / when the user is not authenticated", async () => {
            mockUseAuthMe.mockReturnValue(GUEST_AUTH);

            renderWithProviders(<MyEvents />);

            await waitFor(() =>
                expect(mockRouter.replace).toHaveBeenCalledWith("/")
            );
        });

        it("does not redirect when the user is authenticated", async () => {
            server.use(
                http.post(`${BASE}/events/search`, () => searchResponse([]))
            );

            renderWithProviders(<MyEvents />);

            await waitFor(() =>
                expect(screen.getByText("No events yet")).toBeTruthy()
            );

            expect(mockRouter.replace).not.toHaveBeenCalled();
        });
    });

    // ══════════════════════════════════════════════════════════════════════════
    // Empty state
    // ══════════════════════════════════════════════════════════════════════════

    describe("Empty state", () => {
        it("shows 'No events yet' when the user has no events", async () => {
            server.use(
                http.post(`${BASE}/events/search`, () => searchResponse([]))
            );

            renderWithProviders(<MyEvents />);

            await waitFor(() =>
                expect(screen.getByText("No events yet")).toBeTruthy()
            );

            expect(
                screen.getByText("Events you create or RSVP to will appear here.")
            ).toBeTruthy();
        });
    });

    // ══════════════════════════════════════════════════════════════════════════
    // Event sections
    // ══════════════════════════════════════════════════════════════════════════

    describe("Event sections", () => {
        it("renders upcoming events under the UPCOMING section label", async () => {
            server.use(
                http.post(`${BASE}/events/search`, () =>
                    searchResponse([upcomingEventFixture])
                )
            );

            renderWithProviders(<MyEvents />);

            await waitFor(() =>
                expect(screen.getByText("UPCOMING")).toBeTruthy()
            );

            expect(screen.getByText("Upcoming Deaf Social")).toBeTruthy();
            // No past events → PAST section should not be present
            expect(screen.queryByText("PAST")).toBeNull();
        });

        it("renders past events under the PAST section label", async () => {
            server.use(
                http.post(`${BASE}/events/search`, () =>
                    searchResponse([pastEventFixture])
                )
            );

            renderWithProviders(<MyEvents />);

            await waitFor(() =>
                expect(screen.getByText("PAST")).toBeTruthy()
            );

            expect(screen.getByText("Past Deaf Social")).toBeTruthy();
            // No upcoming events → UPCOMING section should not be present
            expect(screen.queryByText("UPCOMING")).toBeNull();
        });

        it("renders both UPCOMING and PAST sections when the user has events in each", async () => {
            server.use(
                http.post(`${BASE}/events/search`, () =>
                    searchResponse([pastEventFixture, upcomingEventFixture])
                )
            );

            renderWithProviders(<MyEvents />);

            await waitFor(() => {
                expect(screen.getByText("UPCOMING")).toBeTruthy();
                expect(screen.getByText("PAST")).toBeTruthy();
            });

            expect(screen.getByText("Upcoming Deaf Social")).toBeTruthy();
            expect(screen.getByText("Past Deaf Social")).toBeTruthy();
        });
    });

    // ══════════════════════════════════════════════════════════════════════════
    // New-update badge
    // ══════════════════════════════════════════════════════════════════════════

    describe("New-update badge", () => {
        const secureStore = jest.requireMock("expo-secure-store") as {
            getItemAsync: jest.Mock;
        };

        const eventWithUpdateFixture: EventDto = {
            ...upcomingEventFixture,
            id: "event-with-update",
            title: "Event With Update",
            latestUpdateAtUtc: "2026-05-20T10:00:00Z",
        };

        afterEach(() => {
            // Restore the default empty viewed-store between tests.
            secureStore.getItemAsync.mockResolvedValue(null);
        });

        it("shows a 'New update' badge when the event has an unseen update", async () => {
            secureStore.getItemAsync.mockResolvedValue(null); // nothing viewed yet
            server.use(
                http.post(`${BASE}/events/search`, () =>
                    searchResponse([eventWithUpdateFixture])
                )
            );

            renderWithProviders(<MyEvents />);

            await waitFor(() =>
                expect(screen.getByText("Event With Update")).toBeTruthy()
            );
            await waitFor(() =>
                expect(screen.getByLabelText("New update")).toBeTruthy()
            );
        });

        it("hides the badge once the event's updates have been viewed", async () => {
            // Viewed-store already records this event at the latest update timestamp.
            secureStore.getItemAsync.mockResolvedValue(
                JSON.stringify({ "event-with-update": "2026-05-20T10:00:00Z" })
            );
            server.use(
                http.post(`${BASE}/events/search`, () =>
                    searchResponse([eventWithUpdateFixture])
                )
            );

            renderWithProviders(<MyEvents />);

            await waitFor(() =>
                expect(screen.getByText("Event With Update")).toBeTruthy()
            );
            expect(screen.queryByLabelText("New update")).toBeNull();
        });

        it("shows no badge for an event that has never had an update", async () => {
            server.use(
                http.post(`${BASE}/events/search`, () =>
                    searchResponse([upcomingEventFixture]) // latestUpdateAtUtc undefined
                )
            );

            renderWithProviders(<MyEvents />);

            await waitFor(() =>
                expect(screen.getByText("Upcoming Deaf Social")).toBeTruthy()
            );
            expect(screen.queryByLabelText("New update")).toBeNull();
        });
    });
});
