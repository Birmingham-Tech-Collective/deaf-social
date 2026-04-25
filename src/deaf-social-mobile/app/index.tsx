import { router } from "expo-router";
import { View, Text, Pressable, Alert, StyleSheet } from "react-native";
import { useEffect, useState } from "react";
import { useCognitoAuth } from "@/auth/useCognitoAuth";
import { getValidAccessToken } from "@/auth/auth";
import { commonStyles } from "@/styles/common";
import { spacing } from "@/styles/spacing";

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: spacing.xxxl,
        justifyContent: "center",
        gap: spacing.md,
    },
    title: {
        fontSize: 28,
        fontWeight: "700",
    },
    button: {
        paddingVertical: 14,
        borderRadius: 10,
        alignItems: "center",
    },
    primaryButton: {
        backgroundColor: "black",
    },
    secondaryButton: {
        borderWidth: 1,
        borderColor: "#999",
    },
    buttonText: {
        color: "white",
        fontSize: 16,
        fontWeight: "600",
    },
    secondaryButtonText: {
        color: "#000",
        fontSize: 16,
        fontWeight: "600",
    },
    debugText: {
        fontSize: 12,
        color: "#666",
        marginTop: spacing.xl,
    },
    errorText: {
        fontSize: 12,
        color: "red",
    },
});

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
        <View style={styles.container}>
            <Text style={styles.title}>Welcome</Text>

            <Pressable
                style={[styles.button, styles.primaryButton, { opacity: requestReady && !isExchanging ? 1 : 0.5 }]}
                disabled={!requestReady || isExchanging}
                onPress={async () => {
                    await signIn();
                }}
            >
                <Text style={styles.buttonText}>
                    {checkingSession ? "Checking session..." : isExchanging ? "Signing in..." : "Continue with Google"}
                </Text>
            </Pressable>

            <Pressable
                style={[styles.button, styles.secondaryButton]}
                onPress={() => router.replace({ pathname: "/home", params: { mode: "guest" } })}
            >
                <Text style={styles.secondaryButtonText}>Continue as Guest</Text>
            </Pressable>

            {/* Debug info */}
            <Text selectable style={styles.debugText}>
                Redirect URI: {redirectUri}
            </Text>
            {error && (
                <Text selectable style={styles.errorText}>
                    Error: {error}
                </Text>
            )}
        </View>
    );
}
