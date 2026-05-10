import { server } from "./server";

// ─── Environment ────────────────────────────────────────────────────────────

process.env.EXPO_PUBLIC_API_BASE_URL = "http://localhost:8080";

// ─── MSW ─────────────────────────────────────────────────────────────────────
// onUnhandledRequest: "error" means any API call without a handler fails the
// test immediately, preventing silent data gaps from hiding broken UI paths.

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// ─── Global module mocks ──────────────────────────────────────────────────────
// These apply to every test file. They replace native/Expo modules that have
// no meaning in a Node.js test environment.

// ThemeContext — components pull isDark / toggleTheme from this context.
// Provide a stable light-theme default so tests don't need to wire the full
// app layout.
jest.mock("@/app/_layout", () => {
    const React = require("react");
    return {
        ThemeContext: React.createContext({ isDark: false, toggleTheme: jest.fn() }),
    };
});

// Expo modules with native implementations
jest.mock("expo-secure-store", () => ({
    getItemAsync: jest.fn(() => Promise.resolve(null)),
    setItemAsync: jest.fn(() => Promise.resolve()),
    deleteItemAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock("expo-web-browser", () => ({
    maybeCompleteAuthSession: jest.fn(),
    openAuthSessionAsync: jest.fn(() => Promise.resolve({ type: "cancel" })),
}));

jest.mock("expo-linking", () => ({
    createURL: jest.fn((path: string) => `deafsocial://${path}`),
    openURL: jest.fn(() => Promise.resolve()),
}));

jest.mock("expo-clipboard", () => ({
    setStringAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock("expo-haptics", () => ({
    impactAsync: jest.fn(() => Promise.resolve()),
    ImpactFeedbackStyle: { Light: "Light", Medium: "Medium", Heavy: "Heavy" },
}));

jest.mock("expo-image-picker", () => ({
    launchImageLibraryAsync: jest.fn(() => Promise.resolve({ canceled: true })),
    MediaTypeOptions: { Images: "Images" },
}));

jest.mock("@expo/vector-icons", () => ({
    MaterialCommunityIcons: "MaterialCommunityIcons",
    Ionicons: "Ionicons",
}));

jest.mock("@react-native-community/datetimepicker", () => ({
    default: "DateTimePicker",
    DateTimePickerAndroid: { open: jest.fn() },
}));
