import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { COLUMN_MAX, useLayout } from "../../hooks/useLayout";

type Props = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  fill?: boolean;
};

/** One readable column on wide windows. Compact phones stay full width. */
export function CenteredColumn({ children, style, fill = true }: Props) {
  const { regular } = useLayout();
  return (
    <View style={[styles.wrap, fill && styles.fill, regular && styles.wide, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  fill: { flex: 1 },
  wide: {
    maxWidth: COLUMN_MAX,
    alignSelf: "center",
  },
});
