import { Stack } from "expo-router";
import Head from "expo-router/head";
import { createContext, useEffect, useMemo, useState } from "react";
import { Appearance, ColorSchemeName, View, ActivityIndicator } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PaperProvider, useTheme } from "react-native-paper";
import * as WebBrowser from "expo-web-browser";
import { FeatureFlagsContext, FeatureFlagsContextValueType } from "@/contexts/FeatureFlagsContext";
import { lightTheme, darkTheme } from "@/styles/theme";
import { useFeatureFlagsQuery } from "@/hooks/useFeatureFlagsQuery";

WebBrowser.maybeCompleteAuthSession();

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

    useEffect(() => {
        const subscription = Appearance.addChangeListener(({ colorScheme }) => {
            if (colorScheme) {
                setIsDark(colorScheme === "dark");
            }
        });
        return () => subscription.remove();
    }, []);

    return (
        <>
        <Head>
            <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
            <title>Deaf Social</title>
            <meta property="og:site_name" content="Deaf Social" />
            <meta property="og:title" content="Deaf Social" />
            <meta property="og:description" content="Events for the Deaf and hard-of-hearing community." />
            <meta property="og:type" content="website" />
            <meta property="og:image" content="https://d26yozp6iy29gt.cloudfront.net/og-image.png" />
            <meta property="og:image:width" content="1200" />
            <meta property="og:image:height" content="630" />
        </Head>
        <ThemeContext.Provider value={{ isDark, toggleTheme: () => setIsDark((v) => !v) }}>
            <QueryClientProvider client={queryClient}>
                <FeatureFlagsProvider>
                    <PaperProvider theme={theme}>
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
