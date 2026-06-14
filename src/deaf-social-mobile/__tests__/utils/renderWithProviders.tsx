import React from "react";
import { render, RenderOptions } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PaperProvider } from "react-native-paper";
import { FeatureFlagsContext } from "@/contexts/FeatureFlagsContext";
import { ThemeContext } from "@/app/_layout";

// All feature flags enabled by default. Override per-test via the flags option.
const DEFAULT_FLAGS: Record<string, boolean> = {
    ApplicationAccess: true,
    CreateEvent: true,
    CanSendUpdates: true,
};

type Options = RenderOptions & {
    flags?: Record<string, boolean>;
};

export function renderWithProviders(
    ui: React.ReactElement,
    { flags = DEFAULT_FLAGS, ...renderOptions }: Options = {}
) {
    // Fresh QueryClient per render — prevents cache leaking between tests.
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false, gcTime: 0 },
            mutations: { retry: false },
        },
    });

    return render(
        <QueryClientProvider client={queryClient}>
            <PaperProvider>
                <ThemeContext.Provider value={{ isDark: false, toggleTheme: jest.fn() }}>
                    <FeatureFlagsContext.Provider
                        value={{ flags, isLoading: false, error: null }}
                    >
                        {ui}
                    </FeatureFlagsContext.Provider>
                </ThemeContext.Provider>
            </PaperProvider>
        </QueryClientProvider>,
        renderOptions
    );
}
