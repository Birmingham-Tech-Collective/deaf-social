import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../app/AppNavigator";
import { View, Text, Pressable, StyleSheet } from "react-native";

type Props = NativeStackScreenProps<RootStackParamList, "Welcome">;

export default function WelcomeScreen({ navigation }: Props) {
    return (
        <View style={styles.container}>
            <Text style={styles.title}>Welcome</Text>

            <Pressable
                style={styles.primary}
                onPress={() => {
                    // Placeholder: we’ll wire Cognito Hosted UI later
                    navigation.navigate("Home", { mode: "auth" });
                }}
            >
                <Text style={styles.primaryText}>Continue with Google</Text>
            </Pressable>

            <Pressable
                style={styles.secondary}
                onPress={() => navigation.navigate("Home", { mode: "guest" })}
            >
                <Text style={styles.secondaryText}>Continue as Guest</Text>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 24, justifyContent: "center", gap: 12 },
    title: { fontSize: 28, fontWeight: "700", marginBottom: 24 },
    primary: {
        backgroundColor: "black",
        paddingVertical: 14,
        borderRadius: 10,
        alignItems: "center",
    },
    primaryText: { color: "white", fontSize: 16, fontWeight: "600" },
    secondary: {
        borderWidth: 1,
        borderColor: "#999",
        paddingVertical: 14,
        borderRadius: 10,
        alignItems: "center",
    },
    secondaryText: { color: "black", fontSize: 16, fontWeight: "600" },
});