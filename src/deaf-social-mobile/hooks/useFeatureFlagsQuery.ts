import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchFeatureFlags } from "@/api/featureFlags";
import { getValidAccessToken } from "@/auth/auth";

const FEATURE_FLAGS_KEY = ["featureFlags"];

export function useFeatureFlagsQuery() {
    return useQuery({
        queryKey: FEATURE_FLAGS_KEY,
        queryFn: async () => {
            const token = await getValidAccessToken();
            if (!token) {
                // User is not authenticated, return empty flags
                return {};
            }
            return fetchFeatureFlags();
        },
        staleTime: Infinity, // Don't refetch unless explicitly invalidated
    });
}

export function useInvalidateFeatureFlags() {
    const queryClient = useQueryClient();
    return () => queryClient.invalidateQueries({ queryKey: FEATURE_FLAGS_KEY });
}
