import { router } from "expo-router";
import { View, Text, Pressable, Alert } from "react-native";
import { useEffect, useState } from "react";
import { useCognitoAuth } from "@/auth/useCognitoAuth";
import { getValidAccessToken } from "@/auth/auth";

export default function Welcome() {
    const { requestReady, signIn, error, isExchanging, redirectUri } = useCognitoAuth();
    const [checkingSession, setCheckingSession] = useState(true);

    useEffect(() => {
        if (error) Alert.alert("Login failed", error);
    }, [error]);

    useEffect(() => {
        (async () => {
            try {
                const accessToken = await getValidAccessToken();
                if (accessToken) {
                    router.replace({ pathname: "/home", params: { mode: "auth" } });
                    return;
                }
            } finally {
                setCheckingSession(false);
            }
        })();
    }, []);

    return (
        <View style={{ flex: 1, padding: 24, justifyContent: "center", gap: 12 }}>
            <Text style={{ fontSize: 28, fontWeight: "700" }}>Welcome</Text>

            <Pressable
                style={{
                    backgroundColor: "black",
                    paddingVertical: 14,
                    borderRadius: 10,
                    alignItems: "center",
                    opacity: requestReady && !isExchanging ? 1 : 0.5,
                }}
                disabled={!requestReady || isExchanging}
                onPress={async () => {
                    await signIn();
                }}
            >
                <Text style={{ color: "white", fontSize: 16, fontWeight: "600" }}>
                    {checkingSession ? "Checking session..." : isExchanging ? "Signing in..." : "Continue with Google"}
                </Text>
            </Pressable>

            <Pressable
                style={{ borderWidth: 1, borderColor: "#999", paddingVertical: 14, borderRadius: 10, alignItems: "center" }}
                onPress={() => router.replace({ pathname: "/home", params: { mode: "guest" } })}
            >
                <Text style={{ fontSize: 16, fontWeight: "600" }}>Continue as Guest</Text>
            </Pressable>

            {/* During setup: add this redirectUri to Cognito callback URLs */}
            {/* <Text selectable>{redirectUri}</Text> */}
        </View>
    );
}
