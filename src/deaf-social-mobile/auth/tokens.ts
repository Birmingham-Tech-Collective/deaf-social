import * as SecureStore from "expo-secure-store";

export type Tokens = {
    accessToken: string;
    idToken?: string;
    refreshToken?: string;
    expiresAt: number; // epoch seconds
};

const KEY = "auth_tokens_v1";

export async function saveTokens(tokens: Tokens) {
    await SecureStore.setItemAsync(KEY, JSON.stringify(tokens));
}

export async function getTokens(): Promise<Tokens | null> {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
}

export async function clearTokens() {
    await SecureStore.deleteItemAsync(KEY);
}
