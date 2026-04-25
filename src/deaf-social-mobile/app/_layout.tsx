import { Stack } from "expo-router";
import { createContext, useEffect, useMemo, useState } from "react";
import { Appearance, ColorSchemeName, View, ActivityIndicator } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PaperProvider } from "react-native-paper";
import * as WebBrowser from "expo-web-browser";
import { FeatureFlagsContext, FeatureFlagsContextValueType } from "@/contexts/FeatureFlagsContext";
import { fetchFeatureFlags } from "@/api/featureFlags";
import { getValidAccessToken } from "@/auth/auth";
import { lightTheme, darkTheme } from "@/styles/theme";

WebBrowser.maybeCompleteAuthSession();

type ThemeContextValue = {
    isDark: boolean;
    toggleTheme: () => void;
};

export const ThemeContext = createContext<ThemeContextValue>({
    isDark: false,
    toggleTheme: () => {},
});

function AppContent() {
    const [isDark, setIsDark] = useState(() => Appearance.getColorScheme() === "dark");
    const theme = useMemo(() => (isDark ? darkTheme : lightTheme), [isDark]);
    const [queryClient] = useState(() => new QueryClient());
    const [featureFlags, setFeatureFlags] = useState<FeatureFlagsContextValueType>({
        flags: {},
        isLoading: true,
        error: null,
    });

    useEffect(() => {
        const subscription = Appearance.addChangeListener(({ colorScheme }) => {
            if (colorScheme) {
                setIsDark(colorScheme === "dark");
            }
        });
        return () => subscription.remove();
    }, []);

    useEffect(() => {
        (async () => {
            try {
                const token = await getValidAccessToken();
                if (token) {
                    const flags = await fetchFeatureFlags();
                    setFeatureFlags({ flags, isLoading: false, error: null });
                } else {
                    // User is not authenticated, feature flags not needed yet
                    setFeatureFlags({ flags: {}, isLoading: false, error: null });
                }
            } catch (error) {
                setFeatureFlags({
                    flags: {},
                    isLoading: false,
                    error: error instanceof Error ? error : new Error("Failed to load feature flags"),
                });
            }
        })();
    }, []);

    return (
        <ThemeContext.Provider value={{ isDark, toggleTheme: () => setIsDark((v) => !v) }}>
            <FeatureFlagsContext.Provider value={featureFlags}>
                <QueryClientProvider client={queryClient}>
                    <PaperProvider theme={theme}>
                        {featureFlags.isLoading ? (
                            <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.background }}>
                                <ActivityIndicator size="large" color={theme.colors.primary} />
                            </View>
                        ) : (
                            <Stack>
                                <Stack.Screen name="index" options={{ title: "Deaf Social" }} />
                                <Stack.Screen name="home" options={{ headerShown: false }} />
                                <Stack.Screen name="create-event" options={{ headerShown: false }} />
                                <Stack.Screen name="events/[id]" options={{ headerShown: false }} />
                            </Stack>
                        )}
                    </PaperProvider>
                </QueryClientProvider>
            </FeatureFlagsContext.Provider>
        </ThemeContext.Provider>
    );
}

export default AppContent
