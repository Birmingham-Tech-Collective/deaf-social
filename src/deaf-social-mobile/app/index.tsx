import { router } from "expo-router";
import { View, Text, Pressable, Alert, StyleSheet, Dimensions } from "react-native";
import { useContext, useEffect, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useCognitoAuth } from "@/auth/useCognitoAuth";
import { getValidAccessToken } from "@/auth/auth";
import { ThemeContext } from "@/app/_layout";

// Design token sets — light & dark
const light = {
  bg: "#FAF7F2",
  heroGradStart: "#FFE6B8",   // warm amber top-left glow
  heroGradEnd: "#FAF7F2",
  heroGradAccent: "#EEEBFF",  // indigo soft tint bottom-right
  ring: "#ECE7DD",
  circle: "#F4A82C",          // amber centre circle
  label: "#3B33A8",           // indigo eyebrow
  heading: "#1A1B2E",
  description: "#5B5D6E",
  button: "#1A1B2E",
  buttonText: "#FFFFFF",
  guestLink: "#1A1B2E",
  terms: "#9498A6",
  pillBg: "#FFFFFF",
  pillDot: "#2E7D5B",
  pillText: "#5B5D6E",
};

const dark = {
  bg: "#15140F",
  heroGradStart: "rgba(244,168,44,0.18)",
  heroGradEnd: "#15140F",
  heroGradAccent: "rgba(155,141,255,0.20)",
  ring: "#2D2A22",
  circle: "#F4A82C",
  label: "#C7BEFF",
  heading: "#F4EFE3",
  description: "#A8A496",
  button: "#F4EFE3",
  buttonText: "#15140F",
  guestLink: "#F4EFE3",
  terms: "#6E6B60",
  pillBg: "#1F1D17",
  pillDot: "#5BC58E",
  pillText: "#A8A496",
};

const { width: SCREEN_W } = Dimensions.get("window");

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

    return (
        <View style={[styles.container, { backgroundColor: c.bg }]}>
            {/* ── Hero region ── */}
            <View style={styles.hero}>
                {/* Warm gradient background */}
                <LinearGradient
                    colors={[c.heroGradStart, c.heroGradEnd]}
                    start={{ x: 0.2, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                />
                {/* Indigo soft tint in bottom-right corner */}
                <LinearGradient
                    colors={[c.heroGradAccent, "transparent"]}
                    start={{ x: 1, y: 1 }}
                    end={{ x: 0, y: 0 }}
                    style={[StyleSheet.absoluteFill, { opacity: 0.7 }]}
                />

                {/* Concentric rings + amber circle — positioned to the right */}
                <View style={styles.circleCluster} pointerEvents="none">
                    {/* Outer ring */}
                    <View style={[styles.ring, styles.ring1, { borderColor: c.ring }]} />
                    {/* Middle ring */}
                    <View style={[styles.ring, styles.ring2, { borderColor: c.ring }]} />
                    {/* Amber circle */}
                    <View style={[styles.circle, { backgroundColor: c.circle }]} />
                </View>

                {/* BSL pill — floats bottom-left of hero */}
                <View style={[styles.pillBadge, { backgroundColor: c.pillBg }]}>
                    <View style={[styles.pillDot, { backgroundColor: c.pillDot }]} />
                    <Text style={[styles.pillText, { color: c.pillText }]}>BSL · ASL · Captioned</Text>
                </View>
            </View>

            {/* ── Content panel ── */}
            <View style={styles.panel}>
                <Text style={[styles.label, { color: c.label }]}>DEAF · SOCIAL</Text>
                <Text style={[styles.heading, { color: c.heading }]}>
                    Find your people.{"\n"}In person.
                </Text>
                <Text style={[styles.description, { color: c.description }]}>
                    Quiet meet-ups, signing socials, and creator events near you. Made by and for the Deaf community.
                </Text>

                <Pressable
                    style={[styles.button, { backgroundColor: c.button, opacity: requestReady && !isExchanging ? 1 : 0.5 }]}
                    disabled={!requestReady || isExchanging}
                    onPress={signIn}
                >
                    {!checkingSession && !isExchanging && (
                        <MaterialCommunityIcons name="google" size={20} color={c.buttonText} />
                    )}
                    <Text style={[styles.buttonText, { color: c.buttonText }]}>
                        {checkingSession ? "Checking session..." : isExchanging ? "Signing in..." : "Continue with Google"}
                    </Text>
                </Pressable>

                <Pressable
                    style={styles.guestLink}
                    onPress={() => router.replace({ pathname: "/home", params: { mode: "guest" } })}
                >
                    <Text style={[styles.guestLinkText, { color: c.guestLink }]}>Browse as guest →</Text>
                </Pressable>

                <Text style={[styles.termsText, { color: c.terms }]}>
                    By continuing you agree to our Terms{"\n"}and Community Guidelines.
                </Text>

                {__DEV__ && (
                    <Text selectable style={[styles.debugText, { color: c.terms }]}>
                        Redirect URI: {redirectUri}
                    </Text>
                )}
            </View>
        </View>
    );
}

// Circle sizes mirror the design: outer 360px, middle 260px, inner 160px amber fill
const CIRCLE_OUTER = Math.min(SCREEN_W * 0.92, 360);
const CIRCLE_MID   = CIRCLE_OUTER * 0.72;
const CIRCLE_INNER = CIRCLE_OUTER * 0.44;

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    hero: {
        flex: 1,
        overflow: "hidden",
        position: "relative",
    },
    circleCluster: {
        position: "absolute",
        // Offset to the right so circles bleed off-screen — matches design
        right: -(CIRCLE_OUTER * 0.22),
        top: "50%",
        marginTop: -(CIRCLE_OUTER / 2),
        width: CIRCLE_OUTER,
        height: CIRCLE_OUTER,
        alignItems: "center",
        justifyContent: "center",
    },
    ring: {
        position: "absolute",
        borderWidth: 1.5,
        borderRadius: 9999,
    },
    ring1: {
        width: CIRCLE_OUTER,
        height: CIRCLE_OUTER,
        opacity: 0.5,
    },
    ring2: {
        width: CIRCLE_MID,
        height: CIRCLE_MID,
        opacity: 0.7,
    },
    circle: {
        width: CIRCLE_INNER,
        height: CIRCLE_INNER,
        borderRadius: CIRCLE_INNER / 2,
    },
    pillBadge: {
        position: "absolute",
        bottom: 24,
        left: 24,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 4,
        elevation: 2,
    },
    pillDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    pillText: {
        fontSize: 12,
        fontWeight: "600",
    },
    panel: {
        paddingHorizontal: 28,
        paddingTop: 28,
        paddingBottom: 36,
    },
    label: {
        fontSize: 12,
        fontWeight: "600",
        letterSpacing: 1.5,
        marginBottom: 10,
    },
    heading: {
        fontSize: 36,
        fontWeight: "700",
        letterSpacing: -0.8,
        lineHeight: 42,
        marginBottom: 14,
    },
    description: {
        fontSize: 15,
        lineHeight: 22,
        marginBottom: 28,
        maxWidth: 320,
    },
    button: {
        height: 54,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
        gap: 10,
        shadowColor: "#1A1B2E",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.22,
        shadowRadius: 12,
        elevation: 8,
    },
    buttonText: {
        fontSize: 16,
        fontWeight: "600",
    },
    guestLink: {
        alignItems: "center",
        paddingVertical: 14,
    },
    guestLinkText: {
        fontSize: 15,
        fontWeight: "600",
    },
    termsText: {
        fontSize: 12,
        textAlign: "center",
        lineHeight: 18,
        marginTop: 8,
    },
    debugText: {
        fontSize: 11,
        marginTop: 12,
    },
});
