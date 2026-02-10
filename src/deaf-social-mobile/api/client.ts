import { getValidAccessToken } from "@/auth/auth";

type AuthMode = "none" | "optional" | "required";

type RequestOptions = {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    auth?: AuthMode;
    body?: unknown;
    headers?: Record<string, string>;
    query?: Record<string, string | number | boolean | undefined | null>;
};

const apiBase = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

function buildUrl(path: string, query?: RequestOptions["query"]) {
    if (!apiBase) throw new Error("Missing EXPO_PUBLIC_API_BASE_URL");
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    if (!query) return `${apiBase}${normalizedPath}`;

    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null) continue;
        params.set(key, String(value));
    }
    const qs = params.toString();
    return qs ? `${apiBase}${normalizedPath}?${qs}` : `${apiBase}${normalizedPath}`;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const {
        method = "GET",
        auth = "none",
        body,
        headers = {},
        query,
    } = options;

    let accessToken: string | null = null;
    if (auth !== "none") {
        accessToken = await getValidAccessToken();
        if (auth === "required" && !accessToken) {
            throw new Error("Missing access token");
        }
    }

    const requestHeaders: Record<string, string> = { ...headers };
    if (accessToken) {
        requestHeaders.Authorization = `Bearer ${accessToken}`;
    }

    let requestBody: BodyInit | undefined;
    if (body !== undefined) {
        if (body instanceof FormData) {
            requestBody = body;
        } else {
            requestHeaders["Content-Type"] = "application/json";
            requestBody = JSON.stringify(body);
        }
    }

    const url = buildUrl(path, query);
    const res = await fetch(url, {
        method,
        headers: requestHeaders,
        body: requestBody,
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`${method} ${path} failed: ${res.status} ${text}`);
    }

    if (res.status === 204) {
        return undefined as T;
    }

    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
        const text = await res.text();
        return text as unknown as T;
    }

    const data = await res.json();
    if (data && typeof data === "object" && "value" in data) {
        return (data as { value: T }).value;
    }
    return data as T;
}
