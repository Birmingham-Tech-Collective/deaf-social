import { server } from "./server";

// ─── Environment ────────────────────────────────────────────────────────────

process.env.EXPO_PUBLIC_API_BASE_URL = "http://localhost:8080";

// ─── MSW ─────────────────────────────────────────────────────────────────────
// onUnhandledRequest: "error" means any API call without a handler fails the
// test immediately, preventing silent data gaps from hiding broken UI paths.

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// ─── Console noise suppression ───────────────────────────────────────────────
// These warnings come from third-party library internals. They are permanent
// noise that cannot be fixed here; suppressing them keeps test output focused
// on failures that actually require attention.

const SUPPRESSED_WARNINGS = [
    // react-native-paper: Surface renders with overflow:hidden in tests, which
    // prevents the native shadow from displaying. Cosmetic only; not our code.
    "When setting overflow to hidden on Surface",

    // react-native: deprecating its own SafeAreaView in favour of the community
    // package. The library itself will update; nothing for us to change.
    "SafeAreaView has been deprecated",

    // React + React Query: EventDetails calls queryClient.invalidateQueries()
    // inside a useEffect on mount, which triggers a background refetch. That
    // refetch resolves after our waitFor() completes, producing a state update
    // outside of act(). The test assertions are still correct; this is expected
    // async tail behaviour from React Query's background-sync model.
    "not wrapped in act",
];

const originalWarn = console.warn.bind(console);
const originalError = console.error.bind(console);

beforeAll(() => {
    console.warn = (...args: unknown[]) => {
        const msg = String(args[0] ?? "");
        if (SUPPRESSED_WARNINGS.some((s) => msg.includes(s))) return;
        originalWarn(...args);
    };
    console.error = (...args: unknown[]) => {
        const msg = String(args[0] ?? "");
        if (SUPPRESSED_WARNINGS.some((s) => msg.includes(s))) return;
        originalError(...args);
    };
});

afterAll(() => {
    console.warn = originalWarn;
    console.error = originalError;
});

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
