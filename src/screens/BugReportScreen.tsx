import React, { useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BackButton } from "../components/ui/BackButton";
import { CenteredColumn } from "../components/ui/CenteredColumn";
import { PrimaryButton } from "../components/ui/PrimaryButton";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../i18n/LocaleContext";
import { api } from "../services/api";
import { colors, fonts, radius, space, type } from "../theme";

export function BugReportScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { t } = useLocale();
  const { token, isGuest } = useAuth();
  const [description, setDescription] = useState("");
  const [screen, setScreen] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!token || isGuest) {
      Alert.alert(t("reportBug"), t("reportBugLogin"));
      return;
    }
    if (description.trim().length < 3) {
      setError(t("reportBugShort"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.submitBug(token, {
        description: description.trim(),
        screen: screen.trim() || undefined,
      });
      Alert.alert(t("ok"), t("reportBugSent"), [
        { text: t("ok"), onPress: () => navigation.goBack() },
      ]);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : t("connectionError");
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 8,
          paddingLeft: Math.max(insets.left, space.xl),
          paddingRight: Math.max(insets.right, space.xl),
        },
      ]}
    >
      <CenteredColumn>
      <View style={styles.top}>
        <BackButton onPress={() => navigation.goBack()} label={t("back")} />
        <Text style={styles.title}>{t("reportBug")}</Text>
        <View style={{ width: 32 }} />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.form}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.hint}>{t("reportBugHint")}</Text>
        <Text style={styles.label}>{t("reportBugDescription")}</Text>
        <TextInput
          style={[styles.input, styles.area]}
          placeholder={t("reportBugDescription")}
          placeholderTextColor={colors.textDim}
          value={description}
          onChangeText={setDescription}
          multiline
          textAlignVertical="top"
          accessibilityLabel={t("reportBugDescription")}
        />
        <Text style={styles.label}>{t("reportBugScreen")}</Text>
        <TextInput
          style={styles.input}
          placeholder={t("reportBugScreen")}
          placeholderTextColor={colors.textDim}
          value={screen}
          onChangeText={setScreen}
          accessibilityLabel={t("reportBugScreen")}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <PrimaryButton label={t("reportBugSend")} busy={busy} onPress={() => void send()} />
      </ScrollView>
      </CenteredColumn>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: "row", alignItems: "center", marginBottom: space.sm },
  title: { ...type.subtitle, color: colors.text, flex: 1, textAlign: "center" },
  form: { paddingBottom: space.lg },
  hint: { ...type.caption, color: colors.textMuted, marginBottom: space.lg },
  label: {
    ...type.caption,
    color: colors.textMuted,
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: colors.text,
    fontFamily: fonts.medium,
    marginBottom: space.md,
  },
  area: { minHeight: 140 },
  error: { color: colors.danger, fontFamily: fonts.semibold, marginBottom: space.sm },
});
