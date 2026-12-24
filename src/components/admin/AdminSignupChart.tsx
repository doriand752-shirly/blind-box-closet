import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius, space, type } from "../../theme";

function parseDay(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, (month || 1) - 1, date || 1);
}

export function AdminSignupChart({
  days,
  locale,
  title,
  formatValue,
}: {
  days: { day: string; count: number }[];
  locale: string;
  title: string;
  formatValue?: (value: number) => string;
}) {
  const max = useMemo(() => Math.max(formatValue ? 0.01 : 1, ...days.map((item) => item.count)), [days, formatValue]);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.chart}>
        {days.map((item) => {
          const height = Math.max(item.count > 0 ? 8 : 3, Math.round((item.count / max) * 112));
          const label = parseDay(item.day).toLocaleDateString(locale, {
            weekday: "short",
            day: "numeric",
          });
          const valueLabel = formatValue ? formatValue(item.count) : String(item.count);
          return (
            <View
              key={item.day}
              style={styles.col}
              accessibilityLabel={`${label}: ${valueLabel}`}
            >
              <Text style={[styles.count, formatValue ? styles.countMoney : null]}>{valueLabel}</Text>
              <View style={styles.track}>
                <View
                  style={[
                    styles.bar,
                    { height },
                    item.count === 0 ? styles.barEmpty : null,
                  ]}
                />
              </View>
              <Text style={styles.day} numberOfLines={1}>
                {label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: space.lg,
    backgroundColor: colors.bgCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
  },
  title: { ...type.bodyStrong, color: colors.text, marginBottom: space.md },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    minHeight: 168,
  },
  col: { flex: 1, alignItems: "center" },
  count: { fontFamily: fonts.bold, fontSize: 12, color: colors.text, marginBottom: 6 },
  countMoney: { fontSize: 9 },
  track: {
    height: 112,
    width: "100%",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  bar: {
    width: "72%",
    maxWidth: 28,
    borderRadius: 8,
    backgroundColor: colors.mint,
  },
  barEmpty: { backgroundColor: colors.mintSoft },
  day: {
    ...type.micro,
    color: colors.textMuted,
    marginTop: 8,
    textAlign: "center",
  },
});
