export type VideoInfo = {
    platform: "youtube" | "instagram" | "facebook";
    embedUrl: string;
};

export function parseVideoUrl(url: string): VideoInfo | null {
    try {
        const parsed = new URL(url);
        const hostname = parsed.hostname.replace(/^www\./, "");

        // YouTube
        if (hostname === "youtube.com" || hostname === "youtu.be") {
            let videoId: string | null = null;
            if (hostname === "youtu.be") {
                videoId = parsed.pathname.slice(1).split("/")[0] || null;
            } else {
                videoId = parsed.searchParams.get("v");
            }
            if (videoId) {
                return {
                    platform: "youtube",
                    embedUrl: `https://www.youtube.com/embed/${videoId}`,
                };
            }
        }

        // Instagram
        if (hostname === "instagram.com") {
            const match = parsed.pathname.match(/^\/(p|reel)\/([^/]+)/);
            if (match) {
                const code = match[2];
                return {
                    platform: "instagram",
                    embedUrl: `https://www.instagram.com/p/${code}/embed/`,
                };
            }
        }

        // Facebook
        if (hostname === "facebook.com" || hostname === "fb.watch") {
            // fb.watch short URLs — embed the original URL directly
            if (hostname === "fb.watch") {
                return {
                    platform: "facebook",
                    embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&width=500&show_text=false`,
                };
            }
            const watchId = parsed.searchParams.get("v");
            const videoPathMatch = parsed.pathname.match(/\/videos\/(\d+)/);
            if (watchId || videoPathMatch) {
                return {
                    platform: "facebook",
                    embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&width=500&show_text=false`,
                };
            }
        }

        return null;
    } catch {
        return null;
    }
}
