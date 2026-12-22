import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  SectionList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import { ChecklistFigureCard } from "../components/ChecklistFigureCard";
import { FigurePreview } from "../components/FigurePreview";
import { BackButton } from "../components/ui/BackButton";
import { EmptyState } from "../components/ui/EmptyState";
import { Screen } from "../components/ui/Screen";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { SoftPressable } from "../components/ui/SoftPressable";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../i18n/LocaleContext";
import { api } from "../services/api";
import { colors, fonts, getBrandTheme, radius, space, surface, type } from "../theme";
import type { CollectionItem, Figure, Series } from "../types/models";

type Bucket = "main" | "extras";
type FriendView = "owned" | "wishlist";
type RouteParams = {
  FriendCollection: { friendId: string; username?: string };
};

type FigureRow = { key: string; figures: Figure[] };
type SeriesSection = {
  series: Series;
  data: FigureRow[];
};

function chunkFigures(figures: Figure[], size = 3): FigureRow[] {
  const rows: FigureRow[] = [];
  for (let i = 0; i < figures.length; i += size) {
    const slice = figures.slice(i, size + i);
    rows.push({ key: slice.map((f) => f.id).join("-"), figures: slice });
  }
  return rows;
}

function itemMatchesView(item: CollectionItem, view: FriendView) {
  if (view === "wishlist") return !!item.wishlist;
  return (item.owned_qty || 0) > 0;
}

export function FriendCollectionScreen() {
  const navigation = useNavigation();
  const { t } = useLocale();
  const { token } = useAuth();
  const route = useRoute<RouteProp<RouteParams, "FriendCollection">>();
  const friendId = route.params?.friendId;
  const titleName = route.params?.username || t("friendCollection");

  const [items, setItems] = useState<CollectionItem[]>([]);
  const [brandSlug, setBrandSlug] = useState<string | null>(null);
  const [bucket, setBucket] = useState<Bucket>("main");
  const [viewMode, setViewMode] = useState<FriendView>("owned");
  const [series, setSeries] = useState<Series[]>([]);
  const [figures, setFigures] = useState<Figure[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ figure: Figure; seriesName: string } | null>(null);

  const entryMap = useMemo(() => {
    const map: Record<
      string,
      { owned_qty: number; wishlist: boolean; trade_qty: number }
    > = {};
    for (const item of items) {
      const id = String(item.figure_id || "").toLowerCase();
      if (!id) continue;
      map[id] = {
        owned_qty: item.owned_qty || 0,
        wishlist: !!item.wishlist,
        trade_qty: item.trade_qty || 0,
      };
    }
    return map;
  }, [items]);

  const brands = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of items) {
      if (!itemMatchesView(item, viewMode)) continue;
      const slug = item.brand_slug || "smiski";
      if (!seen.has(slug)) seen.set(slug, item.brand_name || slug);
    }
    return Array.from(seen.entries()).map(([slug, name]) => ({ slug, name }));
  }, [items, viewMode]);

  const activeBrandSlug = useMemo(() => {
    if (brandSlug && brands.some((b) => b.slug === brandSlug)) return brandSlug;
    return brands[0]?.slug || brandSlug;
  }, [brandSlug, brands]);

  const loadFriend = useCallback(async () => {
    if (!token || !friendId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.friendCollection(token, friendId);
      setItems(res.items);
      const firstBrand =
        res.items.find((i) => (i.owned_qty || 0) > 0 && i.brand_slug)?.brand_slug ||
        res.items.find((i) => i.brand_slug)?.brand_slug ||
        res.items[0]?.brand_slug ||
        "smiski";
      setBrandSlug((prev) => prev || firstBrand);
    } catch (e: any) {
      setError(e?.message || t("connectionError"));
    } finally {
      setLoading(false);
    }
  }, [token, friendId, t]);

  useFocusEffect(
    useCallback(() => {
      void loadFriend();
    }, [loadFriend]),
  );

  const loadChecklist = useCallback(async () => {
    if (!activeBrandSlug) return;
    try {
      const checklist = await api.brandChecklist(
        activeBrandSlug,
        bucket === "main" ? "main" : "extras",
      );
      setSeries(checklist.series);
      setFigures(checklist.figures);
    } catch (e: any) {
      setError(e?.message || t("connectionError"));
    }
  }, [activeBrandSlug, bucket, t]);

  useFocusEffect(
    useCallback(() => {
      void loadChecklist();
    }, [loadChecklist]),
  );

  const sections: SeriesSection[] = useMemo(() => {
    return series
      .map((s) => {
        let figs = figures.filter((f) => f.series_id === s.id);
        if (viewMode === "wishlist") {
          figs = figs.filter((f) => !!entryMap[f.id.toLowerCase()]?.wishlist);
        } else {
          figs = figs.filter((f) => (entryMap[f.id.toLowerCase()]?.owned_qty || 0) > 0);
        }
        return { series: s, data: chunkFigures(figs) };
      })
      .filter((s) => s.data.length > 0);
  }, [series, figures, viewMode, entryMap]);

  const theme = getBrandTheme(activeBrandSlug || "smiski");
  const ownedCount = figures.filter(
    (f) => (entryMap[f.id.toLowerCase()]?.owned_qty || 0) > 0,
  ).length;
  const wishlistCount = figures.filter(
    (f) => !!entryMap[f.id.toLowerCase()]?.wishlist,
  ).length;

  return (
    <Screen>
      <View style={styles.top}>
        <BackButton onPress={() => navigation.goBack()} label={t("back")} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {titleName}
          </Text>
          <Text style={styles.subtitle}>
            {viewMode === "wishlist"
              ? `${wishlistCount} · ${t("wishlist")}`
              : `${ownedCount}/${figures.length} · ${t("friendCollection")}`}
          </Text>
        </View>
      </View>

      {brands.length > 1 ? (
        <View style={styles.brandRow}>
          {brands.map((b) => (
            <SoftPressable
              key={b.slug}
              style={[styles.brandChip, activeBrandSlug === b.slug && styles.brandChipOn]}
              onPress={() => setBrandSlug(b.slug)}
            >
              <Text
                style={[
                  styles.brandChipText,
                  activeBrandSlug === b.slug && styles.brandChipTextOn,
                ]}
              >
                {b.name}
              </Text>
            </SoftPressable>
          ))}
        </View>
      ) : null}

      <View style={styles.segWrap}>
        <SegmentedControl
          value={bucket}
          onChange={(v) => setBucket(v)}
          options={[
            { key: "main", label: t("main") },
            { key: "extras", label: t("extras") },
          ]}
        />
        <SegmentedControl
          variant="tabs"
          accent={theme.bar}
          value={viewMode}
          onChange={setViewMode}
          options={[
            { key: "owned", label: t("owned") },
            { key: "wishlist", label: t("wishlist") },
          ]}
        />
      </View>

      {loading ? (
        <ActivityIndicator color={theme.accent || colors.mintDeep} style={{ marginTop: 40 }} />
      ) : error ? (
        <EmptyState title={t("connectionError")} subtitle={error} />
      ) : !sections.length ? (
        <EmptyState
          title={viewMode === "wishlist" ? t("wishlistEmpty") : t("emptyTitle")}
          subtitle={
            viewMode === "wishlist" ? t("friendWishlistEmptyBody") : t("friendOwnedEmpty")
          }
        />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.key}
          contentContainerStyle={{ paddingBottom: space.xxl, paddingHorizontal: space.xl }}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <Text style={styles.seriesTitle}>{section.series.name_en}</Text>
          )}
          renderItem={({ item, section }) => (
            <View style={styles.row}>
              {item.figures.map((fig) => {
                const entry = entryMap[fig.id.toLowerCase()];
                return (
                <View key={fig.id} style={styles.cell}>
                  <ChecklistFigureCard
                    figure={fig}
                    brandSlug={activeBrandSlug || undefined}
                    ownedQty={entry?.owned_qty || 0}
                    wishlist={entry?.wishlist || false}
                    tradeQty={entry?.trade_qty || 0}
                    hideCheck
                    fill
                    onPress={() => setPreview({ figure: fig, seriesName: section.series.name_en })}
                  />
                </View>
                );
              })}
              {Array.from({ length: Math.max(0, 3 - item.figures.length) }).map((_, i) => (
                <View key={`pad-${i}`} style={styles.cell} />
              ))}
            </View>
          )}
        />
      )}
      <FigurePreview
        visible={!!preview}
        figure={preview?.figure || null}
        seriesName={preview?.seriesName}
        brandSlug={activeBrandSlug || undefined}
        ownedQty={preview ? entryMap[preview.figure.id.toLowerCase()]?.owned_qty || 0 : 0}
        wishlist={preview ? entryMap[preview.figure.id.toLowerCase()]?.wishlist : false}
        tradeQty={preview ? entryMap[preview.figure.id.toLowerCase()]?.trade_qty || 0 : 0}
        onClose={() => setPreview(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    marginBottom: space.md,
  },
  title: { ...type.title, fontSize: 24, lineHeight: 30, color: colors.text },
  subtitle: { ...type.caption, color: colors.textMuted, marginTop: 2 },
  brandRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: space.xl,
    marginBottom: space.md,
  },
  brandChip: {
    ...surface.field,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.full,
  },
  brandChipOn: { backgroundColor: colors.text },
  brandChipText: { ...type.caption, color: colors.textMuted },
  brandChipTextOn: { color: colors.white, fontFamily: fonts.semibold },
  segWrap: { paddingHorizontal: space.xl, marginBottom: space.md, gap: space.sm },
  seriesTitle: {
    ...type.display,
    fontSize: 17,
    lineHeight: 22,
    color: colors.text,
    marginTop: space.lg,
    marginBottom: space.md,
  },
  row: { flexDirection: "row", gap: 8, marginBottom: 8 },
  cell: { flex: 1 },
});
