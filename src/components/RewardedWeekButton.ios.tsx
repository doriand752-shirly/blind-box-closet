import React, { useEffect, useRef } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { TestIds, useRewardedAd } from "react-native-google-mobile-ads";
import { SoftPressable } from "./ui/SoftPressable";
import { useShowAds } from "../hooks/useShowAds";
import { useLocale } from "../i18n/LocaleContext";
import { grantAdFreeWeek } from "../services/adFree";
import { AD_UNITS } from "../services/adUnits";
import { colors, radius, space, type } from "../theme";

const UNIT_ID = __DEV__ ? TestIds.REWARDED : AD_UNITS.rewardedWeek;

export function RewardedWeekButton() {
  const { t } = useLocale();
  const showAds = useShowAds();
  const { status, show, load, earnedReward } = useRewardedAd({
    adUnitId: showAds ? UNIT_ID : null,
    autoLoad: showAds,
  });
  const granted = useRef(false);
  const waiting = useRef(false);

  useEffect(() => {
    if (!earnedReward) {
      granted.current = false;
      return;
    }
    if (granted.current) return;
    granted.current = true;
    waiting.current = false;
    void grantAdFreeWeek().then(() => {
      Alert.alert(t("ok"), t("adFreeGranted"));
    });
  }, [earnedReward, t]);

  useEffect(() => {
    if (!waiting.current || status !== "loaded") return;
    waiting.current = false;
    show();
  }, [show, status]);

  useEffect(() => {
    if (!waiting.current) return;
    if (status !== "error" && status !== "no-fill") return;
    waiting.current = false;
    Alert.alert(t("error"), t("adFreeUnavailable"));
  }, [status, t]);

  if (!showAds) return null;

  const busy = status === "loading" || status === "showing";
  const onPress = () => {
    if (status === "loaded") {
      show();
      return;
    }
    waiting.current = true;
    load();
  };

  return (
    <SoftPressable
      style={[styles.group, busy && styles.busy]}
      onPress={onPress}
      disabled={busy}
      scaleTo={0.985}
      accessibilityRole="button"
      accessibilityLabel={t("adFreeOffer")}
    >
      <Ionicons name="play-circle-outline" size={20} color={colors.mintDeep} />
      <View style={styles.copy}>
        <Text style={styles.label}>{busy ? t("adFreeLoading") : t("adFreeOffer")}</Text>
        <Text style={styles.hint}>{t("adFreeOfferHint")}</Text>
      </View>
    </SoftPressable>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.bgCard,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingHorizontal: space.lg,
    marginBottom: space.lg,
  },
  busy: { opacity: 0.6 },
  copy: { flex: 1, gap: 2 },
  label: { ...type.bodyStrong, color: colors.text },
  hint: { ...type.caption, color: colors.textMuted },
});
