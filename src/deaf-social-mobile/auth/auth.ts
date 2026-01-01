import * as SecureStore from "expo-secure-store";

export type Tokens = {
    accessToken: string;
    idToken?: string;
    refreshToken?: string;
    expiresAt: number; // epoch seconds
};

const TOKENS_KEY = "auth_tokens_v1";

export function getAuthConfig() {
    const domain = (process.env.EXPO_PUBLIC_COGNITO_DOMAIN ?? "").replace(/\/$/, "");
    const clientId = process.env.EXPO_PUBLIC_COGNITO_CLIENT_ID ?? "";
    if (!domain) throw new Error("Missing EXPO_PUBLIC_COGNITO_DOMAIN");
    if (!clientId) throw new Error("Missing EXPO_PUBLIC_COGNITO_CLIENT_ID");

    return {
        domain,
        clientId,
        discovery: {
            authorizationEndpoint: `${domain}/oauth2/authorize`,
            tokenEndpoint: `${domain}/oauth2/token`,
        },
    };
}

export function nowSeconds() {
    return Math.floor(Date.now() / 1000);
}

export function isTokenValid(tokens: Tokens | null) {
    return !!tokens && tokens.expiresAt > nowSeconds() + 30;
}

export async function getStoredTokens(): Promise<Tokens | null> {
    const raw = await SecureStore.getItemAsync(TOKENS_KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
}

export async function saveTokens(tokens: Tokens) {
    await SecureStore.setItemAsync(TOKENS_KEY, JSON.stringify(tokens));
}

export async function clearTokens() {
    await SecureStore.deleteItemAsync(TOKENS_KEY);
}
