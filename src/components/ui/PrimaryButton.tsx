import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SoftPressable } from "./SoftPressable";
import { colors, fonts, radius } from "../../theme";

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
};

export function PrimaryButton({ label, onPress, disabled, busy, icon }: Props) {
  const off = Boolean(disabled) && !busy;
  return (
    <SoftPressable
      style={[styles.btn, off && styles.off]}
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {busy ? (
        <ActivityIndicator color={colors.white} />
      ) : (
        <View style={styles.row}>
          <Text style={styles.label}>{label}</Text>
          {icon ? <Ionicons name={icon} size={18} color={colors.white} /> : null}
        </View>
      )}
    </SoftPressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    alignSelf: "stretch",
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  off: { backgroundColor: colors.continueDisabled },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { color: colors.white, fontFamily: fonts.bold, fontSize: 16 },
});
