import { useId, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { Button, HelperText, Text, useTheme } from "react-native-paper";
import { spacing } from "@/styles/spacing";

type Props = {
    value: Date | null;
    onChange: (date: Date) => void;
    label?: string;
};

export function EventDateTimePicker({ value, onChange, label = "Start date/time" }: Props) {
    const theme = useTheme();
    const isWeb = Platform.OS === "web";
    const isAndroid = Platform.OS === "android";
    const [showPicker, setShowPicker] = useState(false);
    const [textValue, setTextValue] = useState(value ? value.toISOString().slice(0, 16) : "");
    // Unique id so the visible label can be programmatically associated with the
    // web <input> via aria-labelledby (WCAG 4.1.2). Reusing the visible text keeps
    // the accessible name in sync with what sighted users see.
    const labelId = useId();

    const isDark = theme.dark;
    const DateTimePicker = isWeb || isAndroid
        ? null
        : require("@react-native-community/datetimepicker").default;
    const DateTimePickerAndroid = isAndroid
        ? require("@react-native-community/datetimepicker").DateTimePickerAndroid
        : null;

    const openAndroidPicker = async () => {
        if (!DateTimePickerAndroid) return;
        const current = value ?? new Date();
        let selectedDate = current;
        await new Promise<void>((resolve) => {
            DateTimePickerAndroid.open({
                value: current,
                mode: "date",
                onChange: (_: any, date?: Date) => {
                    if (date) {
                        const next = new Date(date);
                        next.setHours(current.getHours(), current.getMinutes(), 0, 0);
                        selectedDate = next;
                        onChange(next);
                    }
                    resolve();
                },
            });
        });
        await new Promise<void>((resolve) => {
            DateTimePickerAndroid.open({
                value: selectedDate,
                mode: "time",
                onChange: (_: any, time?: Date) => {
                    if (time) {
                        const next = new Date(selectedDate);
                        next.setHours(time.getHours(), time.getMinutes(), 0, 0);
                        selectedDate = next;
                        onChange(next);
                    }
                    resolve();
                },
            });
        });
    };

    if (isWeb) {
        return (
            <View style={styles.webWrapper}>
                <Text nativeID={labelId} variant="labelSmall" style={[styles.webLabel, { color: theme.colors.onSurfaceVariant }]}>
                    {label}
                </Text>
                {/* @ts-ignore — raw HTML input is valid on React Native Web */}
                <input
                    type="datetime-local"
                    aria-labelledby={labelId}
                    value={textValue}
                    onChange={(e: any) => {
                        const val = e.target.value;
                        setTextValue(val);
                        const d = new Date(val);
                        if (!Number.isNaN(d.getTime())) onChange(d);
                    }}
                    style={{
                        width: "100%",
                        padding: 14,
                        fontSize: 16,
                        borderRadius: 4,
                        border: `1px solid ${theme.colors.outline}`,
                        backgroundColor: theme.colors.surface,
                        color: theme.colors.onSurface,
                        boxSizing: "border-box",
                        colorScheme: isDark ? "dark" : "light",
                    } as any}
                />
            </View>
        );
    }

    return (
        <>
            <View style={styles.row}>
                <View style={styles.info}>
                    <Text variant="labelLarge">{label}</Text>
                    <Text variant="bodyMedium">
                        {value ? value.toLocaleString() : "Select date and time"}
                    </Text>
                </View>
                <Button
                    mode="outlined"
                    onPress={() => isAndroid ? openAndroidPicker() : setShowPicker(true)}
                >
                    Pick
                </Button>
            </View>
            <HelperText type="info" visible>
                Time will be saved in UTC with your local timezone.
            </HelperText>
            {showPicker && DateTimePicker && (
                <DateTimePicker
                    value={value ?? new Date()}
                    mode="datetime"
                    display={Platform.OS === "ios" ? "spinner" : "default"}
                    onChange={(_: any, date?: Date) => {
                        setShowPicker(false);
                        if (date) onChange(date);
                    }}
                />
            )}
        </>
    );
}

const styles = StyleSheet.create({
    webWrapper: {
        gap: spacing.sm,
    },
    webLabel: {
        paddingHorizontal: spacing.xs,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.md,
    },
    info: {
        flex: 1,
        gap: spacing.xs,
    },
});
