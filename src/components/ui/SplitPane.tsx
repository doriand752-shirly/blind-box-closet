import React from "react";
import { StyleSheet, View } from "react-native";
import { colors } from "../../theme";

type Props = {
  primary: React.ReactNode;
  secondary: React.ReactNode;
  primaryFlex?: number;
  secondaryFlex?: number;
};

/** Two panes side by side. The gap sits on the fold when the window is wide enough. */
export function SplitPane({
  primary,
  secondary,
  primaryFlex = 0.42,
  secondaryFlex = 0.58,
}: Props) {
  return (
    <View style={styles.row}>
      <View style={[styles.pane, { flex: primaryFlex }]}>{primary}</View>
      <View style={styles.hinge} />
      <View style={[styles.pane, { flex: secondaryFlex }]}>{secondary}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: "row" },
  pane: { minWidth: 0 },
  hinge: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderStrong,
  },
});
