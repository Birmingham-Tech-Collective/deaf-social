import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../app/AppNavigator";
import { View, Text, StyleSheet } from "react-native";

type Props = NativeStackScreenProps<RootStackParamList, "Home">;

export default function HomeScreen({ route }: Props) {
    const { mode } = route.params;

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Home</Text>
            <Text>You’re in: {mode.toUpperCase()} mode</Text>
            <Text style={styles.note}>
                Next: wire Google login (Cognito Hosted UI) and call /me.
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 24, gap: 12 },
    title: { fontSize: 28, fontWeight: "700" },
    note: { marginTop: 16, color: "#555" },
});