import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Constants from "expo-constants";
import { BrandSelectCard } from "../components/BrandSelectCard";
import { PrimaryButton } from "../components/ui/PrimaryButton";
import { useLayout } from "../hooks/useLayout";
import { useLocale } from "../i18n/LocaleContext";
import { api } from "../services/api";
import {
  LIVE_BRAND_SLUGS,
  orderCatalogBrands,
  setFavoriteBrands,
  setOnboardingDone,
} from "../services/brandPrefs";
import { ackWhatsNew } from "../services/catalogNews";
import { colors, space, type } from "../theme";
import type { Brand } from "../types/models";

type Props = {
  onDone: () => void;
};

function offlineBrands(): Brand[] {
  return LIVE_BRAND_SLUGS.map((slug) => ({
    id: slug,
    slug,
    name: slug,
    name_ja: null,
    logo_url: null,
    status: "live",
  }));
}

export function OnboardingScreen({ onDone }: Props) {
  const insets = useSafeAreaInsets();
  const { onboardingColumns } = useLayout();
  const { t } = useLocale();
  const cardWidth = onboardingColumns === 4 ? "23.5%" : "48%";
  const [brands, setBrands] = useState<Brand[]>([]);
  const [selected, setSelected] = useState<string[]>(["smiski"]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.brands();
        const ordered = orderCatalogBrands(res.brands);
        setBrands(ordered.length ? ordered : offlineBrands());
        if (ordered.length && !ordered.some((b) => b.slug === "smiski")) {
          setSelected([ordered[0].slug]);
        }
      } catch {
        setBrands(offlineBrands());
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

  const finish = async () => {
    if (!selected.length) return;
    await setFavoriteBrands(selected);
    await setOnboardingDone(true);
    await ackWhatsNew(
      Constants.expoConfig?.version || "1.1.13",
      brands.map((b) => b.slug),
    );
    onDone();
  };

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 12,
          paddingLeft: Math.max(insets.left, space.xl),
          paddingRight: Math.max(insets.right, space.xl),
        },
      ]}
    >
      <Text style={styles.headline}>{t("onboardingHeadline1")}</Text>
      <Text style={styles.prompt}>{t("onboardingPrompt")}</Text>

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
        <Text style={styles.count}>
          {t("collectionsSelected", { count: selected.length })}
        </Text>
        <PrimaryButton
          label={t("startCollecting")}
          icon="arrow-forward"
          disabled={!selected.length}
          onPress={finish}
        />
        <Text style={styles.hint}>{t("pickAtLeastOne")}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  headline: {
    ...type.title,
    color: colors.text,
    marginBottom: space.lg,
  },
  prompt: {
    ...type.bodyStrong,
    color: colors.text,
    marginBottom: space.md,
  },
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
  hint: {
    ...type.micro,
    color: colors.textDim,
    textAlign: "center",
    marginTop: space.sm,
  },
});
