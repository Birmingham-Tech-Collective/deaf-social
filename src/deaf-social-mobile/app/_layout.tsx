import { Stack } from "expo-router";
import { createContext, useEffect, useMemo, useState } from "react";
import { Appearance, ColorSchemeName } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MD3DarkTheme, MD3LightTheme, PaperProvider } from "react-native-paper";
import * as WebBrowser from "expo-web-browser";

WebBrowser.maybeCompleteAuthSession();

type ThemeContextValue = {
    isDark: boolean;
    toggleTheme: () => void;
};

export const ThemeContext = createContext<ThemeContextValue>({
    isDark: false,
    toggleTheme: () => {},
});

const lightTheme = {
    ...MD3LightTheme,
    colors: {
        ...MD3LightTheme.colors,
        primary: "#151e3f",
        secondary: "#c16e70",
        tertiary: "#dc9e82",
        background: "#f2f3d9",
        surface: "#f2f3d9",
        surfaceVariant: "#f2f3d9",
        onBackground: "#030027",
        onSurface: "#030027",
        outline: "#151e3f",
    },
};

const darkTheme = {
    ...MD3DarkTheme,
    colors: {
        ...MD3DarkTheme.colors,
        primary: "#dc9e82",
        secondary: "#c16e70",
        tertiary: "#f2f3d9",
        background: "#030027",
        surface: "#151e3f",
        surfaceVariant: "#151e3f",
        onBackground: "#f2f3d9",
        onSurface: "#f2f3d9",
        outline: "#dc9e82",
    },
};

export default function Layout() {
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
        <ThemeContext.Provider value={{ isDark, toggleTheme: () => setIsDark((v) => !v) }}>
            <QueryClientProvider client={queryClient}>
                <PaperProvider theme={theme}>
                    <Stack>
                        <Stack.Screen name="index" options={{ title: "Deaf Social" }} />
                        <Stack.Screen name="home" options={{ headerShown: false }} />
                        <Stack.Screen name="create-event" options={{ title: "Create Event" }} />
                        <Stack.Screen name="events/[id]" options={{ headerShown: false }} />
                    </Stack>
                </PaperProvider>
            </QueryClientProvider>
        </ThemeContext.Provider>
    );
}
