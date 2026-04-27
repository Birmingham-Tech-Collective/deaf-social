import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

async function storageGet(key: string): Promise<string | null> {
    if (Platform.OS === "web") return localStorage.getItem(key);
    return SecureStore.getItemAsync(key);
}

async function storageSet(key: string, value: string): Promise<void> {
    if (Platform.OS === "web") { localStorage.setItem(key, value); return; }
    return SecureStore.setItemAsync(key, value);
}

async function storageDelete(key: string): Promise<void> {
    if (Platform.OS === "web") { localStorage.removeItem(key); return; }
    return SecureStore.deleteItemAsync(key);
}

export type Tokens = {
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: number; // epoch seconds
};

const TOKENS_KEY = "auth_tokens_v1";
const ACCESS_TOKEN_CHUNK_PREFIX = "auth_access_token_chunk_";
const ACCESS_TOKEN_CHUNK_SIZE = 1800;
let sessionAccessToken: string | null = null;
let sessionExpiresAt = 0;

type TokenChangeCallback = () => void;
const tokenChangeListeners: TokenChangeCallback[] = [];

export function addTokenChangeListener(callback: TokenChangeCallback) {
    tokenChangeListeners.push(callback);
    return () => {
        const index = tokenChangeListeners.indexOf(callback);
        if (index > -1) tokenChangeListeners.splice(index, 1);
    };
}

function notifyTokenChange() {
    tokenChangeListeners.forEach(cb => cb());
}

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
    return !!tokens && (tokens.expiresAt ?? 0) > nowSeconds() + 30;
}

export async function getStoredTokens(): Promise<Tokens | null> {
    const raw = await storageGet(TOKENS_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Tokens & { accessTokenChunks?: number };
    if (stored.accessTokenChunks && stored.accessTokenChunks > 0) {
        const chunks: string[] = [];
        for (let i = 0; i < stored.accessTokenChunks; i += 1) {
            const chunk = await storageGet(`${ACCESS_TOKEN_CHUNK_PREFIX}${i}`);
            if (!chunk) return stored;
            chunks.push(chunk);
        }
        stored.accessToken = chunks.join("");
    }
    return stored;
}

export async function saveTokens(tokens: Tokens) {
    const meta: Tokens & { accessTokenChunks?: number } = {
        refreshToken: tokens.refreshToken,
        expiresAt: tokens.expiresAt,
    };

    if (tokens.accessToken) {
        const chunks: string[] = [];
        for (let i = 0; i < tokens.accessToken.length; i += ACCESS_TOKEN_CHUNK_SIZE) {
            chunks.push(tokens.accessToken.slice(i, i + ACCESS_TOKEN_CHUNK_SIZE));
        }
        for (let i = 0; i < chunks.length; i += 1) {
            await storageSet(`${ACCESS_TOKEN_CHUNK_PREFIX}${i}`, chunks[i]);
        }
        meta.accessTokenChunks = chunks.length;
        sessionAccessToken = tokens.accessToken;
        sessionExpiresAt = tokens.expiresAt ?? 0;
    }

    await storageSet(TOKENS_KEY, JSON.stringify(meta));
}

export async function clearTokens(queryClient?: { invalidateQueries: (options: any) => Promise<void> }) {
    const stored = await getStoredTokens();
    const chunkCount = (stored as { accessTokenChunks?: number } | null)?.accessTokenChunks ?? 0;
    for (let i = 0; i < chunkCount; i += 1) {
        await storageDelete(`${ACCESS_TOKEN_CHUNK_PREFIX}${i}`);
    }
    await storageDelete(TOKENS_KEY);
    sessionAccessToken = null;
    sessionExpiresAt = 0;
    notifyTokenChange();

    if (queryClient) {
        queryClient.invalidateQueries({ queryKey: ["me"] });
        queryClient.invalidateQueries({ queryKey: ["events"] });
        queryClient.invalidateQueries({ queryKey: ["event"] });
        queryClient.invalidateQueries({ queryKey: ["featureFlags"] });
    }
}

export function setSessionAccessToken(accessToken: string, expiresAt: number) {
    sessionAccessToken = accessToken;
    sessionExpiresAt = expiresAt;
}

export async function exchangeCodeForTokens(
    code: string,
    codeVerifier: string,
    redirectUri: string
): Promise<void> {
    const { domain, clientId } = getAuthConfig();

    console.log("[Token Exchange] Starting with:", {
        domain,
        clientId: clientId.substring(0, 10) + "...",
        redirectUri,
        codeLength: code.length,
        verifierLength: codeVerifier.length,
    });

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

    console.log("[Token Exchange] Response status:", tokenRes.status);

    if (!tokenRes.ok) {
        const text = await tokenRes.text();
        console.error("[Token Exchange] Token endpoint error:", text);
        throw new Error(`Token exchange failed (${tokenRes.status}): ${text}`);
    }

    const tokenJson = await tokenRes.json();
    console.log("[Token Exchange] Received tokens:", {
        hasAccessToken: !!tokenJson.access_token,
        hasRefreshToken: !!tokenJson.refresh_token,
        expiresIn: tokenJson.expires_in,
    });

    const expiresIn = Number(tokenJson.expires_in ?? 3600);
    const expiresAt = nowSeconds() + expiresIn;
    await saveTokens({
        accessToken: tokenJson.access_token,
        refreshToken: tokenJson.refresh_token,
        expiresAt,
    });
    setSessionAccessToken(tokenJson.access_token, expiresAt);
    console.log("[Token Exchange] Tokens saved successfully");
}

export async function getValidAccessToken(): Promise<string | null> {
    if (sessionAccessToken && sessionExpiresAt > nowSeconds() + 30) {
        return sessionAccessToken;
    }

    const stored = await getStoredTokens();
    if (stored?.accessToken && (stored.expiresAt ?? 0) > nowSeconds() + 30) {
        sessionAccessToken = stored.accessToken;
        sessionExpiresAt = stored.expiresAt ?? 0;
        return sessionAccessToken;
    }
    if (!stored?.refreshToken) return null;

    const { domain, clientId } = getAuthConfig();
    const tokenRes = await fetch(`${domain}/oauth2/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            grant_type: "refresh_token",
            client_id: clientId,
            refresh_token: stored.refreshToken,
        }).toString(),
    });

    if (!tokenRes.ok) {
        return null;
    }

    const tokenJson = await tokenRes.json();
    const expiresIn = Number(tokenJson.expires_in ?? 3600);
    sessionAccessToken = tokenJson.access_token;
    sessionExpiresAt = nowSeconds() + expiresIn;

    if (tokenJson.refresh_token) {
        await saveTokens({ refreshToken: tokenJson.refresh_token });
    }

    return sessionAccessToken;
}
