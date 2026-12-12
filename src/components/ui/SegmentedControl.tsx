import React from "react";
import { StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { SoftPressable } from "./SoftPressable";
import { colors, radius, surface, type } from "../../theme";

type Option<T extends string> = {
  key: T;
  label: string;
};

type Props<T extends string> = {
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  /**
   * "pill" is the filled switch used for the main choice of a screen.
   * "tabs" is a quieter row of words with a mark under the active one, for a
   * secondary filter sitting next to a pill switch.
   */
  variant?: "pill" | "tabs";
  /** Colour of the mark under the active tab. */
  accent?: string;
};

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  variant = "pill",
  accent = colors.text,
}: Props<T>) {
  const tabs = variant === "tabs";

  return (
    <View style={tabs ? styles.tabsTrack : styles.track}>
      {options.map((opt) => {
        const on = value === opt.key;
        return (
          <SoftPressable
            key={opt.key}
            scaleTo={0.96}
            style={tabs ? styles.tab : [styles.item, on && styles.itemOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (opt.key !== value) {
                Haptics.selectionAsync().catch(() => undefined);
                onChange(opt.key);
              }
            }}
          >
            <Text
              style={
                tabs
                  ? [styles.tabLabel, on && styles.tabLabelOn]
                  : [styles.label, on && styles.labelOn]
              }
              numberOfLines={1}
            >
              {opt.label}
            </Text>
            {tabs ? (
              <View style={[styles.tabMark, on && { backgroundColor: accent }]} />
            ) : null}
          </SoftPressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    ...surface.field,
    padding: 3,
    gap: 2,
  },
  item: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    // Track radius minus its padding, so the corners stay concentric.
    borderRadius: radius.lg - 3,
    alignItems: "center",
    justifyContent: "center",
  },
  itemOn: {
    backgroundColor: colors.text,
  },
  label: {
    ...type.caption,
    color: colors.textMuted,
  },
  labelOn: {
    color: colors.white,
    fontFamily: type.bodyStrong.fontFamily,
  },
  tabsTrack: {
    flexDirection: "row",
    gap: 22,
  },
  tab: {
    alignItems: "center",
    paddingTop: 4,
    gap: 5,
  },
  tabLabel: {
    ...type.caption,
    color: colors.textMuted,
  },
  tabLabelOn: {
    color: colors.text,
    fontFamily: type.bodyStrong.fontFamily,
  },
  tabMark: {
    width: 18,
    height: 3,
    borderRadius: 2,
    backgroundColor: "transparent",
  },
});
