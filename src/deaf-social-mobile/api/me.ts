const apiBase = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

export type MeResponse = {
    id: string;
    email?: string;
    name?: string;
};

export async function fetchMe(accessToken: string): Promise<MeResponse> {
    if (!apiBase) throw new Error("Missing EXPO_PUBLIC_API_BASE_URL");

    console.log(`${apiBase}`);
    const res = await fetch(`${apiBase}/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`GET /me failed: ${res.status} ${text}`);
    }

    return res.json();
}