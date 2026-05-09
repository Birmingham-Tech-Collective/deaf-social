import { router } from "expo-router";
import { View, Text, Pressable, Alert, ScrollView, StyleSheet } from "react-native";
import { useContext, useEffect, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useCognitoAuth } from "@/auth/useCognitoAuth";
import { getValidAccessToken } from "@/auth/auth";
import { ThemeContext } from "@/app/_layout";

const light = {
  bg: "#F5EFE0",
  ring: "#E8DCC8",
  circle: "#D4A574",
  badge: "#4A6FA5",
  label: "#666666",
  heading: "#1A1A1A",
  description: "#666666",
  button: "#1A1A2E",
  buttonText: "#FFFFFF",
  guestLink: "#1A1A1A",
  terms: "#999999",
};

const dark = {
  bg: "#0D0D1A",
  ring: "#2A2A4A",
  circle: "#D4A574",
  badge: "#7B9FD4",
  label: "#8080A0",
  heading: "#F0EDE8",
  description: "#9090B0",
  button: "#D4A574",
  buttonText: "#1A1A2E",
  guestLink: "#C8C0B0",
  terms: "#505070",
};

const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, "2xl": 32, "3xl": 48 };

export default function Welcome() {
    const { isDark } = useContext(ThemeContext);
    const c = isDark ? dark : light;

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

    const styles = makeStyles(c);

    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                <View style={styles.topSection}>
                    <View style={styles.decorativeContainer}>
                        <View style={[styles.decorativeRing, styles.ring1]} />
                        <View style={[styles.decorativeRing, styles.ring2]} />
                        <View style={styles.circle} />
                    </View>

                    <Text style={styles.label}>DEAF · SOCIAL</Text>
                    <Text style={styles.heading}>Find your people.{"\n"}In person.</Text>
                    <Text style={styles.description}>
                        Quiet meet-ups, signing socials, and creator events near you. Made by and for the Deaf community.
                    </Text>
                </View>

                <View style={styles.bottomSection}>
                    <Pressable
                        style={[styles.button, { opacity: requestReady && !isExchanging ? 1 : 0.5 }]}
                        disabled={!requestReady || isExchanging}
                        onPress={signIn}
                    >
                        {!checkingSession && !isExchanging && (
                            <MaterialCommunityIcons name="google" size={20} color={c.buttonText} />
                        )}
                        <Text style={styles.buttonText}>
                            {checkingSession ? "Checking session..." : isExchanging ? "Signing in..." : "Continue with Google"}
                        </Text>
                    </Pressable>

                    <Pressable
                        style={styles.guestLink}
                        onPress={() => router.replace({ pathname: "/home", params: { mode: "guest" } })}
                    >
                        <Text style={styles.guestLinkText}>Browse as guest →</Text>
                    </Pressable>

                    <Text style={styles.termsText}>
                        By continuing you agree to our Terms{"\n"}and Community Guidelines.
                    </Text>

                    {__DEV__ && (
                        <>
                            <Text selectable style={styles.debugText}>
                                Redirect URI: {redirectUri}
                            </Text>
                            {error && (
                                <Text selectable style={styles.errorText}>
                                    Error: {error}
                                </Text>
                            )}
                        </>
                    )}
                </View>
            </ScrollView>
        </View>
    );
}

function makeStyles(c: typeof light) {
    return StyleSheet.create({
        container: { flex: 1, backgroundColor: c.bg, alignItems: "center" },
        scrollContent: { flexGrow: 1, justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingTop: spacing["3xl"], paddingBottom: spacing["2xl"], width: "100%", maxWidth: 500 },
        topSection: { flex: 1, justifyContent: "flex-start" },
        decorativeContainer: { alignItems: "center", justifyContent: "center", marginVertical: spacing["2xl"], height: 240 },
        decorativeRing: { position: "absolute", borderWidth: 1, borderColor: c.ring, borderRadius: 999 },
        ring1: { width: 280, height: 280 },
        ring2: { width: 200, height: 200 },
        circle: { width: 120, height: 120, borderRadius: 60, backgroundColor: c.circle },
        label: { fontSize: 12, fontWeight: "600", color: c.label, letterSpacing: 1.5, marginBottom: spacing.md },
        heading: { fontSize: 32, fontWeight: "700", color: c.heading, lineHeight: 40, marginBottom: spacing.lg },
        description: { fontSize: 14, fontWeight: "400", color: c.description, lineHeight: 20, marginBottom: spacing["3xl"] },
        bottomSection: { gap: spacing.md },
        button: { paddingVertical: 14, paddingHorizontal: spacing.lg, borderRadius: 12, backgroundColor: c.button, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 8 },
        buttonText: { color: c.buttonText, fontSize: 16, fontWeight: "600" },
        guestLink: { alignItems: "center", paddingVertical: spacing.md },
        guestLinkText: { fontSize: 14, fontWeight: "500", color: c.guestLink },
        termsText: { fontSize: 11, fontWeight: "400", color: c.terms, textAlign: "center", marginTop: spacing.md },
        debugText: { fontSize: 11, color: c.terms, marginTop: spacing.lg },
        errorText: { fontSize: 12, color: "red", marginTop: spacing.md },
    });
}
