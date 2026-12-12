import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../i18n/LocaleContext";
import { useAdFree } from "../services/adFree";
import { colors, radius, space, type } from "../theme";
import { RewardedWeekButton } from "./RewardedWeekButton";

function formatDay(locale: string, until: number) {
  return new Date(until).toLocaleDateString(locale, { day: "numeric", month: "long" });
}

export function AdFreeOffer() {
  const { user } = useAuth();
  const { t, locale } = useLocale();
  const adFree = useAdFree();

  if (user?.is_power_user || !adFree.known) return null;
  if (adFree.until) {
    return (
      <View style={styles.group}>
        <View style={styles.row}>
          <Ionicons name="sparkles-outline" size={20} color={colors.mintDeep} />
          <Text style={styles.rowText}>
            {t("adFreeActive", { date: formatDay(locale ?? "fr", adFree.until) })}
          </Text>
        </View>
      </View>
    );
  }

  return <RewardedWeekButton />;
}

const styles = StyleSheet.create({
  group: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.xl,
    overflow: "hidden",
    marginBottom: space.lg,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: space.lg,
  },
  rowText: { flex: 1, ...type.body, color: colors.text },
});
