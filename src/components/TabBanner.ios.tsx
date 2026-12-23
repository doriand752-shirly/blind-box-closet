import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BannerAd, BannerAdSize, TestIds } from "react-native-google-mobile-ads";
import { useRewardedWeek } from "../hooks/useRewardedWeek";
import { useLocale } from "../i18n/LocaleContext";
import { AD_UNITS } from "../services/adUnits";
import { colors, fonts, space } from "../theme";

const UNIT_ID = __DEV__ ? TestIds.ADAPTIVE_BANNER : AD_UNITS.tabBanner;

export function TabBanner({ onClose }: { onClose: () => void }) {
  const { t } = useLocale();
  const rewarded = useRewardedWeek();
  const { width, height } = useWindowDimensions();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const bannerKey = `${Math.round(width)}x${Math.round(height)}`;

  if (failed) return null;

  return (
    <View style={styles.wrap}>
      {loaded ? (
        <View style={styles.bar}>
          <Text style={styles.label}>{t("newsAdLabel")}</Text>
          <View style={styles.actions}>
            <Pressable
              onPress={rewarded.start}
              disabled={rewarded.busy}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={t("adFreeOffer")}
            >
              <Text style={styles.offer}>
                {rewarded.busy ? t("adFreeLoading") : t("adFreeShort")}
              </Text>
            </Pressable>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t("closeAd")}
              style={styles.close}
            >
              <Ionicons name="close" size={16} color={colors.text} />
            </Pressable>
          </View>
        </View>
      ) : null}
      <BannerAd
        key={bannerKey}
        unitId={UNIT_ID}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        onAdLoaded={() => setLoaded(true)}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.bg,
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  bar: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: space.md,
    paddingRight: space.sm,
    paddingVertical: 2,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    color: colors.textDim,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  offer: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    color: colors.mintDeep,
  },
  close: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },
});
