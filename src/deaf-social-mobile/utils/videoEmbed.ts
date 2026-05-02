export type VideoPlatform = "youtube" | "instagram" | "facebook";

export function detectVideoPlatform(url: string): VideoPlatform | null {
    try {
        const parsed = new URL(url);
        const hostname = parsed.hostname.replace(/^www\./, "");

        if (hostname === "youtube.com" || hostname === "youtu.be") {
            const videoId = hostname === "youtu.be"
                ? parsed.pathname.slice(1).split("/")[0]
                : parsed.searchParams.get("v");
            return videoId ? "youtube" : null;
        }

        if (hostname === "instagram.com") {
            return /^\/(p|reel)\/[^/]+/.test(parsed.pathname) ? "instagram" : null;
        }

        if (hostname === "facebook.com" || hostname === "fb.watch") {
            if (hostname === "fb.watch") return "facebook";
            return (parsed.searchParams.get("v") || /\/videos\/\d+/.test(parsed.pathname))
                ? "facebook"
                : null;
        }

        return null;
    } catch {
        return null;
    }
}

export const platformLabel: Record<VideoPlatform, string> = {
    youtube: "YouTube",
    instagram: "Instagram",
    facebook: "Facebook",
};
