module.exports = {
    preset: "jest-expo",

    setupFilesAfterEnv: ["<rootDir>/__tests__/setup/jest.setup.ts"],

    testMatch: ["<rootDir>/__tests__/journeys/**/*.test.{ts,tsx}"],

    moduleNameMapper: {
        // The react-native package resolver sees "react-native: null" in msw/node's
        // exports and fails. Point it directly at the pre-built CJS file instead.
        "^msw/node$": "<rootDir>/node_modules/msw/lib/node/index.js",
        "^@/(.*)$": "<rootDir>/$1",
    },

    // Teach Jest to run .mjs files through Babel (required for MSW's ESM-only
    // transitive dependencies: rettime, until-async, @open-draft/deferred-promise).
    transform: {
        "^.+\\.mjs$": "babel-jest",
    },

    transformIgnorePatterns: [
        // Any package NOT listed here is left as-is (CommonJS, safe to require).
        // Packages listed here are piped through Babel before Jest runs them.
        "node_modules/(?!(" +
            "(jest-)?react-native" +
            "|@react-native(-community)?" +
            "|expo(nent)?" +
            "|@expo(nent)?/.*" +
            "|@expo-google-fonts/.*" +
            "|react-navigation" +
            "|@react-navigation/.*" +
            "|@unimodules/.*" +
            "|unimodules" +
            "|sentry-expo" +
            "|native-base" +
            "|react-native-svg" +
            // MSW and its ESM-only transitive dependencies
            "|msw" +
            "|@mswjs/.*" +
            "|rettime" +
            "|until-async" +
            "|@open-draft/.*" +
        "))",
    ],
};
