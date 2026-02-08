import * as AuthSession from "expo-auth-session";
import { useState } from "react";
import { getAuthConfig } from "./auth";
import {storeCodeVerifier} from "./pkceStorageHelpers";

export function useCognitoAuth() {
    const { clientId, discovery } = getAuthConfig();

    const redirectUri = AuthSession.makeRedirectUri({
        scheme: "deafsocialmobile",
        path: "auth",
    });

    console.log(redirectUri);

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

    async function signIn() {
        setError(null);
        // This replaces the old startAsync()
        if (request?.codeVerifier ) {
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
