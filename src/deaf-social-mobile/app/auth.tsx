import * as AuthSession from "expo-auth-session";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { View, Text } from "react-native";
import { getAuthConfig, saveTokens, setSessionAccessToken } from "@/auth/auth";
import * as pkceStorageHelpers from "@/auth/pkceStorageHelpers";

function nowSeconds() {
    return Math.floor(Date.now() / 1000);
}

export default function AuthCallback() {
    const { code, error, error_description } = useLocalSearchParams<{
        code?: string;
        error?: string;
        error_description?: string;
    }>();

    useEffect(() => {
        (async () => {
            try {
                const { domain, clientId } = getAuthConfig();
                if (!code) {
                    const detail = error_description ? `: ${error_description}` : "";
                    throw new Error(error ? `${error}${detail}` : "Missing auth code");
                }

                const redirectUri = AuthSession.makeRedirectUri({
                    scheme: "deafsocialmobile",
                    path: "auth",
                });

                // IMPORTANT:
                // With Expo Go tunnel/LAN, AuthSession won't auto-track the PKCE code_verifier across a route reload
                // unless you initiated the request using useAuthRequest.
                // So for this callback-route approach, we must store the code_verifier before redirect.
                //
                // If you haven't stored it yet, see step 2 below.
                const codeVerifier = await pkceStorageHelpers.getCodeVerifier(); // you implement this (below)
                if (!codeVerifier) throw new Error("Missing PKCE code_verifier (login must store it)");

                const tokenRes = await fetch(`${domain}/oauth2/token`, {
                    method: "POST",
                    headers: { "Content-Type": "application/x-www-form-urlencoded" },
                    body: new URLSearchParams({
                        grant_type: "authorization_code",
                        client_id: clientId,
                        code,
                        redirect_uri: redirectUri,
                        code_verifier: codeVerifier,
                    }).toString(),
                });

                if (!tokenRes.ok) {
                    const text = await tokenRes.text();
                    throw new Error(`Token exchange failed: ${text}`);
                }

                const tokenJson = await tokenRes.json();
                const expiresIn = Number(tokenJson.expires_in ?? 3600);
                const expiresAt = nowSeconds() + expiresIn;

                await saveTokens({
                    accessToken: tokenJson.access_token,
                    refreshToken: tokenJson.refresh_token,
                    expiresAt,
                });
                setSessionAccessToken(tokenJson.access_token, expiresAt);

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

