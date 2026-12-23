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
import { useLayout } from "../hooks/useLayout";
import { useLocale } from "../i18n/LocaleContext";
import { api } from "../services/api";
import { colors, fonts, getBrandTheme, radius, space, surface, type } from "../theme";
import type { CollectionItem, Figure, Series } from "../types/models";
import { chunkItems, padRow } from "../utils/grid";

type Bucket = "main" | "extras";
type FriendView = "owned" | "likes";
type LikeBucket = "missing" | "owned";
type RouteParams = {
  FriendCollection: { friendId: string; username?: string };
};

type FigureRow = { key: string; figures: Figure[] };
type SeriesSection = {
  series: Series;
  data: FigureRow[];
};

function chunkFigures(figures: Figure[], size = 3): FigureRow[] {
  return chunkItems(figures, size).map((slice) => ({
    key: slice.map((f) => f.id).join("-"),
    figures: slice,
  }));
}

type FriendCollectionProps = {
  friendId?: string;
  username?: string;
  embedded?: boolean;
};

export function FriendCollectionScreen({
  friendId: friendIdProp,
  username: usernameProp,
  embedded = false,
}: FriendCollectionProps = {}) {
  const navigation = useNavigation();
  const { t } = useLocale();
  const { token } = useAuth();
  const { figureColumns } = useLayout();
  const route = useRoute<RouteProp<RouteParams, "FriendCollection">>();
  const friendId = friendIdProp || route.params?.friendId;
  const titleName = usernameProp || route.params?.username || t("friendCollection");

  const [items, setItems] = useState<CollectionItem[]>([]);
  const [likedItems, setLikedItems] = useState<CollectionItem[]>([]);
  const [likedIds, setLikedIds] = useState<Record<string, true>>({});
  const [brandSlug, setBrandSlug] = useState<string | null>(null);
  const [bucket, setBucket] = useState<Bucket>("main");
  const [viewMode, setViewMode] = useState<FriendView>("owned");
  const [likeBucket, setLikeBucket] = useState<LikeBucket>("missing");
  const [series, setSeries] = useState<Series[]>([]);
  const [figures, setFigures] = useState<Figure[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ figure: Figure; seriesName: string } | null>(null);
  const [loadedFriendId, setLoadedFriendId] = useState<string | null>(null);
  if (embedded && friendId && loadedFriendId !== friendId) {
    setLoadedFriendId(friendId);
    setPreview(null);
    setBrandSlug(null);
  }

  const entryMap = useMemo(() => {
    const map: Record<
      string,
      { owned_qty: number; trade_qty: number }
    > = {};
    for (const item of [...items, ...likedItems]) {
      const id = String(item.figure_id || "").toLowerCase();
      if (!id) continue;
      const prev = map[id];
      map[id] = {
        owned_qty: Math.max(item.owned_qty || 0, prev?.owned_qty || 0),
        trade_qty: Math.max(item.trade_qty || 0, prev?.trade_qty || 0),
      };
    }
    return map;
  }, [items, likedItems]);

  const brands = useMemo(() => {
    const seen = new Map<string, string>();
    const source = viewMode === "likes" ? likedItems : items;
    for (const item of source) {
      if (viewMode === "owned" && (item.owned_qty || 0) <= 0) continue;
      if (viewMode === "likes") {
        const owned = (item.owned_qty || 0) > 0;
        if (likeBucket === "owned" ? !owned : owned) continue;
      }
      const slug = item.brand_slug || "smiski";
      if (!seen.has(slug)) seen.set(slug, item.brand_name || slug);
    }
    return Array.from(seen.entries()).map(([slug, name]) => ({ slug, name }));
  }, [items, likedItems, viewMode, likeBucket]);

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
      const nextLiked =
        res.liked_items ||
        res.items.filter((item) => item.wishlist);
      setLikedItems(nextLiked);
      const nextIds: Record<string, true> = {};
      for (const id of res.liked_figure_ids || nextLiked.map((item) => item.figure_id)) {
        nextIds[String(id).toLowerCase()] = true;
      }
      setLikedIds(nextIds);
      const firstBrand =
        res.items.find((i) => (i.owned_qty || 0) > 0 && i.brand_slug)?.brand_slug ||
        nextLiked.find((i) => i.brand_slug)?.brand_slug ||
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
        if (viewMode === "likes") {
          figs = figs.filter((f) => {
            if (!likedIds[f.id.toLowerCase()]) return false;
            const owned = (entryMap[f.id.toLowerCase()]?.owned_qty || 0) > 0;
            return likeBucket === "owned" ? owned : !owned;
          });
        } else {
          figs = figs.filter((f) => (entryMap[f.id.toLowerCase()]?.owned_qty || 0) > 0);
        }
        return { series: s, data: chunkFigures(figs, figureColumns) };
      })
      .filter((s) => s.data.length > 0);
  }, [series, figures, viewMode, likeBucket, entryMap, likedIds, figureColumns]);

  const theme = getBrandTheme(activeBrandSlug || "smiski");
  const ownedCount = figures.filter(
    (f) => (entryMap[f.id.toLowerCase()]?.owned_qty || 0) > 0,
  ).length;
  const likedCount = figures.filter((f) => {
    if (!likedIds[f.id.toLowerCase()]) return false;
    const owned = (entryMap[f.id.toLowerCase()]?.owned_qty || 0) > 0;
    return likeBucket === "owned" ? owned : !owned;
  }).length;

  return (
    <Screen>
      <View style={styles.top}>
        {embedded ? null : <BackButton onPress={() => navigation.goBack()} label={t("back")} />}
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {titleName}
          </Text>
          <Text style={styles.subtitle}>
            {viewMode === "likes"
              ? `${likedCount} · ${t("wishlist")}`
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
            { key: "likes", label: t("wishlist") },
          ]}
        />
        {viewMode === "likes" ? (
          <SegmentedControl
            variant="tabs"
            accent={theme.bar}
            value={likeBucket}
            onChange={setLikeBucket}
            options={[
              { key: "missing", label: t("likesNotOwned") },
              { key: "owned", label: t("likesOwned") },
            ]}
          />
        ) : null}
      </View>

      {loading ? (
        <ActivityIndicator color={theme.accent || colors.mintDeep} style={{ marginTop: 40 }} />
      ) : error ? (
        <EmptyState title={t("connectionError")} subtitle={error} />
      ) : !sections.length ? (
        <EmptyState
          title={viewMode === "likes" ? t("wishlistEmpty") : t("emptyTitle")}
          subtitle={
            viewMode === "likes" ? t("friendWishlistEmptyBody") : t("friendOwnedEmpty")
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
              {padRow(item.figures, figureColumns).map((fig, index) => {
                if (!fig) return <View key={`pad-${index}`} style={styles.cell} />;
                const entry = entryMap[fig.id.toLowerCase()];
                return (
                <View key={fig.id} style={styles.cell}>
                  <ChecklistFigureCard
                    figure={fig}
                    brandSlug={activeBrandSlug || undefined}
                    ownedQty={entry?.owned_qty || 0}
                    tradeQty={entry?.trade_qty || 0}
                    hideCheck
                    fill
                    liked={Boolean(likedIds[fig.id.toLowerCase()])}
                    onPress={() => setPreview({ figure: fig, seriesName: section.series.name_en })}
                  />
                </View>
                );
              })}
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
        liked={preview ? Boolean(likedIds[preview.figure.id.toLowerCase()]) : false}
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
