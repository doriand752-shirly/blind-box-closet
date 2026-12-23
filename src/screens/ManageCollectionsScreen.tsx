import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandSelectCard } from "../components/BrandSelectCard";
import { CenteredColumn } from "../components/ui/CenteredColumn";
import { BackButton } from "../components/ui/BackButton";
import { useLayout } from "../hooks/useLayout";
import { PrimaryButton } from "../components/ui/PrimaryButton";
import { useLocale } from "../i18n/LocaleContext";
import { api } from "../services/api";
import {
  getFavoriteBrands,
  orderCatalogBrands,
  setFavoriteBrands,
} from "../services/brandPrefs";
import { colors, space, type } from "../theme";
import type { Brand } from "../types/models";

export function ManageCollectionsScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { onboardingColumns } = useLayout();
  const { t } = useLocale();
  const cardWidth = onboardingColumns === 4 ? "23.5%" : "48%";
  const [brands, setBrands] = useState<Brand[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [res, favs] = await Promise.all([api.brands(), getFavoriteBrands()]);
        const live = orderCatalogBrands(res.brands);
        setBrands(live);
        const liveSlugs = new Set(live.map((b) => b.slug));
        const kept = favs.filter((s) => liveSlugs.has(s));
        setSelected(kept.length ? kept : live[0] ? [live[0].slug] : ["smiski"]);
      } catch {
        setBrands([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const toggle = useCallback((slug: string) => {
    setSelected((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
  }, []);

  const save = async () => {
    if (!selected.length) {
      Alert.alert(t("ok"), t("pickAtLeastOne"));
      return;
    }
    setSaving(true);
    try {
      await setFavoriteBrands(selected);
      navigation.goBack();
    } finally {
      setSaving(false);
    }
  };

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 8,
          paddingBottom: space.md,
          paddingLeft: Math.max(insets.left, space.xl),
          paddingRight: Math.max(insets.right, space.xl),
        },
      ]}
    >
      <CenteredColumn>
      <View style={styles.top}>
        <BackButton onPress={() => navigation.goBack()} label={t("back")} />
        <Text style={styles.title} numberOfLines={1}>
          {t("manageCollections")}
        </Text>
      </View>
      <Text style={styles.subtitle}>{t("manageCollectionsBody")}</Text>

      {loading ? (
        <ActivityIndicator color={colors.progressActive} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.grid}
          showsVerticalScrollIndicator={false}
        >
          {brands.map((b) => (
            <View key={b.slug} style={{ width: cardWidth }}>
              <BrandSelectCard
                slug={b.slug}
                name={b.name}
                coverUrl={b.hero_image_url}
                selected={selected.includes(b.slug)}
                onPress={() => toggle(b.slug)}
              />
            </View>
          ))}
        </ScrollView>
      )}

      <View style={styles.footer}>
        <Text style={styles.count}>{t("collectionsSelected", { count: selected.length })}</Text>
        <PrimaryButton
          label={t("save")}
          disabled={!selected.length}
          busy={saving}
          onPress={save}
        />
      </View>
      </CenteredColumn>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    marginBottom: space.sm,
  },
  title: { ...type.title, fontSize: 26, lineHeight: 32, color: colors.text, flex: 1 },
  subtitle: { ...type.caption, color: colors.textMuted, marginBottom: space.lg },
  list: { flex: 1 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingBottom: 24,
  },
  footer: {
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  count: {
    ...type.caption,
    color: colors.textMuted,
    textAlign: "center",
    marginBottom: space.sm,
  },
});
