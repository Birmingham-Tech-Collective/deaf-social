import { apiFetch } from "@/api/client";

export async function fetchFeatureFlags(): Promise<Record<string, boolean>> {
    return apiFetch<Record<string, boolean>>("/me/feature-flags", { auth: "required" });
}
