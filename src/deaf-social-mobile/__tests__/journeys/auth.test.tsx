/**
 * Authentication Journey
 *
 * Covers the Welcome screen (app/index.tsx) — the entry point every user hits
 * before they are authenticated.  The Cognito OAuth exchange itself happens in
 * a browser window we cannot drive in tests, so we mock the auth module and
 * verify the app's reaction to its output (token present / absent).
 *
 * Remaining journeys tracked below with it.todo().
 */

import React from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderWithProviders } from "../utils/renderWithProviders";
import Welcome from "@/app/index";

// ─── Module mocks ─────────────────────────────────────────────────────────────

jest.mock("expo-router", () => ({
    router: {
        replace: jest.fn(),
        push: jest.fn(),
        back: jest.fn(),
        canGoBack: jest.fn(() => false),
    },
    useLocalSearchParams: jest.fn(() => ({})),
    useRouter: jest.fn(() => ({ replace: jest.fn(), push: jest.fn(), back: jest.fn() })),
    Link: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    Stack: { Screen: () => null },
}));

// getValidAccessToken controls whether the app considers the user logged in.
// addTokenChangeListener is used by useAuthMe to re-run when tokens change.
jest.mock("@/auth/auth", () => ({
    getValidAccessToken: jest.fn(),
    addTokenChangeListener: jest.fn(() => () => {}),
    clearTokens: jest.fn(() => Promise.resolve()),
    saveTokens: jest.fn(() => Promise.resolve()),
    setSessionAccessToken: jest.fn(),
    exchangeCodeForTokens: jest.fn(() => Promise.resolve()),
    getAuthConfig: jest.fn(() => ({
        domain: "https://auth.example.com",
        clientId: "test-client-id",
        discovery: {
            authorizationEndpoint: "https://auth.example.com/oauth2/authorize",
            tokenEndpoint: "https://auth.example.com/oauth2/token",
        },
    })),
    nowSeconds: jest.fn(() => Math.floor(Date.now() / 1000)),
    isTokenValid: jest.fn(() => false),
}));

jest.mock("@/auth/useCognitoAuth", () => ({
    useCognitoAuth: jest.fn(() => ({
        requestReady: true,
        signIn: jest.fn(),
        error: null,
        isExchanging: false,
        redirectUri: "http://localhost",
    })),
}));

// ─── Typed mock helpers ───────────────────────────────────────────────────────

const mockAuth = jest.requireMock("@/auth/auth") as {
    getValidAccessToken: jest.Mock;
    addTokenChangeListener: jest.Mock;
};

const mockRouter = (jest.requireMock("expo-router") as { router: { replace: jest.Mock } }).router;

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Authentication Journey", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockAuth.addTokenChangeListener.mockReturnValue(() => {});
        // Default: no session
        mockAuth.getValidAccessToken.mockResolvedValue(null);
    });

    // ── 1. Sign-in screen ─────────────────────────────────────────────────────

    it("shows the sign-in screen when there is no active session", async () => {
        renderWithProviders(<Welcome />);

        // While the session check is in-flight the button shows a loading label
        expect(screen.getByText("Checking session...")).toBeTruthy();

        // Once resolved with null the real sign-in UI appears
        await waitFor(() =>
            expect(screen.getByText("Continue with Google")).toBeTruthy()
        );

        expect(screen.getByText("Browse as guest →")).toBeTruthy();
    });

    // ── 2. Returning user ─────────────────────────────────────────────────────

    it("auto-redirects to home when a valid session already exists on app start", async () => {
        mockAuth.getValidAccessToken.mockResolvedValue("mock-access-token");

        renderWithProviders(<Welcome />);

        await waitFor(() =>
            expect(mockRouter.replace).toHaveBeenCalledWith({
                pathname: "/home",
                params: { mode: "auth" },
            })
        );
    });

    // ── 3. Guest browse ───────────────────────────────────────────────────────

    it("navigates to home in guest mode when Browse as guest is pressed", async () => {
        renderWithProviders(<Welcome />);

        await waitFor(() => screen.getByText("Browse as guest →"));

        act(() => {
            fireEvent.press(screen.getByText("Browse as guest →"));
        });

        expect(mockRouter.replace).toHaveBeenCalledWith({
            pathname: "/home",
            params: { mode: "guest" },
        });
    });

    // ── Remaining journeys ────────────────────────────────────────────────────

    it.todo(
        "sign-in button is disabled while the OAuth request is not ready (requestReady: false)"
    );

    it.todo(
        "sign-in button shows 'Signing in...' and is disabled while the code exchange is in flight (isExchanging: true)"
    );

    it.todo(
        "shows an error Alert when useCognitoAuth returns an error string"
    );

    it.todo(
        "after a successful OAuth callback, tokens are saved and the app navigates to /home with mode: auth"
    );

    it.todo(
        "signing out from the home screen clears all cached data and returns to the welcome screen"
    );

    it.todo(
        "accessing the app with an expired access token silently refreshes it using the refresh token"
    );

    it.todo(
        "when the refresh token is also expired the user is redirected to the welcome screen"
    );
});
