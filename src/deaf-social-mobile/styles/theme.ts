/**
 * Theme colors extracted from MD3 light and dark theme configurations.
 */
import { MD3DarkTheme, MD3LightTheme } from "react-native-paper";

export const lightTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: "#3B33A8",       // deep indigo — CTAs, active states
    secondary: "#F4A82C",     // warm amber — accent
    tertiary: "#2E7D5B",      // muted green — accessibility badges
    background: "#FAF7F2",    // warm cream
    surface: "#FFFFFF",
    surfaceVariant: "#EEEBFF", // indigo soft tint
    onBackground: "#1A1B2E",  // deep navy text
    onSurface: "#1A1B2E",
    outline: "#ECE7DD",       // warm hairline
  },
};

export const darkTheme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: "#9B8DFF",       // brightened indigo for dark contrast
    secondary: "#F4A82C",     // amber (unchanged)
    tertiary: "#5BC58E",      // lighter green
    background: "#15140F",    // deep warm charcoal
    surface: "#1F1D17",       // raised card surface
    surfaceVariant: "#252033", // dark indigo-tinted surface
    onBackground: "#F4EFE3",  // warm soft white
    onSurface: "#F4EFE3",
    outline: "#2D2A22",       // warm hairline
  },
};
