import { useLocalSearchParams, router } from "expo-router";
import { View, Text, Pressable } from "react-native";
import { useEffect, useState } from "react";
import { clearTokens, getStoredTokens, isTokenValid } from "@/auth/auth";
import { fetchMe, MeResponse } from "@/api/me";

export default function Home() {
    const { mode } = useLocalSearchParams<{ mode?: string }>();
    const [me, setMe] = useState<MeResponse | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        (async () => {
            if (mode !== "auth") return;

            const tokens = await getStoredTokens();
            if (!isTokenValid(tokens)) {
                setError("Session expired. Please sign in again.");
                return;
            }

            try {
                const data = await fetchMe(tokens!.accessToken);
                setMe(data);
            } catch (e: any) {
                console.log("Error getting access token", e);
                setError(e?.message ?? "Failed to load /me");
            }
        })();
    }, [mode]);

    return (
        <View style={{ flex: 1, padding: 24, gap: 12 }}>
            <Text style={{ fontSize: 28, fontWeight: "700" }}>Home</Text>
            <Text>You’re in: {(mode ?? "guest").toUpperCase()} mode</Text>

            {mode === "auth" && (
                <>
                    {me && <Text>Signed in as: {me.name ?? me.email ?? me.id}</Text>}
                    {error && <Text style={{ color: "crimson" }}>{error}</Text>}

                    <Pressable
                        style={{ borderWidth: 1, borderColor: "#999", paddingVertical: 10, borderRadius: 10, alignItems: "center" }}
                        onPress={async () => {
                            await clearTokens();
                            router.replace("/");
                        }}
                    >
                        <Text>Sign out</Text>
                    </Pressable>
                </>
            )}
        </View>
    );
}
