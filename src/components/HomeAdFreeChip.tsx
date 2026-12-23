import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { SoftPressable } from "./ui/SoftPressable";
import { useRewardedWeek } from "../hooks/useRewardedWeek";
import { useShowAds } from "../hooks/useShowAds";
import { useLocale } from "../i18n/LocaleContext";
import { useTabBannerUnlocked } from "../services/tabBannerGate";
import { colors, fonts, radius, space, type } from "../theme";

const DISMISS_KEY = "bbc_ad_free_home_chip_dismissed";

export function HomeAdFreeChip() {
  const { t } = useLocale();
  const showAds = useShowAds();
  const unlocked = useTabBannerUnlocked();
  const rewarded = useRewardedWeek();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(DISMISS_KEY).then((raw) => {
      if (alive) setDismissed(raw === "1");
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!showAds || !unlocked || dismissed || !rewarded.available) return null;

  return (
    <View style={styles.chip}>
      <SoftPressable
        style={styles.main}
        onPress={rewarded.start}
        disabled={rewarded.busy}
        scaleTo={0.985}
        accessibilityRole="button"
        accessibilityLabel={t("adFreeOffer")}
      >
        <Ionicons name="play-circle-outline" size={16} color={colors.mintDeep} />
        <View style={styles.copy}>
          <Text style={styles.label}>{rewarded.busy ? t("adFreeLoading") : t("adFreeShort")}</Text>
          <Text style={styles.hint}>{t("adFreeWatch")}</Text>
        </View>
      </SoftPressable>
      <SoftPressable
        onPress={() => {
          setDismissed(true);
          void AsyncStorage.setItem(DISMISS_KEY, "1");
        }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t("closeAd")}
        style={styles.close}
      >
        <Ionicons name="close" size={16} color={colors.textMuted} />
      </SoftPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bgCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 8,
    paddingLeft: space.md,
    paddingRight: space.sm,
    marginBottom: space.md,
    gap: 4,
  },
  main: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  copy: { flex: 1 },
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  hint: { ...type.caption, color: colors.textMuted },
  close: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
});
