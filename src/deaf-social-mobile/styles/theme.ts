/**
 * Theme colors extracted from MD3 light and dark theme configurations.
 */
import { MD3DarkTheme, MD3LightTheme } from "react-native-paper";

export const lightTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: "#151e3f",
    secondary: "#c16e70",
    tertiary: "#dc9e82",
    background: "#f2f3d9",
    surface: "#fafbee",
    surfaceVariant: "#fafbee",
    onBackground: "#030027",
    onSurface: "#030027",
    outline: "#151e3f",
  },
};

export const darkTheme = {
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
