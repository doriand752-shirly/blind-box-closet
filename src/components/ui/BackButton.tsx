import React from "react";
import { StyleSheet } from "react-native";
import { AppIcon } from "../icons/AppIcon";
import { SoftPressable } from "./SoftPressable";
import { colors } from "../../theme";

type Props = {
  onPress: () => void;
  label: string;
};

export function BackButton({ onPress, label }: Props) {
  return (
    <SoftPressable
      onPress={onPress}
      hitSlop={8}
      style={styles.hit}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <AppIcon name="back" size={24} color={colors.text} strokeWidth={2.2} />
    </SoftPressable>
  );
}

const styles = StyleSheet.create({
  hit: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -8,
  },
});
