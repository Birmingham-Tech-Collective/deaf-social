import { Stack } from "expo-router";
import * as WebBrowser from "expo-web-browser";

WebBrowser.maybeCompleteAuthSession();

export default function Layout() {
    return (
        <Stack>
            <Stack.Screen name="index" options={{ title: "Deaf Social" }} />
            <Stack.Screen name="home" options={{ title: "Home" }} />
        </Stack>
    );
}