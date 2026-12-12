import React, { useEffect, useState } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { colors, radius } from "../../theme";

type Props = {
  progress: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
  trackColor?: string;
  fillColor?: string;
  /** The logo's little head peeks over the end of the bar. */
  peek?: boolean;
};

export function ProgressBar({
  progress,
  height = 8,
  style,
  trackColor = colors.progressTrack,
  fillColor = colors.progressActive,
  peek = false,
}: Props) {
  const [width, setWidth] = useState(0);
  const value = useSharedValue(0);
  const clamped = Math.max(0, Math.min(100, progress));

  // The head is a dome as wide as `head`, rising `rise` above the bar.
  const head = peek ? Math.round(height * 2) : 0;
  const rise = peek ? Math.round(height * 0.95) : 0;
  const eye = Math.max(2, Math.round(height * 0.28));

  useEffect(() => {
    value.value = withTiming(clamped, { duration: 520, easing: Easing.out(Easing.cubic) });
  }, [clamped, value]);

  const fillStyle = useAnimatedStyle(() => {
    const ratio = value.value / 100;
    return { width: peek ? head + ratio * Math.max(0, width - head) : ratio * width };
  }, [width, head, peek]);

  const headStyle = useAnimatedStyle(() => {
    const ratio = value.value / 100;
    return { left: ratio * Math.max(0, width - head) };
  }, [width, head]);

  return (
    <View
      style={[{ height: height + rise }, style]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <View style={[styles.track, { height, top: rise, backgroundColor: trackColor }]} />
      {width > 0 ? (
        <>
          <Animated.View
            style={[styles.fill, { height, top: rise, backgroundColor: fillColor }, fillStyle]}
          />
          {peek ? (
            <Animated.View
              style={[
                styles.head,
                {
                  width: head,
                  height: rise + height / 2,
                  borderTopLeftRadius: head / 2,
                  borderTopRightRadius: head / 2,
                  backgroundColor: fillColor,
                },
                headStyle,
              ]}
            >
              <View style={[styles.eyes, { gap: eye * 1.5, marginTop: rise * 0.5 }]}>
                <View style={{ width: eye, height: eye, borderRadius: eye, backgroundColor: colors.text }} />
                <View style={{ width: eye, height: eye, borderRadius: eye, backgroundColor: colors.text }} />
              </View>
            </Animated.View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    position: "absolute",
    left: 0,
    right: 0,
    borderRadius: radius.full,
  },
  fill: {
    position: "absolute",
    left: 0,
    borderRadius: radius.full,
  },
  head: {
    position: "absolute",
    top: 0,
    alignItems: "center",
  },
  eyes: { flexDirection: "row" },
});
