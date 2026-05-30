import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import { useEffect, useRef } from "react";
import { Drawer, Modal, Portal, Switch, Text, useTheme } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";

type SideMenuProps = {
    visible: boolean;
    userName: string;
    onDismiss: () => void;
    onSignOut?: () => void;
    onSignIn?: () => void;
    onCreateEvent?: () => void;
    onMyEvents?: () => void;
    isDark: boolean;
    onToggleTheme: () => void;
    /** When true, renders as an inline panel in the layout flow instead of a portal overlay. */
    inline?: boolean;
};

export function SideMenu({
    visible,
    userName,
    onDismiss,
    onSignOut,
    onSignIn,
    onCreateEvent,
    onMyEvents,
    isDark,
    onToggleTheme,
    inline,
}: SideMenuProps) {
    const theme = useTheme();
    const labelColor = theme.colors.onSurface;
    const isSignedIn = Boolean(onSignOut);

    const panelWidth = useRef(new Animated.Value(visible ? 280 : 0)).current;

    useEffect(() => {
        Animated.timing(panelWidth, {
            toValue: visible ? 280 : 0,
            duration: 250,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
        }).start();
    }, [visible]);

    const handleCreateEvent = () => {
        onDismiss();
        onCreateEvent?.();
    };

    const gradientColors: [string, string] = isDark
        ? ["#4A3FB5", "#6B5DD9"]
        : ["#3B33A8", "#6B5DD9"];

    const contents = (
        <>
            {/* Gradient header */}
            <LinearGradient
                colors={gradientColors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.headerGradient}
            >
                {isSignedIn ? (
                    <View style={styles.headerAvatar}>
                        <Text style={styles.headerAvatarText}>
                            {userName.slice(0, 1).toUpperCase()}
                        </Text>
                    </View>
                ) : (
                    <View style={[styles.headerAvatar, styles.headerAvatarGuest]}>
                        <Text style={styles.headerAvatarText}>?</Text>
                    </View>
                )}
                <Text style={styles.headerName}>{userName}</Text>
                <Text style={styles.headerStatus}>
                    {isSignedIn ? "Signed in" : "Browsing as guest"}
                </Text>
            </LinearGradient>

            {/* Nav items */}
            <Drawer.Section style={styles.navSection}>
                {onCreateEvent && (
                    <Drawer.Item
                        label="Create event"
                        icon="plus-circle-outline"
                        onPress={handleCreateEvent}
                        labelStyle={[styles.itemLabel, { color: labelColor }]}
                        style={styles.item}
                    />
                )}
                {onMyEvents && (
                    <Drawer.Item
                        label="My events"
                        icon="calendar-account-outline"
                        onPress={() => { onDismiss(); onMyEvents(); }}
                        labelStyle={[styles.itemLabel, { color: labelColor }]}
                        style={styles.item}
                    />
                )}
                <Drawer.Item
                    label="Settings"
                    icon="cog-outline"
                    onPress={() => {}}
                    labelStyle={[styles.itemLabel, { color: labelColor }]}
                    style={styles.item}
                />
                {onSignOut && (
                    <Drawer.Item
                        label="Sign out"
                        icon="logout"
                        onPress={onSignOut}
                        labelStyle={[styles.itemLabel, { color: labelColor }]}
                        style={styles.item}
                    />
                )}
                {onSignIn && !onSignOut && (
                    <Drawer.Item
                        label="Sign in"
                        icon="login"
                        onPress={onSignIn}
                        labelStyle={[styles.itemLabel, { color: labelColor }]}
                        style={styles.item}
                    />
                )}
            </Drawer.Section>

            {/* "Host a meet-up" promo card — only for signed-in users */}
            {isSignedIn && onCreateEvent && (
                <View style={[styles.promoCard, { backgroundColor: "#1A1B2E" }]}>
                    <View style={[styles.promoAccentCircle, { backgroundColor: theme.colors.secondary }]} />
                    <View style={styles.promoContent}>
                        <Text style={[styles.promoTitle, { color: "#F4EFE3" }]}>
                            Host a meet-up
                        </Text>
                        <Text style={[styles.promoSub, { color: "rgba(255,255,255,0.65)" }]}>
                            Bring people together. Quiet, signing, anything.
                        </Text>
                        <Pressable
                            onPress={handleCreateEvent}
                            style={[styles.promoButton, { backgroundColor: "rgba(255,255,255,0.12)" }]}
                        >
                            <Text style={[styles.promoButtonText, { color: "#FFFFFF" }]}>
                                Create event →
                            </Text>
                        </Pressable>
                    </View>
                </View>
            )}

            {/* Footer: dark mode toggle + close */}
            <View style={[styles.footer, { borderTopColor: theme.colors.outline }]}>
                <View style={styles.toggleRow}>
                    <Text variant="bodyMedium" style={[styles.itemLabel, { color: labelColor }]}>
                        Dark mode
                    </Text>
                    <Switch value={isDark} onValueChange={onToggleTheme} />
                </View>
                <Pressable onPress={onDismiss} style={styles.closeBtn}>
                    <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 14, fontWeight: "500" }}>
                        Close
                    </Text>
                </Pressable>
            </View>
        </>
    );

    if (inline) {
        return (
            <Animated.View style={{ width: panelWidth, overflow: "hidden", alignSelf: "stretch" }}>
                <View style={[styles.panel, { backgroundColor: theme.colors.surface, flex: 1 }]}>
                    {contents}
                </View>
            </Animated.View>
        );
    }

    return (
        <Portal>
            <Modal
                visible={visible}
                onDismiss={onDismiss}
                contentContainerStyle={[styles.modal, { backgroundColor: theme.colors.surface }]}
            >
                {contents}
            </Modal>
        </Portal>
    );
}

const styles = StyleSheet.create({
    modal: {
        width: 280,
        height: "100%",
        alignSelf: "flex-start",
        overflow: "hidden",
    },
    panel: {
        width: 280,
        overflow: "hidden",
    },
    headerGradient: {
        paddingTop: 52,
        paddingBottom: 20,
        paddingHorizontal: 20,
    },
    headerAvatar: {
        width: 52,
        height: 52,
        borderRadius: 26,
        backgroundColor: "rgba(255,255,255,0.2)",
        borderWidth: 2,
        borderColor: "rgba(255,255,255,0.4)",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 10,
    },
    headerAvatarGuest: {
        backgroundColor: "rgba(255,255,255,0.12)",
    },
    headerAvatarText: {
        color: "#FFFFFF",
        fontSize: 20,
        fontWeight: "700",
    },
    headerName: {
        color: "#FFFFFF",
        fontSize: 18,
        fontWeight: "700",
        letterSpacing: -0.3,
    },
    headerStatus: {
        color: "rgba(255,255,255,0.75)",
        fontSize: 12,
        marginTop: 2,
    },
    headerTags: {
        flexDirection: "row",
        gap: 8,
        marginTop: 12,
    },
    headerTag: {
        backgroundColor: "rgba(255,255,255,0.18)",
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    headerTagText: {
        color: "#FFFFFF",
        fontSize: 11,
        fontWeight: "600",
    },
    navSection: {
        marginTop: 8,
        marginBottom: 0,
    },
    item: {
        borderRadius: 10,
    },
    itemLabel: {},
    promoCard: {
        marginHorizontal: 14,
        marginTop: 4,
        marginBottom: 8,
        borderRadius: 16,
        overflow: "hidden",
        position: "relative",
        padding: 16,
    },
    promoAccentCircle: {
        position: "absolute",
        width: 72,
        height: 72,
        borderRadius: 36,
        top: -18,
        right: -18,
        opacity: 0.85,
    },
    promoContent: {
        position: "relative",
    },
    promoTitle: {
        fontSize: 14,
        fontWeight: "700",
        marginBottom: 4,
    },
    promoSub: {
        fontSize: 12,
        lineHeight: 17,
        marginBottom: 12,
        maxWidth: 170,
    },
    promoButton: {
        alignSelf: "flex-start",
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 8,
    },
    promoButtonText: {
        fontSize: 12,
        fontWeight: "700",
    },
    footer: {
        borderTopWidth: 1,
        paddingHorizontal: 14,
        paddingTop: 8,
        paddingBottom: 16,
        marginTop: "auto",
    },
    toggleRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 8,
        paddingHorizontal: 4,
    },
    closeBtn: {
        alignItems: "center",
        paddingVertical: 8,
    },
});
