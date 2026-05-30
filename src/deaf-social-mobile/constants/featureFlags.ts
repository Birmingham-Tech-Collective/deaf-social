/**
 * Feature flag names used throughout the application.
 * These should match the backend feature flag definitions.
 */
export const FeatureFlags = {
    ApplicationAccess: "ApplicationAccess",
    CreateEvent: "CreateEvent",
    CanSendUpdates: "CanSendUpdates",
} as const;

export type FeatureFlagName = (typeof FeatureFlags)[keyof typeof FeatureFlags];
