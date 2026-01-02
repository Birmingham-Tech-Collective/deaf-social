/**
 * --- PKCE storage helpers ---
 * We store code_verifier when starting login, then read it here.
 */
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const VERIFIER_KEY = "pkce_code_verifier_v1";

export async function setItem(key: string, value: string) {
    if (Platform.OS === "web") localStorage.setItem(key, value);
    else await SecureStore.setItemAsync(key, value);
}
export async function getItem(key: string) {
    if (Platform.OS === "web") return localStorage.getItem(key);
    return SecureStore.getItemAsync(key);
}
export async function removeItem(key: string) {
    if (Platform.OS === "web") localStorage.removeItem(key);
    else await SecureStore.deleteItemAsync(key);
}

export async function getCodeVerifier() {
    return getItem(VERIFIER_KEY);
}
export async function clearCodeVerifier() {
    return removeItem(VERIFIER_KEY);
}
export async function storeCodeVerifier(verifier: string) {
    return setItem(VERIFIER_KEY, verifier);
}
