import * as AuthSession from "expo-auth-session";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { exchangeCodeForTokens, getAuthConfig } from "./auth";
import { storeCodeVerifier, getCodeVerifier, clearCodeVerifier } from "./pkceStorageHelpers";

export function useCognitoAuth() {
    const { clientId, discovery } = getAuthConfig();

    // Platform-specific redirect URI
    const redirectUri = Platform.OS === "web"
        ? (process.env.EXPO_PUBLIC_WEB_REDIRECT_URI ?? "https://d26yozp6iy29gt.cloudfront.net/auth")
        : AuthSession.makeRedirectUri({
              scheme: "deafsocialmobile",
              path: "auth",
          });

    console.log(`[Auth] Redirect URI (${Platform.OS}): ${redirectUri}`);

    const [error, setError] = useState<string | null>(null);
    const [isExchanging, setIsExchanging] = useState(false);

    const [request, response, promptAsync] = AuthSession.useAuthRequest(
        {
            clientId,
            redirectUri,
            responseType: AuthSession.ResponseType.Code,
            scopes: ["openid", "email", "profile"],
            usePKCE: true,
            // If you want to force Google immediately (skip Cognito Hosted UI buttons), uncomment:
            // extraParams: { identity_provider: "Google" },
        },
        discovery
    );

    // On web, the OAuth popup sends the code back via postMessage (handled by
    // maybeCompleteAuthSession in auth.tsx), which populates `response` here.
    useEffect(() => {
        if (Platform.OS !== "web") return;

        console.log("[Auth] Web response received:", {
            type: response?.type,
            hasCode: !!response?.params?.code,
            hasError: !!response?.params?.error,
        });

        if (response?.type !== "success") {
            if (response?.params?.error) {
                console.error("[Auth] OAuth error:", response.params.error, response.params.error_description);
                setError(`OAuth error: ${response.params.error}`);
            }
            return;
        }

        const code = response.params?.code;
        if (!code) {
            console.error("[Auth] No authorization code in response");
            setError("No authorization code received");
            return;
        }

        setIsExchanging(true);
        (async () => {
            try {
                console.log("[Auth] Starting token exchange with code:", code.substring(0, 10) + "...");
                const codeVerifier = await getCodeVerifier();
                console.log("[Auth] Code verifier retrieved:", !!codeVerifier);
                if (!codeVerifier) throw new Error("Missing PKCE code_verifier");

                await exchangeCodeForTokens(code, codeVerifier, redirectUri);
                console.log("[Auth] Token exchange successful");
                await clearCodeVerifier();
                router.replace({ pathname: "/home", params: { mode: "auth" } });
            } catch (e: any) {
                console.error("[Auth] Token exchange failed:", e?.message ?? String(e));
                setError(e?.message ?? String(e));
            } finally {
                setIsExchanging(false);
            }
        })();
    }, [response]);

    async function signIn() {
        setError(null);
        if (request?.codeVerifier) {
            await storeCodeVerifier(request.codeVerifier);
        }
        await promptAsync();
    }

    return {
        requestReady: !!request,
        redirectUri,
        signIn,
        error,
        isExchanging,
    };
}
