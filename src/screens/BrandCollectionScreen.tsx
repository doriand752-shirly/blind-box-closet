import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  SectionList,
  StyleSheet,
  Text,
  UIManager,
  View,
  Alert,
  type SectionListData,
} from "react-native";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import { AppIcon } from "../components/icons/AppIcon";
import { ChecklistFigureCard } from "../components/ChecklistFigureCard";
import { FigureEditSheet } from "../components/FigureEditSheet";
import { FigureImage } from "../components/FigureImage";
import { LikeHintModal } from "../components/LikeHintModal";
import { BackButton } from "../components/ui/BackButton";
import { EmptyState } from "../components/ui/EmptyState";
import { ProgressBar } from "../components/ui/ProgressBar";
import { Screen } from "../components/ui/Screen";
import { SearchField } from "../components/ui/SearchField";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { SoftPressable } from "../components/ui/SoftPressable";
import { ToggleChip } from "../components/ui/ToggleChip";
import { useCollectionApi } from "../hooks/useCollectionApi";
import { useFigureLikes } from "../hooks/useFigureLikes";
import { useLayout } from "../hooks/useLayout";
import { useLocale } from "../i18n/LocaleContext";
import { api } from "../services/api";
import { hasSeenLikeHint, markLikeHintSeen } from "../services/likeHint";
import { colors, fonts, getBrandTheme, radius, space, surface, type } from "../theme";
import type { Figure, Series } from "../types/models";
import type { LocalEntry } from "../services/localCollection";
import { chunkItems, padRow } from "../utils/grid";
import { seriesBucket } from "../utils/productForm";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type Filter = "all" | "owned" | "trade" | "liked";
type Bucket = "main" | "extras";

type SeriesBlock = {
  series: Series;
  figures: Figure[];
};

type FigureRow = {
  key: string;
  figures: Figure[];
};

type SeriesSection = {
  series: Series;
  fullOwned: number;
  fullTotal: number;
  collapsed: boolean;
  data: FigureRow[];
};

function isHippersSeries(series: Series): boolean {
  return (
    (series.product_form || "").toLowerCase() === "hippers" ||
    /hippers/i.test(series.name_en || "")
  );
}

function chunkFigures(figures: Figure[], size = 3): FigureRow[] {
  return chunkItems(figures, size).map((slice) => ({
    key: slice.map((f) => f.id).join("-"),
    figures: slice,
  }));
}

type BrandCollectionProps = {
  brandSlug?: string;
  focusSeriesId?: string;
  initialQuery?: string;
  embedded?: boolean;
};

export function BrandCollectionScreen({
  brandSlug: brandSlugProp,
  focusSeriesId: focusSeriesIdProp,
  initialQuery: initialQueryProp,
  embedded = false,
}: BrandCollectionProps = {}) {
  const navigation = useNavigation<any>();
  const { t } = useLocale();
  const { figureColumns, split } = useLayout();
  const route =
    useRoute<
      RouteProp<
        Record<string, { brandSlug?: string; focusSeriesId?: string; initialQuery?: string }>,
        string
      >
    >();
  const brandSlug = brandSlugProp || route.params?.brandSlug || "smiski";
  const focusSeriesId = focusSeriesIdProp ?? route.params?.focusSeriesId;
  const initialQuery = initialQueryProp ?? route.params?.initialQuery ?? "";
  const theme = getBrandTheme(brandSlug);

  const formLabel = (form: string | null | undefined) => {
    switch ((form || "blind_box_mini").toLowerCase()) {
      case "blind_box_mini":
        return t("formCore");
      case "hippers":
        return t("formHippers");
      case "hanging":
        return t("formHanging");
      case "strap":
        return t("formStrap");
      case "bath_ball":
        return t("formBathBall");
      case "keychain":
        return t("formKeychain");
      case "accessory":
        return t("formAccessory");
      case "light":
        return t("formLight");
      case "plush":
        return t("formPlush");
      default:
        return t("formOther");
    }
  };

  const { loadCollection, upsert, getLocalMap } = useCollectionApi();
  const { likedIds, isLiked, load: loadLikes, setLiked } = useFigureLikes();
  const [blocks, setBlocks] = useState<SeriesBlock[]>([]);
  const [entryMap, setEntryMap] = useState<Record<string, LocalEntry>>({});
  const [filter, setFilter] = useState<Filter>("all");
  const [bucket, setBucket] = useState<Bucket>("main");
  const [q, setQ] = useState("");
  const [hippersOnly, setHippersOnly] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Figure | null>(null);
  const [likeCount, setLikeCount] = useState(0);
  const [hintFigure, setHintFigure] = useState<Figure | null>(null);
  const hydrated = useRef<string | null>(null);
  const listRef = useRef<SectionList<FigureRow, SeriesSection>>(null);
  const scrolledFocus = useRef<string | null>(null);
  const [appliedFocus, setAppliedFocus] = useState<string | null>(null);
  const focusToken = focusSeriesId ? `${brandSlug}:${focusSeriesId}:${initialQuery}` : "";
  if (focusSeriesId && focusToken && blocks.length && appliedFocus !== focusToken) {
    const seriesId = focusSeriesId;
    const block = blocks.find((b) => b.series.id === seriesId);
    if (block) {
      setAppliedFocus(focusToken);
      setBucket(seriesBucket(block.series.product_form));
      setHippersOnly(isHippersSeries(block.series));
      setQ(initialQuery);
      setCollapsed((current) => ({ ...current, [seriesId]: false }));
    }
  } else if (!focusToken && appliedFocus) {
    setAppliedFocus(null);
    setQ("");
    setHippersOnly(false);
  }

  const load = useCallback(async () => {
    if (hydrated.current !== brandSlug) setLoading(true);
    try {
      const data = await api.brandChecklist(brandSlug, "all");
      const bySeries = new Map<string, SeriesBlock>();
      for (const s of data.series) {
        bySeries.set(s.id, { series: s, figures: [] });
      }
      for (const f of data.figures) {
        const block = bySeries.get(f.series_id);
        if (block) block.figures.push(f);
      }
      const details = [...bySeries.values()];
      setBlocks(details);

      if (hydrated.current !== brandSlug) {
        // All series start collapsed — testers asked not to auto-open Series 1.
        const initial: Record<string, boolean> = {};
        for (const b of details) initial[b.series.id] = true;
        setCollapsed(initial);
        hydrated.current = brandSlug;
      }

      const col = await loadCollection();
      const local = await getLocalMap();
      const map: Record<string, LocalEntry> = { ...local };
      for (const item of col.items) {
        const prev = map[item.figure_id];
        map[item.figure_id] = {
          figure_id: item.figure_id,
          owned_qty: Math.max(item.owned_qty || 0, prev?.owned_qty || 0),
          wishlist: item.wishlist || !!prev?.wishlist,
          trade_qty: prev?.trade_qty || 0,
          notes: item.notes ?? prev?.notes ?? null,
        };
      }
      setEntryMap(map);
    } finally {
      setLoading(false);
    }
  }, [brandSlug, loadCollection, getLocalMap]);

  useFocusEffect(
    useCallback(() => {
      void (async () => {
        await loadLikes();
        await load();
      })();
    }, [load, loadLikes]),
  );

  const openFigure = (figure: Figure) => {
    setSelected(figure);
    setLikeCount(0);
    void api
      .figureLikeCount(figure.id)
      .then((res) => setLikeCount(res.like_count))
      .catch(() => setLikeCount(0));
  };

  const scopedBlocks = useMemo(() => {
    return blocks.filter((b) => {
      if (hippersOnly) return isHippersSeries(b.series);
      return seriesBucket(b.series.product_form) === bucket;
    });
  }, [blocks, hippersOnly, bucket]);

  const totals = useMemo(() => {
    let owned = 0;
    let total = 0;
    for (const b of scopedBlocks) {
      total += b.figures.length;
      owned += b.figures.filter((f) => (entryMap[f.id]?.owned_qty || 0) > 0).length;
    }
    return { owned, total };
  }, [scopedBlocks, entryMap]);
  const totalPct = totals.total ? Math.round((totals.owned / totals.total) * 100) : 0;
  // Only Smiski-style catalogs have Hippers; the filter is noise everywhere else.
  const hasHippers = useMemo(() => blocks.some((b) => isHippersSeries(b.series)), [blocks]);

  const sections = useMemo(() => {
    const query = q.trim().toLowerCase();
    const result: SeriesSection[] = [];
    // A search looks through the whole brand, not only the current Main / Extras tab.
    const pool = query ? blocks : scopedBlocks;

    for (const b of pool) {
      if (hippersOnly && !isHippersSeries(b.series)) continue;
      const seriesHit =
        !!query &&
        (`${b.series.name_en} ${b.series.name_ja || ""}`.toLowerCase().includes(query) ||
          (isHippersSeries(b.series) && query.includes("hippers")));
      let figs = b.figures;
      if (filter === "owned") figs = figs.filter((f) => (entryMap[f.id]?.owned_qty || 0) > 0);
      if (filter === "liked") figs = figs.filter((f) => Boolean(likedIds[f.id]));
      if (filter === "trade") figs = figs.filter((f) => (entryMap[f.id]?.trade_qty || 0) > 0);
      if (query && !seriesHit) {
        figs = figs.filter(
          (f) =>
            f.name_en.toLowerCase().includes(query) ||
            (f.name_ja || "").toLowerCase().includes(query),
        );
      }
      if ((query || filter !== "all") && figs.length === 0) continue;

      const fullOwned = b.figures.filter((f) => (entryMap[f.id]?.owned_qty || 0) > 0).length;
      const isCollapsed = query ? false : collapsed[b.series.id] !== false;
      result.push({
        series: b.series,
        fullOwned,
        fullTotal: b.figures.length,
        collapsed: isCollapsed,
        data: isCollapsed ? [] : chunkFigures(figs, figureColumns),
      });
    }
    return result;
  }, [blocks, scopedBlocks, entryMap, filter, q, collapsed, hippersOnly, likedIds, figureColumns]);

  useEffect(() => {
    if (!focusToken) return;
    const index = sections.findIndex((s) => s.series.id === focusSeriesId && !s.collapsed);
    if (index < 0 || scrolledFocus.current === focusToken) return;
    const timer = setTimeout(() => {
      scrolledFocus.current = focusToken;
      listRef.current?.scrollToLocation({
        sectionIndex: index,
        itemIndex: 0,
        animated: true,
        viewPosition: 0,
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [focusToken, focusSeriesId, sections]);

  const toggleOwnedQuick = async (figure: Figure) => {
    const prev = entryMap[figure.id];
    const owned = (prev?.owned_qty || 0) > 0 ? 0 : Math.max(1, prev?.owned_qty || 1);
    const next: LocalEntry = {
      figure_id: figure.id,
      owned_qty: owned,
      wishlist: !!prev?.wishlist,
      trade_qty: prev?.trade_qty || 0,
      notes: prev?.notes ?? null,
    };
    setEntryMap((m) => ({ ...m, [figure.id]: next }));
    await upsert({
      figureId: figure.id,
      owned_qty: next.owned_qty,
      wishlist: next.wishlist,
      trade_qty: next.trade_qty,
    });
  };

  const applyLike = async (figure: Figure, liked: boolean) => {
    try {
      const count = await setLiked(figure.id, liked);
      if (selected?.id === figure.id && typeof count === "number") setLikeCount(count);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : t("connectionError");
      Alert.alert(t("error"), message);
    }
  };

  const requestLike = async (figure: Figure) => {
    const next = !isLiked(figure.id);
    if (next && !(await hasSeenLikeHint())) {
      setHintFigure(figure);
      return;
    }
    await applyLike(figure, next);
  };

  const confirmLikeHint = async () => {
    const figure = hintFigure;
    setHintFigure(null);
    await markLikeHintSeen();
    if (figure) await applyLike(figure, true);
  };

  const saveSheet = async (next: { owned_qty: number; trade_qty: number }) => {
    if (!selected) return;
    const wishlist = !!entryMap[selected.id]?.wishlist;
    setEntryMap((m) => ({
      ...m,
      [selected.id]: {
        figure_id: selected.id,
        owned_qty: next.owned_qty,
        wishlist,
        trade_qty: next.trade_qty,
        notes: m[selected.id]?.notes ?? null,
      },
    }));
    await upsert({
      figureId: selected.id,
      owned_qty: next.owned_qty,
      wishlist,
      trade_qty: next.trade_qty,
    });
  };

  if (loading && !blocks.length) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={colors.progressActive} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.topBar}>
        {embedded ? null : <BackButton onPress={() => navigation.goBack()} label={t("back")} />}
        <Text style={styles.title} numberOfLines={1}>
          {theme.label}
        </Text>
      </View>

      <View style={styles.summary}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryCount}>
            <Text style={styles.summaryOwned}>{totals.owned}</Text>
            {` / ${totals.total}`}
          </Text>
          <Text style={styles.summaryPct}>{totalPct} %</Text>
        </View>
        <ProgressBar
          progress={totalPct}
          height={10}
          peek
          fillColor={theme.bar}
          trackColor={colors.progressTrack}
        />
      </View>

      <View style={styles.controls}>
        <SegmentedControl
          value={bucket}
          onChange={setBucket}
          options={[
            { key: "main", label: t("main") },
            { key: "extras", label: t("extras") },
          ]}
        />
        <SearchField
          value={q}
          onChangeText={setQ}
          placeholder={t("searchCollection")}
        />
        <SegmentedControl
          variant="tabs"
          accent={theme.bar}
          value={filter}
          onChange={setFilter}
          options={[
            { key: "all", label: t("all") },
            { key: "owned", label: t("owned") },
            { key: "trade", label: t("trade") },
            { key: "liked", label: t("wishlist") },
          ]}
        />
        {hasHippers ? (
          <ToggleChip
            label={t("hippersOnly")}
            on={hippersOnly}
            onPress={() => setHippersOnly((on) => !on)}
          />
        ) : null}
      </View>

      <SectionList
        ref={listRef}
        sections={sections as SectionListData<FigureRow, SeriesSection>[]}
        keyExtractor={(item) => item.key}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState
            title={bucket === "extras" ? t("emptyExtras") : t("emptyTitle")}
            subtitle={
              bucket === "extras" ? t("emptyExtrasSubtitle") : t("emptySubtitle")
            }
          />
        }
        renderSectionHeader={({ section }) => {
          const pct = section.fullTotal
            ? Math.round((section.fullOwned / section.fullTotal) * 100)
            : 0;
          return (
            <SoftPressable
              style={styles.seriesCard}
              scaleTo={0.99}
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                Haptics.selectionAsync().catch(() => undefined);
                setCollapsed((c) => ({
                  ...c,
                  [section.series.id]: !c[section.series.id],
                }));
              }}
            >
              {section.series.cover_image_url ? (
                <View style={[styles.seriesIcon, { backgroundColor: theme.cardEnd }]}>
                  <FigureImage
                    uri={section.series.cover_image_url}
                    brandSlug={brandSlug}
                    contentFit="contain"
                  />
                </View>
              ) : null}
              <View style={{ flex: 1 }}>
                <Text style={styles.seriesName} numberOfLines={2}>
                  {section.series.name_en}
                </Text>
                <Text style={styles.seriesLabel}>
                  {formLabel(section.series.product_form)}
                </Text>
                <ProgressBar
                  progress={pct}
                  height={5}
                  fillColor={theme.bar}
                  trackColor={colors.progressTrack}
                />
              </View>
              {pct >= 100 ? (
                <View style={[styles.seriesDone, { backgroundColor: theme.bar }]}>
                  <AppIcon name="check" size={14} color={colors.white} strokeWidth={2.6} />
                </View>
              ) : (
                <Text style={styles.seriesCount}>
                  {section.fullOwned}
                  <Text style={styles.seriesTotal}>/{section.fullTotal}</Text>
                </Text>
              )}
              <AppIcon
                name={section.collapsed ? "down" : "up"}
                size={18}
                color={colors.textDim}
                strokeWidth={2}
              />
            </SoftPressable>
          );
        }}
        renderItem={({ item }) => (
          <View style={styles.gridRow}>
            {padRow(item.figures, figureColumns).map((fig, index) =>
              fig ? (
                <ChecklistFigureCard
                  key={fig.id}
                  figure={fig}
                  brandSlug={brandSlug}
                  ownedQty={entryMap[fig.id]?.owned_qty || 0}
                  tradeQty={entryMap[fig.id]?.trade_qty || 0}
                  selected={selected?.id === fig.id}
                  liked={Boolean(likedIds[fig.id])}
                  onToggleLike={() => void requestLike(fig)}
                  onToggleOwned={() => toggleOwnedQuick(fig)}
                  onPress={() => openFigure(fig)}
                />
              ) : (
                <View key={`pad-${index}`} style={styles.gridPad} />
              ),
            )}
          </View>
        )}
      />

      <FigureEditSheet
        visible={!!selected}
        figure={selected}
        seriesName={
          selected
            ? blocks.find((b) => b.figures.some((f) => f.id === selected.id))?.series.name_en
            : undefined
        }
        initialOwned={selected ? entryMap[selected.id]?.owned_qty || 0 : 0}
        initialTrade={selected ? entryMap[selected.id]?.trade_qty || 0 : 0}
        liked={selected ? Boolean(likedIds[selected.id]) : false}
        likeCount={likeCount}
        onToggleLike={selected ? () => void requestLike(selected) : undefined}
        onClose={() => setSelected(null)}
        onSave={saveSheet}
        inline={split}
      />
      <LikeHintModal visible={!!hintFigure} onConfirm={() => void confirmLikeHint()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.xl,
    marginBottom: space.sm,
    gap: space.xs,
  },
  title: { ...type.title, fontSize: 26, lineHeight: 32, color: colors.text, flex: 1 },
  summary: { paddingHorizontal: space.xl, marginBottom: space.lg },
  summaryRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  summaryCount: { ...type.caption, color: colors.textMuted },
  summaryOwned: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  summaryPct: { ...type.caption, fontFamily: fonts.semibold, color: colors.textMuted },
  controls: {
    paddingHorizontal: space.xl,
    gap: space.sm,
    marginBottom: space.md,
  },
  listContent: {
    paddingHorizontal: space.xl,
    paddingBottom: space.xxl,
  },
  seriesCard: {
    ...surface.card,
    marginTop: space.sm,
    marginBottom: space.md,
    padding: space.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  seriesIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    overflow: "hidden",
    padding: 4,
  },
  seriesName: { ...type.display, fontSize: 17, lineHeight: 21, color: colors.text },
  seriesLabel: { ...type.micro, color: colors.textDim, marginTop: 1, marginBottom: 8 },
  seriesCount: { fontFamily: fonts.bold, color: colors.text, fontSize: 15 },
  seriesTotal: { fontFamily: fonts.medium, color: colors.textDim, fontSize: 13 },
  seriesDone: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  gridRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 2,
  },
  gridPad: { flex: 1, minWidth: 0 },
});
