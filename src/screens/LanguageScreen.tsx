import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LogoMark } from "../components/LogoMark";
import { BackButton } from "../components/ui/BackButton";
import { CenteredColumn } from "../components/ui/CenteredColumn";
import { PrimaryButton } from "../components/ui/PrimaryButton";
import { SoftPressable } from "../components/ui/SoftPressable";
import { LOCALE_LABELS, LOCALES, type Locale } from "../i18n";
import { detectDeviceLocale, useLocale } from "../i18n/LocaleContext";
import { colors, fonts, radius, space, type } from "../theme";

export function LanguageScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { locale, setLocale, t } = useLocale();
  const [picked, setPicked] = useState<Locale>(locale || detectDeviceLocale());
  const canGoBack = navigation.canGoBack();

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
        {canGoBack ? <BackButton onPress={() => navigation.goBack()} label={t("back")} /> : null}
        <LogoMark size={72} style={styles.logo} />
        <Text style={styles.title}>{t("languageTitle")}</Text>
        <Text style={styles.subtitle}>{t("languageSubtitle")}</Text>

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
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
        </ScrollView>

        <PrimaryButton
          label={t("languageContinue")}
          icon="arrow-forward"
          onPress={() => {
            void setLocale(picked).then(() => {
              if (canGoBack) navigation.goBack();
            });
          }}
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
    marginBottom: space.lg,
  },
  list: { flex: 1 },
  listContent: { gap: space.md, paddingBottom: space.lg },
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
