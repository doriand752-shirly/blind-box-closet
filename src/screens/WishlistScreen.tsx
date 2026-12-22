import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { ChecklistFigureCard } from "../components/ChecklistFigureCard";
import { BackButton } from "../components/ui/BackButton";
import { EmptyState } from "../components/ui/EmptyState";
import { Screen } from "../components/ui/Screen";
import { useCollectionApi } from "../hooks/useCollectionApi";
import { useLocale } from "../i18n/LocaleContext";
import { api } from "../services/api";
import { colors, space, type } from "../theme";
import type { CollectionItem, Figure } from "../types/models";

function chunkItems(items: CollectionItem[], size = 3): CollectionItem[][] {
  const rows: CollectionItem[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

function figureFromItem(item: CollectionItem, catalog?: Figure): Figure {
  if (catalog) return catalog;
  return {
    id: item.figure_id,
    series_id: item.series_id,
    name_en: item.name_en,
    name_ja: item.name_ja,
    is_secret: item.is_secret,
    is_limited: item.is_limited,
    is_bonus: item.is_bonus,
    is_duo: item.is_duo,
    image_url: item.image_url,
    sort_order: 0,
    series_name: item.series_name,
    series_slug: item.series_slug,
    brand_name: item.brand_name,
    brand_slug: item.brand_slug,
  };
}

export function WishlistScreen() {
  const navigation = useNavigation<any>();
  const { t } = useLocale();
  const { loadCollection } = useCollectionApi();
  const [items, setItems] = useState<CollectionItem[]>([]);
  const [figuresById, setFiguresById] = useState<Record<string, Figure>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [collection, catalog] = await Promise.all([
        loadCollection(),
        api.figures(),
      ]);
      const byId: Record<string, Figure> = {};
      for (const figure of catalog.figures) {
        byId[figure.id] = figure;
      }
      setFiguresById(byId);
      setItems(
        collection.items
          .filter((item) => item.wishlist)
          .sort((a, b) => {
            const brand = (a.brand_name || "").localeCompare(b.brand_name || "");
            if (brand) return brand;
            return (a.name_en || "").localeCompare(b.name_en || "");
          }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : t("loadError");
      setError(message);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [loadCollection, t]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const openFigure = (item: CollectionItem) => {
    const catalog = figuresById[item.figure_id];
    navigation.navigate("BrandCollection", {
      brandSlug: catalog?.brand_slug || item.brand_slug || "smiski",
      focusSeriesId: catalog?.series_id || item.series_id,
      initialQuery: item.name_en,
    });
  };

  const rows = chunkItems(items);

  return (
    <Screen>
      <View style={styles.top}>
        <BackButton onPress={() => navigation.goBack()} label={t("back")} />
        <Text style={styles.title} numberOfLines={1}>
          {t("wishlist")}
        </Text>
      </View>

      {loading && !items.length ? (
        <ActivityIndicator color={colors.progressActive} style={styles.loader} />
      ) : error && !items.length ? (
        <EmptyState title={t("loadError")} subtitle={error} />
      ) : !items.length ? (
        <EmptyState title={t("wishlistEmpty")} subtitle={t("wishlistEmptyBody")} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.count}>
            {t("wishlistCount", { count: items.length })}
          </Text>
          {rows.map((row) => (
            <View key={row.map((item) => item.figure_id).join("-")} style={styles.gridRow}>
              {row.map((item) => {
                const figure = figureFromItem(item, figuresById[item.figure_id]);
                return (
                  <ChecklistFigureCard
                    key={item.figure_id}
                    figure={figure}
                    brandSlug={figure.brand_slug}
                    ownedQty={item.owned_qty}
                    wishlist
                    tradeQty={item.trade_qty || 0}
                    hideCheck
                    onPress={() => openFigure(item)}
                  />
                );
              })}
              {row.length === 2 ? <View style={styles.gridSpacer} /> : null}
              {row.length === 1 ? (
                <>
                  <View style={styles.gridSpacer} />
                  <View style={styles.gridSpacer} />
                </>
              ) : null}
            </View>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.xl,
    marginBottom: space.sm,
    gap: space.xs,
  },
  title: { ...type.title, fontSize: 26, lineHeight: 32, color: colors.text, flex: 1 },
  loader: { marginTop: 48 },
  list: {
    paddingHorizontal: space.xl,
    paddingBottom: space.xxl,
  },
  count: { ...type.caption, color: colors.textMuted, marginBottom: space.md },
  gridRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: space.sm,
  },
  gridSpacer: { width: "31.5%" },
});
