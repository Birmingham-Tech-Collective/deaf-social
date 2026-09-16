import { Image, Pressable, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, Pattern, Rect, Line } from "react-native-svg";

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

/** Diagonal stripe overlay rendered via SVG pattern */
function DiagonalStripes({ width, height }: { width: number; height: number }) {
    const gap = 14;   // distance between stripe centres
    const stroke = 2; // stripe thickness
    return (
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            <Defs>
                <Pattern
                    id="diag"
                    patternUnits="userSpaceOnUse"
                    width={gap}
                    height={gap}
                    patternTransform="rotate(45)"
                >
                    <Line
                        x1="0" y1="0"
                        x2="0" y2={gap}
                        stroke="rgba(255,255,255,0.18)"
                        strokeWidth={stroke}
                    />
                </Pattern>
            </Defs>
            <Rect width={width} height={height} fill="url(#diag)" />
        </Svg>
    );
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
        ? (
            <Image
                source={{ uri: imageUrl }}
                style={coverStyle}
                resizeMode="cover"
                accessibilityLabel={`Cover image for ${title}`}
            />
        )
        : (() => {
            const [colorA, colorB] = getPalette(title);
            return (
                <View style={coverStyle} aria-hidden focusable={false} pointerEvents="none">
                    <LinearGradient
                        colors={[colorA, colorB]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={StyleSheet.absoluteFill}
                    />
                    {/* Diagonal stripe texture — width capped large enough to fill any card */}
                    <DiagonalStripes width={800} height={height} />
                </View>
            );
        })();

    if (onPress) {
        return <Pressable onPress={onPress}>{content}</Pressable>;
    }

    return content;
}
