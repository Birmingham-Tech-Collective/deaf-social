import { Image, Pressable, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

const GRADIENT_PALETTES: [string, string][] = [
    ["#6366f1", "#a855f7"],
    ["#3b82f6", "#06b6d4"],
    ["#10b981", "#3b82f6"],
    ["#f59e0b", "#ef4444"],
    ["#ec4899", "#8b5cf6"],
    ["#14b8a6", "#6366f1"],
    ["#f97316", "#ec4899"],
    ["#84cc16", "#06b6d4"],
];

function getPalette(title: string): [string, string] {
    let hash = 0;
    for (let i = 0; i < title.length; i++) {
        hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
    }
    return GRADIENT_PALETTES[hash % GRADIENT_PALETTES.length];
}

type EventCardCoverProps = {
    title: string;
    imageUrl?: string | null;
    height?: number;
    onPress?: () => void;
};

export function EventCardCover({ title, imageUrl, height = 110, onPress }: EventCardCoverProps) {
    const coverStyle = { height };

    const content = imageUrl
        ? <Image source={{ uri: imageUrl }} style={coverStyle} resizeMode="cover" />
        : (() => {
            const [colorA, colorB] = getPalette(title);
            return (
                <LinearGradient
                    colors={[colorA, colorB]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={coverStyle}
                />
            );
        })();

    if (onPress) {
        return <Pressable onPress={onPress}>{content}</Pressable>;
    }

    return content;
}
