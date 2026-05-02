import { Platform, View } from "react-native";
import { Text, useTheme } from "react-native-paper";
import { parseVideoUrl } from "@/utils/videoEmbed";

type Props = {
    videoUrl: string;
};

export function EventVideoPlayer({ videoUrl }: Props) {
    const theme = useTheme();
    const info = parseVideoUrl(videoUrl);

    if (!info) {
        return (
            <Text style={{ color: theme.colors.onSurfaceVariant }}>
                Video unavailable
            </Text>
        );
    }

    if (Platform.OS === "web") {
        return (
            <View style={{ width: "100%", height: 220 }}>
                <iframe
                    src={info.embedUrl}
                    style={{ width: "100%", height: "100%", border: "none" }}
                    allowFullScreen
                />
            </View>
        );
    }

    const WebView = require("react-native-webview").WebView;
    return (
        <WebView
            source={{ uri: info.embedUrl }}
            style={{ width: "100%", height: 220 }}
            allowsFullscreenVideo
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
        />
    );
}
