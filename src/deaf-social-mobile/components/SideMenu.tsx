import { Animated, Easing, StyleSheet, View } from "react-native";
import { useEffect, useRef } from "react";
import { Avatar, Button, Drawer, Modal, Portal, Switch, Text, useTheme } from "react-native-paper";

type SideMenuProps = {
    visible: boolean;
    userName: string;
    onDismiss: () => void;
    onSignOut?: () => void;
    onSignIn?: () => void;
    onCreateEvent?: () => void;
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
    isDark,
    onToggleTheme,
    inline,
}: SideMenuProps) {
    const theme = useTheme();
    const labelColor = theme.colors.onSurface;

    const panelWidth = useRef(new Animated.Value(visible ? 280 : 0)).current;

    useEffect(() => {
        Animated.timing(panelWidth, {
            toValue: visible ? 280 : 0,
            duration: 250,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
        }).start();
    }, [visible]);

    const contents = (
        <>
            <View style={styles.header}>
                {onSignOut ? (
                    <Avatar.Text
                        size={40}
                        label={userName.slice(0, 1).toUpperCase()}
                        style={[styles.avatar, { backgroundColor: theme.colors.tertiary }]}
                        labelStyle={[styles.avatarLabel, { color: theme.colors.onTertiary }]}
                    />
                ) : (
                    <Avatar.Icon
                        size={40}
                        icon="account"
                        style={[styles.avatar, { backgroundColor: theme.colors.surfaceVariant }]}
                        color={theme.colors.onSurfaceVariant}
                    />
                )}
                <Text variant="titleMedium" style={[styles.title, { color: labelColor }]}>
                    {userName}
                </Text>
                <Text variant="labelSmall" style={[styles.subtitle, { color: theme.colors.primary }]}>
                    {onSignOut ? "Signed in" : "Browsing as guest"}
                </Text>
            </View>

            <Drawer.Section>
                {onCreateEvent && (
                    <Drawer.Item
                        label="Create event"
                        onPress={onCreateEvent}
                        labelStyle={[styles.itemLabel, { color: labelColor }]}
                        style={[styles.item, { backgroundColor: theme.colors.surfaceVariant }]}
                    />
                )}
                <Drawer.Item
                    label="Settings"
                    onPress={() => {}}
                    labelStyle={[styles.itemLabel, { color: labelColor }]}
                    style={[styles.item, { backgroundColor: theme.colors.surfaceVariant }]}
                />
                {onSignOut && (
                    <Drawer.Item
                        label="Sign out"
                        onPress={onSignOut}
                        labelStyle={[styles.itemLabel, { color: labelColor }]}
                        style={[styles.item, { backgroundColor: theme.colors.surfaceVariant }]}
                    />
                )}
                {onSignIn && !onSignOut && (
                    <Drawer.Item
                        label="Sign in"
                        onPress={onSignIn}
                        labelStyle={[styles.itemLabel, { color: labelColor }]}
                        style={[styles.item, { backgroundColor: theme.colors.surfaceVariant }]}
                    />
                )}
            </Drawer.Section>

            <View style={styles.toggleRow}>
                <Text variant="bodyMedium" style={[styles.itemLabel, { color: labelColor }]}>
                    Dark mode
                </Text>
                <Switch value={isDark} onValueChange={onToggleTheme} />
            </View>

            <Button mode="text" onPress={onDismiss} textColor={labelColor}>
                Close
            </Button>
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
        padding: 20,
        alignSelf: "flex-start",
    },
    panel: {
        width: 280,
        padding: 20,
    },
    header: {
        gap: 6,
        marginBottom: 24,
    },
    avatar: {},
    avatarLabel: {},
    title: {},
    subtitle: {},
    item: {
        borderRadius: 10,
        paddingLeft: 0,
    },
    itemLabel: {},
    toggleRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 8,
        paddingHorizontal: 4,
    },
});
