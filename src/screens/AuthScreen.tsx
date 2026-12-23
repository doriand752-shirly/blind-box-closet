import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LogoMark } from "../components/LogoMark";
import { CenteredColumn } from "../components/ui/CenteredColumn";
import { PrimaryButton } from "../components/ui/PrimaryButton";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { SoftPressable } from "../components/ui/SoftPressable";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../i18n/LocaleContext";
import { colors, fonts, radius, space, type } from "../theme";

type Mode = "register" | "login";

export function AuthScreen() {
  const { startLocal, register, login } = useAuth();
  const { t } = useLocale();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>("register");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<"form" | "guest" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = pending !== null;

  const submit = async () => {
    setPending("form");
    setError(null);
    try {
      if (mode === "register") {
        await register({
          username: username.trim(),
          email: email.trim(),
          password,
        });
      } else {
        await login({ email: email.trim(), password });
      }
    } catch (e: any) {
      setError(e?.message || t("connectionError"));
    } finally {
      setPending(null);
    }
  };

  const guest = async () => {
    setPending("guest");
    setError(null);
    try {
      await startLocal();
    } catch (e: any) {
      setError(e?.message || t("connectionError"));
    } finally {
      setPending(null);
    }
  };

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 12,
          paddingLeft: Math.max(insets.left, space.xxl),
          paddingRight: Math.max(insets.right, space.xxl),
        },
      ]}
    >
      <CenteredColumn>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero}>
            <LogoMark size={84} style={styles.logo} />
            <Text style={styles.brand}>{t("appName")}</Text>
            <Text style={styles.tagline}>{t("authTagline")}</Text>
          </View>

          <View style={styles.tabs}>
            <SegmentedControl
              value={mode}
              onChange={setMode}
              options={[
                { key: "register", label: t("createAccount") },
                { key: "login", label: t("signIn") },
              ]}
            />
          </View>

          <View style={styles.form}>
            {mode === "register" ? (
              <TextInput
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder={t("username")}
                placeholderTextColor={colors.textDim}
                value={username}
                onChangeText={setUsername}
              />
            ) : null}
            <TextInput
              style={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              placeholder={t("email")}
              placeholderTextColor={colors.textDim}
              value={email}
              onChangeText={setEmail}
            />
            <TextInput
              style={styles.input}
              secureTextEntry
              placeholder={t("password")}
              placeholderTextColor={colors.textDim}
              value={password}
              onChangeText={setPassword}
            />

            <PrimaryButton
              label={mode === "register" ? t("createAccount") : t("signIn")}
              onPress={submit}
              busy={pending === "form"}
              disabled={busy}
            />

            <SoftPressable
              style={[styles.ghostBtn, busy && styles.disabled]}
              onPress={guest}
              disabled={busy}
            >
              {pending === "guest" ? (
                <ActivityIndicator color={colors.textMuted} />
              ) : (
                <Text style={styles.ghostText}>{t("continueGuest")}</Text>
              )}
            </SoftPressable>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>

          <Text style={styles.disclaimer}>{t("independentFan")}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
      </CenteredColumn>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1, justifyContent: "space-between", paddingBottom: 8 },
  hero: { marginTop: space.xl, marginBottom: space.lg },
  logo: { marginBottom: space.md },
  brand: {
    ...type.hero,
    color: colors.text,
    marginBottom: space.sm,
  },
  tagline: {
    ...type.body,
    color: colors.textMuted,
    maxWidth: 320,
  },
  tabs: {
    marginTop: space.lg,
    marginBottom: space.lg,
  },
  form: { marginBottom: 16 },
  input: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.text,
  },
  ghostBtn: {
    marginTop: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  ghostText: {
    fontFamily: fonts.semibold,
    color: colors.textMuted,
    fontSize: 14,
  },
  disabled: { opacity: 0.55 },
  error: { color: colors.danger, marginTop: 12, fontFamily: fonts.semibold },
  disclaimer: {
    ...type.micro,
    color: colors.textDim,
    textAlign: "center",
    marginTop: 8,
  },
});
