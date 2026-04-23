import { createContext, useContext, ReactNode } from "react";

type FeatureFlagsContextValue = {
    flags: Record<string, boolean>;
    isLoading: boolean;
    error: Error | null;
};

export const FeatureFlagsContext = createContext<FeatureFlagsContextValue | null>(null);

export function useFeatureFlags() {
    const context = useContext(FeatureFlagsContext);
    if (!context) {
        throw new Error("useFeatureFlags must be used within FeatureFlagsProvider");
    }
    return context;
}

export function useFeatureFlag(flagName: string): boolean {
    const { flags } = useFeatureFlags();
    return flags[flagName] ?? false;
}

export type FeatureFlagsContextValueType = FeatureFlagsContextValue;
