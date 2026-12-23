import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LogoMark } from "../components/LogoMark";
import { CenteredColumn } from "../components/ui/CenteredColumn";
import { PrimaryButton } from "../components/ui/PrimaryButton";
import { SoftPressable } from "../components/ui/SoftPressable";
import { LOCALE_LABELS, LOCALES, type Locale } from "../i18n";
import { useLocale } from "../i18n/LocaleContext";
import { colors, fonts, radius, space, type } from "../theme";

export function LanguageScreen() {
  const insets = useSafeAreaInsets();
  const { setLocale, t } = useLocale();
  const [picked, setPicked] = useState<Locale>("fr");

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 20,
          paddingLeft: Math.max(insets.left, space.xl),
          paddingRight: Math.max(insets.right, space.xl),
        },
      ]}
    >
      <CenteredColumn>
      <LogoMark size={72} style={styles.logo} />
      <Text style={styles.title}>{t("languageTitle")}</Text>
      <Text style={styles.subtitle}>{t("languageSubtitle")}</Text>

      <View style={styles.list}>
        {LOCALES.map((code) => {
          const on = picked === code;
          return (
            <SoftPressable
              key={code}
              style={[styles.row, on && styles.rowOn]}
              onPress={() => setPicked(code)}
              scaleTo={0.98}
            >
              <Text style={styles.rowLabel}>{LOCALE_LABELS[code]}</Text>
              <View style={[styles.radio, on && styles.radioOn]}>
                {on ? <Ionicons name="checkmark" size={14} color={colors.white} /> : null}
              </View>
            </SoftPressable>
          );
        })}
      </View>

      <PrimaryButton
        label={t("languageContinue")}
        icon="arrow-forward"
        onPress={() => setLocale(picked)}
      />
      </CenteredColumn>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  logo: { marginBottom: space.lg },
  title: {
    ...type.title,
    color: colors.text,
  },
  subtitle: {
    ...type.body,
    color: colors.textMuted,
    marginTop: space.sm,
    marginBottom: space.xxl,
  },
  list: { gap: space.md, flex: 1 },
  row: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowOn: {
    borderColor: colors.text,
  },
  rowLabel: {
    fontFamily: fonts.bold,
    fontSize: 18,
    color: colors.text,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOn: {
    backgroundColor: colors.text,
    borderColor: colors.text,
  },
});
