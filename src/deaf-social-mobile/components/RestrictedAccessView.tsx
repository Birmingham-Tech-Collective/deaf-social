import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Appbar, Avatar, Text, useTheme } from "react-native-paper";

type RestrictedAccessViewProps = {
    title?: string;
    message?: string;
    showBackButton?: boolean;
    onBackPress?: () => void;
    showMenu?: boolean;
    onMenuPress?: () => void;
};

export function RestrictedAccessView({
    title = "Access Restricted",
    message = "Your access to this application has been restricted.",
    showBackButton = false,
    onBackPress,
    showMenu = false,
    onMenuPress,
}: RestrictedAccessViewProps) {
    const theme = useTheme();

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
            <Appbar.Header>
                {showBackButton && <Appbar.BackAction onPress={onBackPress} />}
                {showMenu && <Appbar.Action icon="menu" onPress={onMenuPress} />}
                <Appbar.Content title="Deaf Social" />
            </Appbar.Header>
            <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
                <Avatar.Icon
                    size={80}
                    icon="lock"
                    style={{ backgroundColor: theme.colors.surfaceVariant }}
                    color={theme.colors.onSurfaceVariant}
                />
                <Text variant="titleLarge" style={{ marginBottom: 8, marginTop: 16 }}>
                    {title}
                </Text>
                <Text
                    variant="bodyMedium"
                    style={{ color: theme.colors.onSurfaceVariant, textAlign: "center", paddingHorizontal: 16 }}
                >
                    {message}
                </Text>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: {
        flex: 1,
    },
    container: {
        flex: 1,
        padding: 16,
        gap: 12,
    },
});
