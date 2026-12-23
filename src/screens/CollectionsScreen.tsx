import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import Constants from "expo-constants";
import { AppIcon } from "../components/icons/AppIcon";
import { BrandHeroCard } from "../components/BrandHeroCard";
import { HomeAdFreeChip } from "../components/HomeAdFreeChip";
import { FigureImage } from "../components/FigureImage";
import { WhatsNewModal } from "../components/WhatsNewModal";
import { EmptyState } from "../components/ui/EmptyState";
import { Screen } from "../components/ui/Screen";
import { SearchField } from "../components/ui/SearchField";
import { SoftPressable } from "../components/ui/SoftPressable";
import { SplitPane } from "../components/ui/SplitPane";
import { useCollectionApi } from "../hooks/useCollectionApi";
import { useLayout } from "../hooks/useLayout";
import { useLocale } from "../i18n/LocaleContext";
import { BrandCollectionScreen } from "./BrandCollectionScreen";
import { api } from "../services/api";
import {
  getFavoriteBrands,
  sortBrandsByFavorites,
} from "../services/brandPrefs";
import {
  ackSeries,
  ackWhatsNew,
  findNewSeries,
  loadWhatsNew,
  type NamedBrand,
  type SeenSeries,
} from "../services/catalogNews";
import { brand, getBrandTheme, colors, fonts, radius, space, surface, type } from "../theme";
import type { Brand } from "../types/models";

type BrandProgress = {
  brand: Brand;
  owned: number;
  total: number;
  cover: string | null;
};

type SearchHit = {
  key: string;
  brandSlug: string;
  brandName: string;
  seriesId: string;
  title: string;
  subtitle: string;
  image: string | null;
  query?: string;
};

const APP_VERSION = Constants.expoConfig?.version || "1.1.13";

export function CollectionsScreen() {
  const navigation = useNavigation<any>();
  const { t } = useLocale();
  const { brandColumns, split } = useLayout();
  const homeBrandColumns = split ? 1 : brandColumns;
  const { loadCollection, getLocalMap } = useCollectionApi();
  const [paneBrand, setPaneBrand] = useState<{
    brandSlug: string;
    focusSeriesId?: string;
    initialQuery?: string;
  } | null>(null);
  const [rows, setRows] = useState<BrandProgress[]>([]);
  const [brandSlugs, setBrandSlugs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [newSeries, setNewSeries] = useState<SeenSeries[]>([]);
  const [whatsNew, setWhatsNew] = useState<NamedBrand[] | null>(null);
  const [liveBrands, setLiveBrands] = useState<NamedBrand[]>([]);

  const load = useCallback(
    async (soft = false) => {
      if (soft) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [brandsRes, col, favorites, local] = await Promise.all([
          api.brands(),
          loadCollection(),
          getFavoriteBrands(),
          getLocalMap(),
        ]);
        const ownedByFigure: Record<string, number> = {};
        for (const [id, entry] of Object.entries(local)) {
          if ((entry.owned_qty || 0) > 0) ownedByFigure[id] = entry.owned_qty;
        }
        for (const item of col.items) {
          ownedByFigure[item.figure_id] = Math.max(
            ownedByFigure[item.figure_id] || 0,
            item.owned_qty || 0,
          );
        }
        const ownedIds = new Set(
          Object.entries(ownedByFigure)
            .filter(([, qty]) => qty > 0)
            .map(([id]) => id),
        );

        const live = brandsRes.brands.filter((b) => (b.status || "live") === "live");
        const favSet = new Set(favorites);
        const selectedLive = live.filter((b) => favSet.has(b.slug));
        const orderedLive = sortBrandsByFavorites(
          selectedLive.length ? selectedLive : live,
          favorites,
        );
        setBrandSlugs(orderedLive.map((b) => b.slug));
        setLiveBrands(live.map((b) => ({ slug: b.slug, name: b.name })));

        const progress: BrandProgress[] = [];
        const seenSeries: SeenSeries[] = [];
        for (const brand of orderedLive) {
          const checklist = await api.brandChecklist(brand.slug, "all");
          for (const series of checklist.series) {
            seenSeries.push({
              id: series.id,
              name: series.name_en,
              brandSlug: brand.slug,
              brandName: brand.name,
            });
          }
          const total =
            brand.figure_count ||
            checklist.figures.length ||
            brand.main_figure_count ||
            0;
          const owned = checklist.figures.filter((f) => ownedIds.has(f.id)).length;
          const seriesCover =
            checklist.series.find(
              (s) =>
                s.cover_image_url &&
                !s.cover_image_url.includes("smiski-unknown") &&
                !s.cover_image_url.includes("placeholder") &&
                /\/media\/series\//.test(s.cover_image_url),
            )?.cover_image_url ||
            checklist.series.find(
              (s) =>
                s.cover_image_url &&
                !s.cover_image_url.includes("smiski-unknown") &&
                !s.cover_image_url.includes("placeholder"),
            )?.cover_image_url ||
            null;
          const cover =
            (brand.hero_image_url && !brand.hero_image_url.includes("smiski-unknown")
              ? brand.hero_image_url
              : null) || seriesCover;
          progress.push({ brand, owned, total, cover });
        }

        setRows(progress);
        setNewSeries(
          await findNewSeries(
            seenSeries,
            orderedLive.map((b) => b.slug),
          ),
        );
        const news = await loadWhatsNew({
          version: APP_VERSION,
          brands: live.map((b) => ({ slug: b.slug, name: b.name })),
          onboardingDone: true,
        });
        setWhatsNew(news.show ? news.brands : null);
      } catch (e: any) {
        setError(e?.message || t("loadErrorSubtitle"));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [loadCollection, getLocalMap, t],
  );

  useFocusEffect(
    useCallback(() => {
      load(true);
    }, [load]),
  );

  useEffect(() => {
    const q = query.trim();
    let cancel = false;
    const timer = setTimeout(() => {
      if (cancel) return;
      if (q.length < 2 || !brandSlugs.length) {
        setHits([]);
        setSearching(false);
        return;
      }
      setSearching(true);
      api
        .searchCatalog(q, brandSlugs)
        .then((res) => {
          if (cancel) return;
          const seriesHits: SearchHit[] = res.series.map((s) => ({
            key: `series-${s.id}`,
            brandSlug: s.brand_slug,
            brandName: s.brand_name,
            seriesId: s.id,
            title: s.name_en,
            subtitle: s.brand_name,
            image: s.cover_image_url || s.image_url,
          }));
          const figureHits: SearchHit[] = res.figures.map((f) => ({
            key: `figure-${f.id}`,
            brandSlug: f.brand_slug,
            brandName: f.brand_name,
            seriesId: f.series_id,
            title: f.name_en,
            subtitle: `${f.series_name} · ${f.brand_name}`,
            image: f.image_url,
            query: f.name_en,
          }));
          setHits([...seriesHits, ...figureHits]);
        })
        .catch(() => {
          if (!cancel) setHits([]);
        })
        .finally(() => {
          if (!cancel) setSearching(false);
        });
    }, q.length < 2 ? 0 : 280);
    return () => {
      cancel = true;
      clearTimeout(timer);
    };
  }, [query, brandSlugs]);

  const openBrand = (brandSlug: string, focusSeriesId?: string, initialQuery = "") => {
    if (split) {
      setPaneBrand({ brandSlug, focusSeriesId, initialQuery });
      return;
    }
    navigation.navigate("BrandCollection", {
      brandSlug,
      focusSeriesId,
      initialQuery,
    });
  };

  const openSeries = (hit: SearchHit) => {
    openBrand(hit.brandSlug, hit.seriesId, hit.query || "");
  };

  const dismissSeries = async () => {
    await ackSeries(newSeries.map((s) => s.id));
    setNewSeries([]);
  };

  const dismissWhatsNew = async () => {
    await ackWhatsNew(
      APP_VERSION,
      liveBrands.map((b) => b.slug),
    );
    setWhatsNew(null);
  };

  const searchingNow = query.trim().length >= 2;
  const previewSeries = newSeries.slice(0, 4);
  const extraSeries = Math.max(0, newSeries.length - previewSeries.length);
  const activePane = paneBrand || (rows[0] ? { brandSlug: rows[0].brand.slug } : null);

  const home = (
    <Screen>
      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => load(true)}
            tintColor={colors.progressActive}
          />
        }
      >
        <View style={styles.titleRow}>
          <Text style={styles.title}>{t("collections")}</Text>
          <View style={styles.titleActions}>
            <SoftPressable
              style={styles.wishBtn}
              onPress={() => navigation.navigate("Wishlist")}
              accessibilityRole="button"
              accessibilityLabel={t("openWishlist")}
              hitSlop={8}
            >
              <AppIcon name="heart" size={20} color={brand.blushDeep} strokeWidth={2.2} />
            </SoftPressable>
            <SoftPressable
              style={styles.addBtn}
              onPress={() => navigation.navigate("ManageCollections")}
              accessibilityRole="button"
              accessibilityLabel={t("addCollection")}
              hitSlop={8}
            >
              <AppIcon name="plus" size={20} color={colors.white} strokeWidth={2.2} />
            </SoftPressable>
          </View>
        </View>
        <HomeAdFreeChip />
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder={t("searchCloset")}
        />

        {newSeries.length && !searchingNow ? (
          <View style={styles.banner}>
            <View style={styles.bannerHead}>
              <Text style={styles.bannerTitle}>{t("newSeriesTitle")}</Text>
              <SoftPressable onPress={() => void dismissSeries()} hitSlop={8}>
                <AppIcon name="close" size={18} color={colors.textMuted} />
              </SoftPressable>
            </View>
            {previewSeries.map((series) => (
              <SoftPressable
                key={series.id}
                style={styles.bannerRow}
                onPress={() => openBrand(series.brandSlug, series.id, "")}
              >
                <Text style={styles.bannerName} numberOfLines={1}>
                  {series.name}
                </Text>
                <Text style={styles.bannerBrand} numberOfLines={1}>
                  {series.brandName}
                </Text>
              </SoftPressable>
            ))}
            {extraSeries ? (
              <Text style={styles.bannerMore}>{t("newSeriesMore", { count: extraSeries })}</Text>
            ) : null}
          </View>
        ) : null}

        {loading && !rows.length ? (
          <ActivityIndicator color={colors.progressActive} style={{ marginTop: 48 }} />
        ) : error && !rows.length ? (
          <EmptyState
            title={t("loadError")}
            subtitle={error}
          />
        ) : searchingNow ? (
          <View style={styles.results}>
            {searching && !hits.length ? (
              <ActivityIndicator color={colors.progressActive} style={{ marginTop: 24 }} />
            ) : !hits.length ? (
              <EmptyState title={t("searchClosetEmpty")} />
            ) : (
              hits.map((hit) => (
                <SoftPressable key={hit.key} style={styles.hit} onPress={() => openSeries(hit)}>
                  <FigureImage uri={hit.image} brandSlug={hit.brandSlug} style={styles.hitImage} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.hitTitle} numberOfLines={1}>
                      {hit.title}
                    </Text>
                    <Text style={styles.hitSub} numberOfLines={1}>
                      {hit.subtitle}
                    </Text>
                  </View>
                </SoftPressable>
              ))
            )}
          </View>
        ) : (
          <View style={homeBrandColumns > 1 ? styles.brandGrid : undefined}>
            {rows.map((row) => {
              const { brand, owned, total, cover } = row;
              const soon = brand.status === "coming_soon";
              return (
                <View
                  key={brand.id}
                  style={homeBrandColumns > 1 ? styles.brandCell : undefined}
                >
                  <BrandHeroCard
                    slug={brand.slug}
                    name={getBrandTheme(brand.slug).label || brand.name}
                    owned={owned}
                    total={total}
                    coverUrl={cover}
                    comingSoon={soon}
                    comingSoonLabel={t("comingSoon")}
                    onPress={() => openBrand(brand.slug)}
                  />
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
      <WhatsNewModal
        visible={whatsNew !== null}
        brands={whatsNew || []}
        onClose={() => void dismissWhatsNew()}
      />
    </Screen>
  );

  if (!split) return home;

  return (
    <SplitPane
      primary={home}
      secondary={
        activePane ? (
          <BrandCollectionScreen
            key={`${activePane.brandSlug}:${activePane.focusSeriesId || ""}:${activePane.initialQuery || ""}`}
            embedded
            brandSlug={activePane.brandSlug}
            focusSeriesId={activePane.focusSeriesId}
            initialQuery={activePane.initialQuery}
          />
        ) : (
          <Screen>
            <EmptyState title={t("emptyTitle")} subtitle={t("emptySubtitle")} />
          </Screen>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: space.xl, paddingBottom: space.xxl, paddingTop: space.md },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    marginBottom: space.sm,
  },
  title: { ...type.title, color: colors.text, flex: 1 },
  titleActions: { flexDirection: "row", alignItems: "center", gap: space.sm },
  wishBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: brand.blushWash,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  banner: {
    ...surface.card,
    marginTop: space.md,
    marginBottom: space.sm,
    padding: space.md,
    gap: 6,
  },
  bannerHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  bannerTitle: { ...type.display, fontSize: 17, lineHeight: 22, color: colors.text },
  bannerRow: { paddingVertical: 6 },
  bannerName: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  bannerBrand: { ...type.caption, color: colors.textMuted },
  bannerMore: { ...type.caption, color: colors.textDim, marginTop: 2 },
  results: { marginTop: space.md, gap: 10 },
  hit: {
    ...surface.card,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: space.sm,
  },
  hitImage: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.figureTile },
  hitTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  hitSub: { ...type.caption, color: colors.textMuted, marginTop: 2 },
  brandGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  brandCell: { width: "48.5%" },
});
