import { apiFetch } from "@/api/client";

export type MeResponse = {
    id: string;
    email?: string;
    name?: string;
};

export async function fetchMe(): Promise<MeResponse> {
    return apiFetch<MeResponse>("/me", { auth: "required" });
}
