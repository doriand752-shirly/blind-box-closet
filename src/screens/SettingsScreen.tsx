import React, { useCallback, useState } from "react";
import { Alert, Linking, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import * as Haptics from "expo-haptics";
import { AdFreeOffer } from "../components/AdFreeOffer";
import { AppIcon } from "../components/icons/AppIcon";
import { LogoMark } from "../components/LogoMark";
import { CenteredColumn } from "../components/ui/CenteredColumn";
import { Screen } from "../components/ui/Screen";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { SoftPressable } from "../components/ui/SoftPressable";
import { useAuth } from "../context/AuthContext";
import { useCommunityTab } from "../context/CommunityTabContext";
import { ensureCollectionSynced } from "../services/collectionSync";
import { useLocale } from "../i18n/LocaleContext";
import {
  exportCollectionFile,
  importCollectionFile,
} from "../services/collectionTransfer";
import { PRIVACY_URL, SUPPORT_URL } from "../services/links";
import { adsPrivacyOptionsRequired, showAdsPrivacyOptions } from "../services/mobileAds";
import { forceStoreReview } from "../services/storeReview";
import { colors, radius, space, type } from "../theme";

const APP_VERSION = Constants.expoConfig?.version ?? null;

function SettingsRow({
  label,
  onPress,
  danger,
  icon,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
  icon: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <SoftPressable
      style={styles.row}
      onPress={onPress}
      scaleTo={0.985}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.textMuted} />
      <Text style={[styles.rowText, danger && { color: colors.danger }]}>{label}</Text>
      <AppIcon name="forward" size={16} color={colors.textDim} />
    </SoftPressable>
  );
}

export function SettingsScreen() {
  const navigation = useNavigation<any>();
  const {
    clearLocalData,
    user,
    isGuest,
    signOut,
    token,
    refreshMe,
    deleteAccount,
    updateActivityVisibility,
  } = useAuth();
  const { t } = useLocale();
  const { showCommunityTab, setShowCommunityTab } = useCommunityTab();
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [adsPrivacy, setAdsPrivacy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (token) void refreshMe().catch(() => undefined);
      void adsPrivacyOptionsRequired()
        .then(setAdsPrivacy)
        .catch(() => setAdsPrivacy(false));
    }, [token, refreshMe]),
  );

  const pickLanguage = () => {
    navigation.navigate("Language");
  };

  return (
    <Screen>
      <CenteredColumn>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>{t("settings")}</Text>

        <View style={styles.card}>
          <Text style={styles.label}>{t("account")}</Text>
          <Text style={styles.value}>
            {isGuest
              ? t("guest")
              : user?.username || user?.display_name || user?.email || t("account")}
          </Text>
          <Text style={styles.meta}>{isGuest ? t("guestMeta") : t("accountMeta")}</Text>
          {!isGuest && token ? (
            <View style={styles.privacyBlock}>
              <Text style={styles.label}>{t("activityPrivacy")}</Text>
              <View style={{ marginTop: space.sm }}>
                <SegmentedControl
                  value={user?.activity_visibility === "everyone" ? "everyone" : "friends"}
                  onChange={(value) => {
                    if (privacyBusy) return;
                    setPrivacyBusy(true);
                    void updateActivityVisibility(value)
                      .catch((e: unknown) => {
                        const message = e instanceof Error ? e.message : t("connectionError");
                        Alert.alert(t("error"), message);
                      })
                      .finally(() => setPrivacyBusy(false));
                  }}
                  options={[
                    { key: "everyone", label: t("activityEveryone") },
                    { key: "friends", label: t("activityFriendsOnly") },
                  ]}
                />
              </View>
            </View>
          ) : null}
        </View>

        {user?.is_admin && !isGuest ? (
          <View style={[styles.group, { marginBottom: space.lg }]}>
            <SettingsRow
              label={t("adminUi")}
              icon="construct-outline"
              onPress={() => navigation.navigate("Admin")}
            />
            <SettingsRow
              label={t("rateTest")}
              icon="star-outline"
              onPress={() => {
                void forceStoreReview().catch(() => undefined);
              }}
            />
          </View>
        ) : null}

        <AdFreeOffer />

        <View style={styles.group}>
          <View style={styles.toggleRow}>
            <Ionicons name="people-outline" size={20} color={colors.textMuted} />
            <View style={styles.toggleText}>
              <Text style={styles.rowText}>{t("showCommunityTab")}</Text>
              <Text style={styles.toggleHint}>{t("showCommunityTabHint")}</Text>
            </View>
            <Switch
              value={showCommunityTab}
              onValueChange={(value) => {
                Haptics.selectionAsync().catch(() => undefined);
                void setShowCommunityTab(value);
              }}
              trackColor={{ false: colors.borderStrong, true: colors.mint }}
              thumbColor={colors.white}
              ios_backgroundColor={colors.borderStrong}
              accessibilityLabel={t("showCommunityTab")}
            />
          </View>

          <SettingsRow
            label={t("changeLanguage")}
            icon="language-outline"
            onPress={pickLanguage}
          />

          <SettingsRow
            label={t("manageCollections")}
            icon="heart-outline"
            onPress={() => navigation.navigate("ManageCollections")}
          />

          <SettingsRow
            label={t("exportCollection")}
            icon="share-outline"
            onPress={() =>
              exportCollectionFile()
                .then(() => Alert.alert(t("ok"), t("exportOk")))
                .catch((e) => Alert.alert(t("connectionError"), e?.message || t("importFail")))
            }
          />

          <SettingsRow
            label={t("importCollection")}
            icon="download-outline"
            onPress={() =>
              importCollectionFile()
                .then(async (r) => {
                  if (token) await ensureCollectionSynced(token, true);
                  if (r.count > 0) Alert.alert(t("ok"), t("importOk", { count: r.count }));
                })
                .catch((e) => Alert.alert(t("importFail"), e?.message || t("importFail")))
            }
          />

          <SettingsRow
            label={t("privacyPolicy")}
            icon="shield-checkmark-outline"
            onPress={() => Linking.openURL(PRIVACY_URL)}
          />

          {adsPrivacy ? (
            <SettingsRow
              label={t("adPrivacyOptions")}
              icon="options-outline"
              onPress={() => {
                void showAdsPrivacyOptions()
                  .then(() => adsPrivacyOptionsRequired())
                  .then(setAdsPrivacy)
                  .catch(() => undefined);
              }}
            />
          ) : null}

          <SettingsRow
            label={t("support")}
            icon="help-buoy-outline"
            onPress={() => Linking.openURL(SUPPORT_URL)}
          />

          <SettingsRow
            label={t("reportBug")}
            icon="bug-outline"
            onPress={() => {
              if (isGuest || !token) {
                Alert.alert(t("reportBug"), t("reportBugLogin"));
                return;
              }
              navigation.navigate("BugReport");
            }}
          />
        </View>

        <View style={[styles.group, { marginTop: space.lg }]}>
          {isGuest ? (
            <SettingsRow
              icon="person-add-outline"
              label={t("createAccount")}
              onPress={() => void signOut()}
            />
          ) : (
            <SettingsRow
              danger
              icon="log-out-outline"
              label={t("signOut")}
              onPress={() => void signOut()}
            />
          )}
          {!isGuest && token ? (
            <SettingsRow
              danger
              icon="person-remove-outline"
              label={t("deleteAccount")}
              onPress={() =>
                Alert.alert(t("deleteAccount"), t("deleteAccountConfirm"), [
                  { text: t("cancel"), style: "cancel" },
                  {
                    text: t("deleteAccount"),
                    style: "destructive",
                    onPress: () => {
                      void deleteAccount().catch((e: unknown) => {
                        const message = e instanceof Error ? e.message : t("deleteAccountFail");
                        Alert.alert(t("error"), message);
                      });
                    },
                  },
                ])
              }
            />
          ) : null}
          <SettingsRow
            danger
            icon="trash-outline"
            label={t("clearLocalData")}
            onPress={() =>
              Alert.alert(t("clearLocalData"), t("clearLocalDataConfirm"), [
                { text: t("cancel"), style: "cancel" },
                {
                  text: t("clearLocalData"),
                  style: "destructive",
                  onPress: async () => {
                    await AsyncStorage.removeItem("bbc_local_collection");
                    await clearLocalData();
                  },
                },
              ])
            }
          />
        </View>

        <View style={styles.about}>
          <LogoMark size={44} />
          <View style={styles.aboutText}>
            <Text style={styles.aboutName}>{t("appName")}</Text>
            {APP_VERSION ? <Text style={styles.aboutVersion}>v{APP_VERSION}</Text> : null}
          </View>
        </View>
        <Text style={styles.disclaimer}>{t("independentFan")}</Text>
      </ScrollView>
      </CenteredColumn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: space.xl,
    paddingBottom: space.xxl,
    paddingTop: space.md,
  },
  title: { ...type.title, color: colors.text, marginBottom: space.lg },
  card: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.xl,
    padding: space.lg,
    marginBottom: space.xl,
  },
  label: { ...type.caption, color: colors.textMuted },
  value: { ...type.subtitle, color: colors.text, marginTop: 6 },
  meta: { ...type.caption, color: colors.textDim, marginTop: 4 },
  privacyBlock: { marginTop: space.lg },
  group: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.xl,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  toggleText: { flex: 1 },
  toggleHint: { ...type.caption, color: colors.textDim, marginTop: 2 },
  rowText: { flex: 1, ...type.body, color: colors.text },
  about: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: space.xxl,
  },
  aboutText: { flex: 1 },
  aboutName: { ...type.bodyStrong, color: colors.text },
  aboutVersion: { ...type.caption, color: colors.textDim },
  disclaimer: {
    ...type.micro,
    color: colors.textDim,
    marginTop: space.md,
    lineHeight: 18,
  },
});
