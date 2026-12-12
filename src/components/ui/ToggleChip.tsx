import React from "react";
import { StyleSheet, Text } from "react-native";
import * as Haptics from "expo-haptics";
import { AppIcon } from "../icons/AppIcon";
import { SoftPressable } from "./SoftPressable";
import { colors, fonts, radius, surface, type } from "../../theme";

type Props = {
  label: string;
  on: boolean;
  onPress: () => void;
};

/** A filter that is either on or off, shown as a pill. */
export function ToggleChip({ label, on, onPress }: Props) {
  return (
    <SoftPressable
      style={[styles.chip, on && styles.chipOn]}
      scaleTo={0.96}
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
    >
      {on ? <AppIcon name="check" size={14} color={colors.white} strokeWidth={2.6} /> : null}
      <Text style={[styles.label, on && styles.labelOn]}>{label}</Text>
    </SoftPressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    ...surface.field,
    borderRadius: radius.full,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  chipOn: { backgroundColor: colors.text },
  label: { ...type.caption, color: colors.textMuted },
  labelOn: { color: colors.white, fontFamily: fonts.semibold },
});
