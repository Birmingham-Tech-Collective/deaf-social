/**
 * Edit Event Journey
 *
 * Exercises app/edit-event/[id].tsx across three scenarios:
 *   • Unauthenticated — sees "Sign in required" RestrictedAccessView
 *   • Non-organiser   — sees "Not your event" RestrictedAccessView
 *   • Organiser       — form is pre-populated, submits PUT, navigates back to event
 */

import React from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { http, HttpResponse } from "msw";
import { server } from "../setup/server";
import { BASE } from "../setup/handlers";
import { renderWithProviders } from "../utils/renderWithProviders";
import { eventFixture, meFixture } from "../utils/fixtures";
import EditEvent from "@/app/edit-event/[id]";

// ─── Module mocks ─────────────────────────────────────────────────────────────

jest.mock("@/auth/auth", () => ({
    getValidAccessToken: jest.fn(() => Promise.resolve("mock-access-token")),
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
    useLocalSearchParams: jest.fn(() => ({ id: "event-1" })),
    router: {
        replace: jest.fn(),
        push: jest.fn(),
        back: jest.fn(),
        canGoBack: jest.fn(() => true),
    },
    useRouter: jest.fn(),
    Stack: { Screen: () => null },
}));

jest.mock("@/hooks/useAuthMe", () => ({
    useAuthMe: jest.fn(),
}));

jest.mock("@/hooks/useFeatureFlagsQuery", () => ({
    useFeatureFlagsQuery: jest.fn(() => ({ data: {}, isLoading: false, error: null })),
    useInvalidateFeatureFlags: jest.fn(() => jest.fn()),
}));

// useLocationSearch manages map place search state — mock it so the form renders
// without a real API and locationName is stable for location-gated validation.
jest.mock("@/hooks/useLocationSearch", () => ({
    useLocationSearch: jest.fn(() => ({
        locationName: "Community Centre",
        selectedLocation: null,
        locationQuery: "Community Centre",
        setLocationQuery: jest.fn(),
        setLocationQueryDirect: jest.fn(),
        locationResults: [],
        locationModalOpen: false,
        setLocationModalOpen: jest.fn(),
        loadingPlaces: false,
        loadingDetails: false,
        onSelectPlace: jest.fn(),
    })),
}));

// ─── Typed mock helpers ───────────────────────────────────────────────────────

import { useAuthMe } from "@/hooks/useAuthMe";

const mockUseAuthMe = useAuthMe as jest.Mock;
const mockRouter = (jest.requireMock("expo-router") as { router: { replace: jest.Mock; push: jest.Mock } }).router;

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

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Edit Event Journey", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockUseAuthMe.mockReturnValue(USER_AUTH);
        // Default: user is organiser
        server.use(
            http.get(`${BASE}/events/:id`, () =>
                HttpResponse.json({ event: eventFixture, isOrganiser: true, isGoing: false })
            )
        );
    });

    // ══════════════════════════════════════════════════════════════════════════
    // Access guards
    // ══════════════════════════════════════════════════════════════════════════

    it("shows 'Sign in required' for unauthenticated users", async () => {
        mockUseAuthMe.mockReturnValue(GUEST_AUTH);

        renderWithProviders(<EditEvent />);

        await waitFor(() =>
            expect(screen.getByText("Sign in required")).toBeTruthy()
        );

        expect(screen.queryByText("Edit the plan.")).toBeNull();
    });

    it("shows 'Event has passed' for past events", async () => {
        server.use(
            http.get(`${BASE}/events/:id`, () =>
                HttpResponse.json({
                    event: { ...eventFixture, startAtUtc: "2020-01-01T10:00:00Z" },
                    isOrganiser: true,
                    isGoing: false,
                })
            )
        );

        renderWithProviders(<EditEvent />);

        await waitFor(() =>
            expect(screen.getByText("Event has passed")).toBeTruthy()
        );

        expect(screen.queryByText("Edit the plan.")).toBeNull();
    });

    it("shows 'Not your event' for authenticated non-organisers", async () => {
        server.use(
            http.get(`${BASE}/events/:id`, () =>
                HttpResponse.json({ event: eventFixture, isOrganiser: false, isGoing: false })
            )
        );

        renderWithProviders(<EditEvent />);

        await waitFor(() =>
            expect(screen.getByText("Not your event")).toBeTruthy()
        );

        expect(screen.queryByText("Edit the plan.")).toBeNull();
    });

    // ══════════════════════════════════════════════════════════════════════════
    // Form pre-population
    // ══════════════════════════════════════════════════════════════════════════

    it("pre-populates the title from the fetched event", async () => {
        renderWithProviders(<EditEvent />);

        await waitFor(() =>
            expect(screen.getByDisplayValue("Deaf Social Meetup")).toBeTruthy()
        );
    });

    it("pre-populates the description from the fetched event", async () => {
        renderWithProviders(<EditEvent />);

        // Advance past step 1 to reach the description field on step 2
        await waitFor(() => screen.getByText("Edit the plan."));

        act(() => {
            fireEvent.press(screen.getByText("Next"));
        });

        await waitFor(() =>
            expect(screen.getByDisplayValue("Monthly social gathering for the Deaf community.")).toBeTruthy()
        );
    });

    // ══════════════════════════════════════════════════════════════════════════
    // Happy path submit
    // ══════════════════════════════════════════════════════════════════════════

    it("submits the form and navigates to the event detail page on success", async () => {
        renderWithProviders(<EditEvent />);

        // Step 1 — wait for pre-population
        await waitFor(() => screen.getByText("Edit the plan."));

        act(() => { fireEvent.press(screen.getByText("Next")); });
        await waitFor(() => screen.getByText("Any changes?"));

        act(() => { fireEvent.press(screen.getByText("Next")); });
        await waitFor(() => screen.getByText("Final details."));

        act(() => { fireEvent.press(screen.getByText("Save changes")); });

        await waitFor(() =>
            expect(mockRouter.replace).toHaveBeenCalledWith("/events/event-1")
        );
    });

    it("shows an error and does not navigate when the PUT request fails", async () => {
        server.use(
            http.put(`${BASE}/events/:id`, () =>
                new HttpResponse(null, { status: 500 })
            )
        );

        renderWithProviders(<EditEvent />);

        await waitFor(() => screen.getByText("Edit the plan."));

        act(() => { fireEvent.press(screen.getByText("Next")); });
        await waitFor(() => screen.getByText("Any changes?"));

        act(() => { fireEvent.press(screen.getByText("Next")); });
        await waitFor(() => screen.getByText("Final details."));

        act(() => { fireEvent.press(screen.getByText("Save changes")); });

        // apiFetch throws "PUT /events/... failed: 500 ..." which the component
        // surfaces directly via setError(e?.message)
        await waitFor(() =>
            expect(screen.getByText(/failed: 500/i)).toBeTruthy()
        );

        expect(mockRouter.replace).not.toHaveBeenCalled();
    });
});
