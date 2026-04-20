import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { Platform, View, Text } from "react-native";
import { exchangeCodeForTokens } from "@/auth/auth";
import * as pkceStorageHelpers from "@/auth/pkceStorageHelpers";

// On web, when this page loads inside the OAuth popup, this sends a postMessage
// back to the opener (main window) so useAuthRequest's response gets populated.
WebBrowser.maybeCompleteAuthSession();

export default function AuthCallback() {
    const { code, error, error_description } = useLocalSearchParams<{
        code?: string;
        error?: string;
        error_description?: string;
    }>();

    useEffect(() => {
        // On web the exchange is handled in useCognitoAuth via useAuthRequest's response.
        // maybeCompleteAuthSession() above already sent the code to the main window.
        if (Platform.OS === "web") return;

        (async () => {
            try {
                if (!code) {
                    const detail = error_description ? `: ${error_description}` : "";
                    throw new Error(error ? `${error}${detail}` : "Missing auth code");
                }

                const redirectUri = AuthSession.makeRedirectUri({
                    scheme: "deafsocialmobile",
                    path: "auth",
                });

                const codeVerifier = await pkceStorageHelpers.getCodeVerifier();
                if (!codeVerifier) throw new Error("Missing PKCE code_verifier (login must store it)");

                await exchangeCodeForTokens(code, codeVerifier, redirectUri);
                await pkceStorageHelpers.clearCodeVerifier();
                router.replace({ pathname: "/home", params: { mode: "auth" } });
            } catch (e: any) {
                router.replace({ pathname: "/home", params: { mode: "guest" } });
                console.error(e?.message ?? e);
            }
        })();
    }, [code]);

    return (
        <View style={{ flex: 1, padding: 24, justifyContent: "center" }}>
            <Text>Signing you in…</Text>
        </View>
    );
}
