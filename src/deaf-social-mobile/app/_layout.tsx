import { Stack } from "expo-router";
import Head from "expo-router/head";
import { createContext, useEffect, useMemo, useState } from "react";
import { Appearance, ColorSchemeName, Platform, View, ActivityIndicator } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PaperProvider, useTheme } from "react-native-paper";
import * as WebBrowser from "expo-web-browser";
import { FeatureFlagsContext, FeatureFlagsContextValueType } from "@/contexts/FeatureFlagsContext";
import { lightTheme, darkTheme } from "@/styles/theme";
import { useFeatureFlagsQuery } from "@/hooks/useFeatureFlagsQuery";
import { webPaperIcon } from "@/components/WebPaperIcon";

WebBrowser.maybeCompleteAuthSession();

// Web-only: Paper's default icon renderer leaves a nameless role="img" element in
// the DOM (WCAG 1.1.1) even inside a labelled button. WebPaperIcon hides it from
// the accessibility tree instead, matching Paper's own (correct) native behaviour.
const paperSettings = Platform.OS === "web" ? { icon: webPaperIcon } : undefined;

// Accessibility-audit builds only: EXPO_PUBLIC_ENABLE_MSW=true starts an MSW
// browser worker so audited pages render with mock data (see mocks/browser.ts).
// Never true in production builds.
const MSW_ENABLED = process.env.EXPO_PUBLIC_ENABLE_MSW === "true" && Platform.OS === "web";

type ThemeContextValue = {
    isDark: boolean;
    toggleTheme: () => void;
};

export const ThemeContext = createContext<ThemeContextValue>({
    isDark: false,
    toggleTheme: () => {},
});

function FeatureFlagsProvider({ children }: { children: React.ReactNode }) {
    const { data: flags = {}, isLoading, error } = useFeatureFlagsQuery();

    const value: FeatureFlagsContextValueType = {
        flags,
        isLoading,
        error: error instanceof Error ? error : null,
    };

    return <FeatureFlagsContext.Provider value={value}>{children}</FeatureFlagsContext.Provider>;
}

function AppContent() {
    const [isDark, setIsDark] = useState(() => Appearance.getColorScheme() === "dark");
    const theme = useMemo(() => (isDark ? darkTheme : lightTheme), [isDark]);
    const [queryClient] = useState(() => new QueryClient());
    // Block the provider tree (and its first network calls) until MSW is running,
    // otherwise the feature-flags/events requests fire before the worker intercepts.
    const [mswReady, setMswReady] = useState(!MSW_ENABLED);

    useEffect(() => {
        const subscription = Appearance.addChangeListener(({ colorScheme }) => {
            if (colorScheme) {
                setIsDark(colorScheme === "dark");
            }
        });
        return () => subscription.remove();
    }, []);

    useEffect(() => {
        if (!MSW_ENABLED) return;
        let active = true;
        (async () => {
            const { worker } = await import("@/mocks/browser");
            await worker.start({ onUnhandledRequest: "bypass", quiet: true });
            // Seed a mock session token so getValidAccessToken() resolves. This
            // unblocks the feature-flags query (which short-circuits to {} without a
            // token) and makes useAuthMe report isAuthenticated=true, so gated pages
            // like create-event render for the audit. Audit builds only.
            const { setSessionAccessToken } = await import("@/auth/auth");
            setSessionAccessToken("audit-mock-token", Math.floor(Date.now() / 1000) + 24 * 60 * 60);
            if (active) setMswReady(true);
        })();
        return () => {
            active = false;
        };
    }, []);

    if (!mswReady) return null;

    return (
        <>
        <Head>
            <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
            <title>Deaf Social</title>
            <meta property="og:site_name" content="Deaf Social" />
            <meta property="og:title" content="Deaf Social" />
            <meta property="og:description" content="Events for the Deaf and hard-of-hearing community." />
            <meta property="og:type" content="website" />
            <meta property="og:image" content="https://deafsocial.co.uk/og-image.png" />
            <meta property="og:image:width" content="1200" />
            <meta property="og:image:height" content="630" />
        </Head>
        <ThemeContext.Provider value={{ isDark, toggleTheme: () => setIsDark((v) => !v) }}>
            <QueryClientProvider client={queryClient}>
                <FeatureFlagsProvider>
                    <PaperProvider theme={theme} settings={paperSettings}>
                        <RootStack />
                    </PaperProvider>
                </FeatureFlagsProvider>
            </QueryClientProvider>
        </ThemeContext.Provider>
        </>
    );
}

function RootStack() {
    const { isLoading } = useFeatureFlagsQuery();
    const theme = useTheme();

    if (isLoading) {
        return (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.background }}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    return (
        <Stack>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="home" options={{ headerShown: false }} />
            <Stack.Screen name="create-event" options={{ headerShown: false }} />
            <Stack.Screen name="events/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="edit-event/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="my-events" options={{ headerShown: false }} />
        </Stack>
    );
}

export default AppContent
