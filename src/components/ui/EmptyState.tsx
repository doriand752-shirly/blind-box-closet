import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { brand, colors, space, type } from "../../theme";

type Props = {
  title: string;
  subtitle?: string;
};

/** The logo's figure peeking over an empty shelf. */
function PeekingFigure() {
  return (
    <Svg width={72} height={40} viewBox="0 0 72 40" accessibilityElementsHidden>
      <Path d="M22 34 V20 A14 14 0 0 1 50 20 V34 Z" fill={brand.sage} />
      <Circle cx={31} cy={21} r={2.2} fill={colors.text} />
      <Circle cx={41} cy={21} r={2.2} fill={colors.text} />
      <Path d="M4 34 H68" stroke={colors.text} strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}

export function EmptyState({ title, subtitle }: Props) {
  return (
    <View style={styles.wrap}>
      <PeekingFigure />
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    paddingHorizontal: space.xxl,
    paddingVertical: space.xxxl,
  },
  title: {
    ...type.display,
    fontSize: 18,
    lineHeight: 24,
    color: colors.text,
    textAlign: "center",
    marginTop: space.lg,
  },
  subtitle: {
    ...type.caption,
    color: colors.textMuted,
    textAlign: "center",
    marginTop: space.sm,
  },
});
