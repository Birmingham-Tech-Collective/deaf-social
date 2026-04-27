import { useEffect, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { addTokenChangeListener, getValidAccessToken } from "@/auth/auth";
import { fetchMe, MeResponse } from "@/api/me";

export function useAuthMe() {
    const { mode } = useLocalSearchParams<{ mode?: string }>();
    const [me, setMe] = useState<MeResponse | null>(null);
    const [isMeLoaded, setIsMeLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [tokenVersion, setTokenVersion] = useState(0);

    // Listen for token changes (sign-out)
    useEffect(() => {
        return addTokenChangeListener(() => {
            setTokenVersion(v => v + 1);
        });
    }, []);

    useEffect(() => {
        (async () => {
            try {
                const accessToken = await getValidAccessToken();
                if (!accessToken) {
                    setMe(null);
                    setIsMeLoaded(true);
                    return;
                }

                try {
                    const data = await fetchMe();
                    setMe(data);
                    setIsMeLoaded(true);
                } catch (e: any) {
                    console.log("Error loading /me", e);
                    setMe(null);
                    setIsMeLoaded(true);
                    if (mode === "auth") {
                        setError(e?.message ?? "Failed to load /me");
                    }
                }
            } finally {
                setIsMeLoaded(true);
            }
        })();
    }, [mode, tokenVersion]);

    const displayName = me?.name ?? me?.email ?? "Guest";
    const isAuthenticated = !!me && isMeLoaded;

    return {
        me,
        isMeLoaded,
        isAuthenticated,
        error,
        displayName,
    };
}
