import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SoftPressable } from "./ui/SoftPressable";
import { useRewardedWeek } from "../hooks/useRewardedWeek";
import { useLocale } from "../i18n/LocaleContext";
import { colors, radius, space, type } from "../theme";

export function RewardedWeekButton() {
  const { t } = useLocale();
  const rewarded = useRewardedWeek();

  if (!rewarded.available) return null;

  return (
    <SoftPressable
      style={[styles.group, rewarded.busy && styles.busy]}
      onPress={rewarded.start}
      disabled={rewarded.busy}
      scaleTo={0.985}
      accessibilityRole="button"
      accessibilityLabel={t("adFreeOffer")}
    >
      <Ionicons name="play-circle-outline" size={20} color={colors.mintDeep} />
      <View style={styles.copy}>
        <Text style={styles.label}>{rewarded.busy ? t("adFreeLoading") : t("adFreeOffer")}</Text>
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
