import { useWindowDimensions } from "react-native";

export function useResponsiveLayout() {
    const { width } = useWindowDimensions();
    const isWide = width >= 900;
    const numColumns = isWide ? 3 : 1;

    return { isWide, numColumns, width };
}
