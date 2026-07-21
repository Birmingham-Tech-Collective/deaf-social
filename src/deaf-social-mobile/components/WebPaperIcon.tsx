import { View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

type WebIconProps = {
    name: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
    color: string;
    size: number;
    direction: "rtl" | "ltr";
    allowFontScaling?: boolean;
    testID?: string;
};

/**
 * Passed to PaperProvider's `settings.icon` (web only — see app/_layout.tsx).
 *
 * react-native-paper's default web icon renders a bare `role="img"` element with
 * no accessible name (components/MaterialCommunityIcon.js), which axe-core flags
 * under WCAG 1.1.1 even when the surrounding IconButton/Appbar.Action already has
 * an accessibilityLabel — an aria-label on an ancestor does not suppress a
 * descendant's own role="img" name requirement.
 *
 * On native, Paper already hides the glyph from the accessibility tree
 * (accessibilityElementsHidden + importantForAccessibility="no-hide-descendants"),
 * deferring the name to the parent. This restores that same behaviour on web via
 * aria-hidden, so every icon across the app is presentational and the accessible
 * name always comes from the interactive element's own label or adjacent text.
 *
 * Lowercase name is deliberate: react-native-paper invokes `settings.icon` as a
 * plain factory call (`icon({...})`), not as JSX — a PascalCase name makes the
 * React Compiler treat this as a component and inject a memoization hook, which
 * then throws "Invalid hook call" because it never runs inside React's render
 * dispatch. Paper's own equivalent isn't compiled (it ships from node_modules,
 * which Metro excludes from the compiler), so it never hits this.
 */
export function webPaperIcon({ name, color, size, direction, allowFontScaling, testID }: WebIconProps) {
    return (
        <View aria-hidden focusable={false} pointerEvents="none">
            <MaterialCommunityIcons
                name={name}
                color={color}
                size={size}
                allowFontScaling={allowFontScaling}
                testID={testID}
                style={{ transform: [{ scaleX: direction === "rtl" ? -1 : 1 }], lineHeight: size }}
                selectable={false}
            />
        </View>
    );
}
