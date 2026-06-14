/**
 * Event Detail Journey
 *
 * Exercises app/events/[id].tsx across three roles:
 *   • Guest       — sees event + RSVP button, no organiser controls
 *   • Attendee    — same UI, but button reads "Cancel RSVP"
 *   • Organiser   — sees Clone + Attendees list with Avatar.Text initials
 *
 * The Avatar.Text regression test (organiser view, attendees section) is the
 * canonical test for the production bug: Avatar was rendered without being
 * imported, causing a blank screen that the screenshot suite couldn't catch
 * because it ran as a guest.
 */

import React from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { http, HttpResponse } from "msw";
import { server } from "../setup/server";
import { BASE } from "../setup/handlers";
import { renderWithProviders } from "../utils/renderWithProviders";
import { eventFixture, meFixture, attendeesFixture } from "../utils/fixtures";
import EventDetails from "@/app/events/[id]";

// ─── Module mocks ─────────────────────────────────────────────────────────────

// apiFetch calls getValidAccessToken() for auth: "required" requests (attendees,
// RSVP, clone).  Mock it so we can control the auth state per test.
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

// Mock useAuthMe directly — it depends on auth state that is tested separately
// in auth.test.tsx.  Here we just control the value it returns.
jest.mock("@/hooks/useAuthMe", () => ({
    useAuthMe: jest.fn(),
}));

// Prevent the invalidation hook from making real queries
jest.mock("@/hooks/useFeatureFlagsQuery", () => ({
    useFeatureFlagsQuery: jest.fn(() => ({ data: {}, isLoading: false, error: null })),
    useInvalidateFeatureFlags: jest.fn(() => jest.fn()),
}));

jest.mock("@/utils/eventSharing", () => ({
    shareEvent: jest.fn(() => Promise.resolve()),
}));

jest.mock("@/utils/locationActions", () => ({
    openInMaps: jest.fn(() => Promise.resolve()),
    copyLocationToClipboard: jest.fn(() => Promise.resolve()),
}));

// ─── Typed mock helpers ───────────────────────────────────────────────────────

import { useAuthMe } from "@/hooks/useAuthMe";

const mockUseAuthMe = useAuthMe as jest.Mock;
const mockRouter = (jest.requireMock("expo-router") as { router: { replace: jest.Mock; push: jest.Mock } }).router;
const mockGetValidAccessToken = (jest.requireMock("@/auth/auth") as { getValidAccessToken: jest.Mock }).getValidAccessToken;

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

describe("Event Detail Journey", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockUseAuthMe.mockReturnValue(GUEST_AUTH);
    });

    // ══════════════════════════════════════════════════════════════════════════
    // Guest view
    // ══════════════════════════════════════════════════════════════════════════

    describe("Guest view", () => {
        it("renders the event title and RSVP button for unauthenticated users", async () => {
            renderWithProviders(<EventDetails />);

            await waitFor(() =>
                expect(screen.getByText("Deaf Social Meetup")).toBeTruthy()
            );

            expect(screen.getByText("I'm going")).toBeTruthy();
            expect(screen.queryByText("Attendees")).toBeNull();
            expect(screen.queryByText("Clone event")).toBeNull();
        });

        it("opens a name prompt when a guest presses I'm going", async () => {
            renderWithProviders(<EventDetails />);

            await waitFor(() => screen.getByText("I'm going"));

            act(() => {
                fireEvent.press(screen.getByText("I'm going"));
            });

            expect(screen.getByText("What's your name?")).toBeTruthy();
            expect(mockRouter.replace).not.toHaveBeenCalled();
        });

        it("shows You're going! on reload when the guest previously RSVPd", async () => {
            // Regression: hasGuestRsvpd was in-memory state only — reloading the
            // page reset it to false, letting the guest RSVP again.
            const { getItemAsync } = jest.requireMock("expo-secure-store") as {
                getItemAsync: jest.Mock;
            };
            getItemAsync.mockResolvedValueOnce("1");

            renderWithProviders(<EventDetails />);

            await waitFor(() =>
                expect(screen.getByText("You're going!")).toBeTruthy()
            );
            expect(screen.queryByText("I'm going")).toBeNull();
        });

        it("shows Cancel RSVP when the authenticated user is already attending", async () => {
            server.use(
                http.get(`${BASE}/events/:id`, () =>
                    HttpResponse.json({ event: eventFixture, isOrganiser: false, isGoing: true })
                )
            );
            mockUseAuthMe.mockReturnValue(USER_AUTH);
            mockGetValidAccessToken.mockResolvedValue("mock-access-token");

            renderWithProviders(<EventDetails />);

            await waitFor(() =>
                expect(screen.getByText("Cancel RSVP")).toBeTruthy()
            );
        });

        it.todo("authenticated user RSVPs — button switches to Cancel RSVP after success");

        it.todo("authenticated user cancels RSVP — button switches back to I'm going");

        it.todo("shows an inline error message when the RSVP mutation fails");

        it("shows the organiser name and avatar for non-organiser authenticated users", async () => {
            mockUseAuthMe.mockReturnValue(USER_AUTH);
            // isOrganiser: false is the default handler, so no override needed

            renderWithProviders(<EventDetails />);

            await waitFor(() =>
                expect(screen.getByText(/Organised by/i)).toBeTruthy()
            );

            expect(screen.getByText("Alice Baker")).toBeTruthy();
            // Avatar initial for organiser
            expect(screen.getByText("A")).toBeTruthy();
        });

        it("shows the organiser name for unauthenticated (guest) users", async () => {
            renderWithProviders(<EventDetails />);

            await waitFor(() =>
                expect(screen.getByText(/Organised by/i)).toBeTruthy()
            );

            expect(screen.getByText("Alice Baker")).toBeTruthy();
        });

        it.todo("shows loading skeleton while the event is being fetched");

        it.todo("shows an error state and retry button when the event fetch fails");
    });

    // ══════════════════════════════════════════════════════════════════════════
    // Organiser view
    // ══════════════════════════════════════════════════════════════════════════

    describe("Organiser view", () => {
        beforeEach(() => {
            // Make this event's detail endpoint return isOrganiser: true
            server.use(
                http.get(`${BASE}/events/:id`, () =>
                    HttpResponse.json({ event: eventFixture, isOrganiser: true, isGoing: false })
                )
            );
            mockUseAuthMe.mockReturnValue(USER_AUTH);
            // Provide a token so apiFetch(auth: "required") calls succeed
            // (attendees, RSVP, clone all require auth)
            mockGetValidAccessToken.mockResolvedValue("mock-access-token");
        });

        /**
         * REGRESSION — Avatar import missing
         *
         * In production, Avatar.Text was rendered in the attendees list without
         * Avatar being imported from react-native-paper.  The component crashed
         * silently (blank screen).  The screenshot suite ran as a guest, so the
         * organiser block was never exercised.
         *
         * This test fails if Avatar is not imported because Avatar.Text will be
         * undefined and calling it as a component throws during render.
         */
        it("renders Avatar.Text with attendee initials — regression: Avatar must be imported from react-native-paper", async () => {
            renderWithProviders(<EventDetails />);

            // Wait for the full organiser view: heading + both avatar initials.
            // The attendees query is a second async hop (enabled only after the
            // event data resolves with isOrganiser: true), so we need one
            // waitFor that covers all of it.
            await waitFor(() => {
                expect(screen.getByText("Attendees")).toBeTruthy();
                // Bob Chen → "B", Clara Davis → "C"
                expect(screen.getByText("B")).toBeTruthy();
                expect(screen.getByText("C")).toBeTruthy();
            });

            // Attendee names rendered alongside the avatars
            expect(screen.getByText("Bob Chen")).toBeTruthy();
            expect(screen.getByText("Clara Davis")).toBeTruthy();
        });

        it("shows the overflow menu with Clone event and hides the RSVP button for the organiser", async () => {
            renderWithProviders(<EventDetails />);

            // Wait for organiser view — overflow menu button is the signal
            await waitFor(() =>
                expect(screen.getByLabelText("More options")).toBeTruthy()
            );

            // Open the overflow menu to confirm Clone event is present
            act(() => {
                fireEvent.press(screen.getByLabelText("More options"));
            });

            await waitFor(() =>
                expect(screen.getByText("Clone event")).toBeTruthy()
            );

            expect(screen.queryByText("I'm going")).toBeNull();
            expect(screen.queryByText("Cancel RSVP")).toBeNull();
        });

        it("shows 'No attendees yet.' when the attendees list is empty", async () => {
            server.use(
                http.get(`${BASE}/events/:id/attendees`, () =>
                    HttpResponse.json({ attendees: [] })
                )
            );

            renderWithProviders(<EventDetails />);

            await waitFor(() =>
                expect(screen.getByText("No attendees yet.")).toBeTruthy()
            );
        });

        it("shows the Edit event button for the organiser", async () => {
            renderWithProviders(<EventDetails />);

            await waitFor(() =>
                expect(screen.getByText("Edit event")).toBeTruthy()
            );
        });

        it("navigates to edit-event screen when Edit event is pressed", async () => {
            renderWithProviders(<EventDetails />);

            await waitFor(() => screen.getByText("Edit event"));

            act(() => {
                fireEvent.press(screen.getByText("Edit event"));
            });

            expect(mockRouter.push).toHaveBeenCalledWith("/edit-event/event-1");
        });

        it.todo("opens the Clone event modal when Clone event is pressed");

        it.todo("submits the clone form and navigates to the new event's detail page");

        it.todo("shows a validation error when the clone start date is invalid");

        it.todo("Clone button is disabled and shows a spinner while submitting");
    });

    // ══════════════════════════════════════════════════════════════════════════
    // Feature flag gate
    // ══════════════════════════════════════════════════════════════════════════

    describe("Feature flag gate", () => {
        it("shows the restricted access view for authenticated users when applicationAccess is disabled", async () => {
            mockUseAuthMe.mockReturnValue(USER_AUTH);

            renderWithProviders(<EventDetails />, {
                flags: { ApplicationAccess: false, CreateEvent: false },
            });

            // The event content should not be reachable
            await waitFor(() =>
                expect(screen.queryByText("I'm going")).toBeNull()
            );
            expect(screen.queryByText("Clone event")).toBeNull();
        });

        it("guest users bypass the applicationAccess flag and still see the event", async () => {
            // isAuthenticated: false → the flag check is skipped entirely
            renderWithProviders(<EventDetails />, {
                flags: { ApplicationAccess: false },
            });

            await waitFor(() =>
                expect(screen.getByText("Deaf Social Meetup")).toBeTruthy()
            );
        });
    });

    // ══════════════════════════════════════════════════════════════════════════
    // Event Updates panel
    // ══════════════════════════════════════════════════════════════════════════

    describe("Event Updates panel", () => {
        it("renders the Event Updates accordion for guests (read-only)", async () => {
            renderWithProviders(<EventDetails />);

            await waitFor(() =>
                expect(screen.getByText("Deaf Social Meetup")).toBeTruthy()
            );

            // Panel is visible to all users, not just attendees/organisers
            expect(screen.getByText("Event Updates")).toBeTruthy();
            // Organiser-only controls are absent
            expect(screen.queryByText("Post update")).toBeNull();
        });

        it("renders the Event Updates accordion for authenticated non-organiser users", async () => {
            mockUseAuthMe.mockReturnValue(USER_AUTH);

            renderWithProviders(<EventDetails />);

            await waitFor(() =>
                expect(screen.getByText("Event Updates")).toBeTruthy()
            );
        });

        it("shows updates when the accordion is expanded", async () => {
            // Render as organiser so the "Organised by" row is hidden and the only place
            // "Alice Baker" can appear is as the author next to the update message.
            mockUseAuthMe.mockReturnValue(USER_AUTH);
            server.use(
                http.get(`${BASE}/events/:id`, () =>
                    HttpResponse.json({ event: eventFixture, isOrganiser: true, isGoing: false })
                ),
                http.get(`${BASE}/events/:id/updates`, () =>
                    HttpResponse.json({
                        updates: [
                            { id: "upd-1", message: "Venue changed to main hall", createdAtUtc: "2026-06-10T10:00:00Z" },
                        ],
                    })
                )
            );
            renderWithProviders(<EventDetails />);

            await waitFor(() => screen.getByText("Event Updates"));

            act(() => {
                fireEvent.press(screen.getByText("Event Updates"));
            });

            await waitFor(() =>
                expect(screen.getByText("Venue changed to main hall")).toBeTruthy()
            );
            // Updates are authored by the organiser — their name is shown next to the message.
            expect(screen.getByText("Alice Baker")).toBeTruthy();
        });
    });

    // ══════════════════════════════════════════════════════════════════════════
    // Organiser — Post update flow
    // ══════════════════════════════════════════════════════════════════════════

    describe("Post update flow (organiser)", () => {
        beforeEach(() => {
            server.use(
                http.get(`${BASE}/events/:id`, () =>
                    HttpResponse.json({ event: eventFixture, isOrganiser: true, isGoing: false })
                )
            );
            mockUseAuthMe.mockReturnValue(USER_AUTH);
            mockGetValidAccessToken.mockResolvedValue("mock-access-token");
        });

        it("shows the Post update menu item after opening the overflow menu", async () => {
            renderWithProviders(<EventDetails />);

            // Wait for organiser view to load
            await waitFor(() =>
                expect(screen.getByText("Edit event")).toBeTruthy()
            );

            // Open the overflow menu via the accessible button
            act(() => {
                fireEvent.press(screen.getByLabelText("More options"));
            });

            await waitFor(() =>
                expect(screen.getByText("Post update")).toBeTruthy()
            );
        });

        it("opens the post-update modal when Post update is pressed", async () => {
            renderWithProviders(<EventDetails />);

            await waitFor(() => screen.getByText("Edit event"));

            act(() => {
                fireEvent.press(screen.getByLabelText("More options"));
            });

            await waitFor(() => screen.getByText("Post update"));

            act(() => {
                fireEvent.press(screen.getByText("Post update"));
            });

            await waitFor(() =>
                expect(screen.getByText("Post update to attendees")).toBeTruthy()
            );
        });

        it("shows 'Update posted' snackbar after a successful submission", async () => {
            renderWithProviders(<EventDetails />);

            await waitFor(() => screen.getByText("Edit event"));

            act(() => {
                fireEvent.press(screen.getByLabelText("More options"));
            });

            await waitFor(() => screen.getByText("Post update"));

            act(() => {
                fireEvent.press(screen.getByText("Post update"));
            });

            await waitFor(() => screen.getByText("Post update to attendees"));

            act(() => {
                fireEvent.changeText(
                    screen.getByPlaceholderText("e.g. Venue has changed to the main hall"),
                    "Venue has moved to room 2"
                );
            });

            act(() => {
                fireEvent.press(screen.getByText("Send"));
            });

            await waitFor(() =>
                expect(screen.getByText("Update posted")).toBeTruthy()
            );
        });

        it("hides Post update when CanSendUpdates flag is off", async () => {
            renderWithProviders(<EventDetails />, {
                flags: { ApplicationAccess: true, CreateEvent: true, CanSendUpdates: false },
            });

            await waitFor(() => screen.getByLabelText("More options"));

            act(() => {
                fireEvent.press(screen.getByLabelText("More options"));
            });

            // Clone event still appears; Post update does not
            await waitFor(() => expect(screen.getByText("Clone event")).toBeTruthy());
            expect(screen.queryByText("Post update")).toBeNull();
        });

        it("does not show the More options button for non-organiser users", async () => {
            server.use(
                http.get(`${BASE}/events/:id`, () =>
                    HttpResponse.json({ event: eventFixture, isOrganiser: false, isGoing: false })
                )
            );

            renderWithProviders(<EventDetails />);

            await waitFor(() =>
                expect(screen.getByText("Deaf Social Meetup")).toBeTruthy()
            );

            // Overflow menu only renders for the organiser
            expect(screen.queryByLabelText("More options")).toBeNull();
        });
    });

    // ══════════════════════════════════════════════════════════════════════════
    // Sharing & location actions
    // ══════════════════════════════════════════════════════════════════════════

    it.todo("share button invokes shareEvent utility with the current event and id");

    it.todo("Open in Maps button calls openInMaps with the event location");

    it.todo("Copy Address button shows a snackbar confirming the address was copied");

    it.todo("Information video button opens the video URL via Linking.openURL");
});
