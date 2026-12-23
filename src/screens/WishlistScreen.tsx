import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { ChecklistFigureCard } from "../components/ChecklistFigureCard";
import { LikeHintModal } from "../components/LikeHintModal";
import { BackButton } from "../components/ui/BackButton";
import { EmptyState } from "../components/ui/EmptyState";
import { Screen } from "../components/ui/Screen";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { FigureImage } from "../components/FigureImage";
import { SplitPane } from "../components/ui/SplitPane";
import { SoftPressable } from "../components/ui/SoftPressable";
import { useCollectionApi } from "../hooks/useCollectionApi";
import { useFigureLikes } from "../hooks/useFigureLikes";
import { useLayout } from "../hooks/useLayout";
import { useLocale } from "../i18n/LocaleContext";
import { figureIdKey, loadCatalogFigures } from "../services/catalogIndex";
import { hasSeenLikeHint, markLikeHintSeen } from "../services/likeHint";
import { colors, fonts, radius, space, type } from "../theme";
import type { CollectionItem, Figure } from "../types/models";
import { chunkItems, padRow } from "../utils/grid";

type LikeBucket = "missing" | "owned";

export function WishlistScreen() {
  const navigation = useNavigation<any>();
  const { t } = useLocale();
  const { figureColumns, split } = useLayout();
  const { loadCollection, getLocalMap } = useCollectionApi();
  const { likedIds, isLiked, load: loadLikes, setLiked } = useFigureLikes();
  const [figuresById, setFiguresById] = useState<Record<string, Figure>>({});
  const [ownedById, setOwnedById] = useState<Record<string, number>>({});
  const [tradeById, setTradeById] = useState<Record<string, number>>({});
  const [bucket, setBucket] = useState<LikeBucket>("missing");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hintFigure, setHintFigure] = useState<Figure | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await loadLikes();
      const [collection, figures, local] = await Promise.all([
        loadCollection(),
        loadCatalogFigures(),
        getLocalMap(),
      ]);
      const byId: Record<string, Figure> = {};
      for (const figure of figures) {
        byId[figureIdKey(figure.id)] = figure;
      }
      const owned: Record<string, number> = {};
      const trade: Record<string, number> = {};
      for (const item of collection.items as CollectionItem[]) {
        const id = figureIdKey(item.figure_id);
        owned[id] = item.owned_qty || 0;
        trade[id] = item.trade_qty || 0;
      }
      for (const [rawId, entry] of Object.entries(local)) {
        const id = figureIdKey(rawId);
        owned[id] = Math.max(owned[id] || 0, entry.owned_qty || 0);
        trade[id] = Math.max(trade[id] || 0, entry.trade_qty || 0);
      }
      setFiguresById(byId);
      setOwnedById(owned);
      setTradeById(trade);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : t("loadError");
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [getLocalMap, loadCollection, loadLikes, t]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const likedFigures = useMemo(() => {
    return Object.keys(likedIds)
      .map((id) => figuresById[figureIdKey(id)])
      .filter((figure): figure is Figure => Boolean(figure))
      .sort((a, b) => {
        const brand = (a.brand_name || "").localeCompare(b.brand_name || "");
        if (brand) return brand;
        return (a.name_en || "").localeCompare(b.name_en || "");
      });
  }, [figuresById, likedIds]);

  const visible = useMemo(() => {
    return likedFigures.filter((figure) => {
      const owned = (ownedById[figureIdKey(figure.id)] || 0) > 0;
      return bucket === "owned" ? owned : !owned;
    });
  }, [bucket, likedFigures, ownedById]);

  const applyLike = async (figure: Figure, liked: boolean) => {
    try {
      await setLiked(figure.id, liked);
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

  const openFigure = (figure: Figure) => {
    navigation.navigate("BrandCollection", {
      brandSlug: figure.brand_slug || "smiski",
      focusSeriesId: figure.series_id,
      initialQuery: figure.name_en,
    });
  };

  const selected =
    visible.find((figure) => figure.id === selectedId) || visible[0] || null;
  const rows = chunkItems(visible, figureColumns);

  return (
    <Screen>
      <View style={styles.top}>
        <BackButton onPress={() => navigation.goBack()} label={t("back")} />
        <Text style={styles.title} numberOfLines={1}>
          {t("wishlist")}
        </Text>
      </View>

      <View style={styles.tabs}>
        <SegmentedControl
          variant="tabs"
          value={bucket}
          onChange={setBucket}
          options={[
            { key: "missing", label: t("likesNotOwned") },
            { key: "owned", label: t("likesOwned") },
          ]}
        />
      </View>

      {loading && !likedFigures.length ? (
        <ActivityIndicator color={colors.progressActive} style={styles.loader} />
      ) : error && !likedFigures.length ? (
        <EmptyState title={t("loadError")} subtitle={error} />
      ) : !visible.length ? (
        <EmptyState title={t("wishlistEmpty")} subtitle={t("wishlistEmptyBody")} />
      ) : (
        <SplitOrList
          split={split}
          list={
            <ScrollView
              contentContainerStyle={styles.list}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.count}>
                {t("wishlistCount", { count: visible.length })}
              </Text>
              {rows.map((row) => (
                <View key={row.map((figure) => figure.id).join("-")} style={styles.gridRow}>
                  {padRow(row, figureColumns).map((figure, index) =>
                    figure ? (
                      <ChecklistFigureCard
                        key={figure.id}
                        figure={figure}
                        brandSlug={figure.brand_slug}
                        ownedQty={ownedById[figureIdKey(figure.id)] || 0}
                        tradeQty={tradeById[figureIdKey(figure.id)] || 0}
                        hideCheck
                        liked
                        selected={split && selected?.id === figure.id}
                        onToggleLike={() => void requestLike(figure)}
                        onPress={() => {
                          if (split) setSelectedId(figure.id);
                          else openFigure(figure);
                        }}
                      />
                    ) : (
                      <View key={`pad-${index}`} style={styles.gridPad} />
                    ),
                  )}
                </View>
              ))}
            </ScrollView>
          }
          detail={
            selected ? (
              <View style={styles.detail}>
                <FigureImage
                  uri={selected.image_url}
                  brandSlug={selected.brand_slug}
                  style={styles.detailImage}
                />
                <Text style={styles.detailName}>{selected.name_en}</Text>
                <Text style={styles.detailMeta}>
                  {[selected.series_name, selected.brand_name].filter(Boolean).join(" · ")}
                </Text>
                <SoftPressable
                  style={styles.detailBtn}
                  onPress={() => void requestLike(selected)}
                  accessibilityRole="button"
                  accessibilityLabel={t("like")}
                >
                  <Text style={styles.detailBtnText}>{t("like")}</Text>
                </SoftPressable>
                <SoftPressable
                  style={styles.detailBtn}
                  onPress={() => openFigure(selected)}
                  accessibilityRole="button"
                  accessibilityLabel={t("openInCollection")}
                >
                  <Text style={styles.detailBtnText}>{t("openInCollection")}</Text>
                </SoftPressable>
              </View>
            ) : (
              <EmptyState title={t("wishlistEmpty")} subtitle={t("wishlistEmptyBody")} />
            )
          }
        />
      )}
      <LikeHintModal visible={!!hintFigure} onConfirm={() => void confirmLikeHint()} />
    </Screen>
  );
}

function SplitOrList({
  split,
  list,
  detail,
}: {
  split: boolean;
  list: React.ReactNode;
  detail: React.ReactNode;
}) {
  if (!split) return <>{list}</>;
  return <SplitPane primary={list} secondary={detail} primaryFlex={0.52} secondaryFlex={0.48} />;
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
  tabs: { paddingHorizontal: space.xl, marginBottom: space.md },
  loader: { marginTop: 48 },
  list: {
    paddingHorizontal: space.xl,
    paddingBottom: space.xxl,
  },
  count: { ...type.caption, color: colors.textMuted, marginBottom: space.md },
  gridRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: space.sm,
  },
  gridPad: { flex: 1, minWidth: 0 },
  detail: {
    flex: 1,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    gap: space.sm,
  },
  detailImage: {
    width: "100%",
    aspectRatio: 1,
    maxHeight: 360,
    borderRadius: radius.lg,
    backgroundColor: colors.figureTile,
  },
  detailName: { ...type.subtitle, color: colors.text },
  detailMeta: { ...type.caption, color: colors.textMuted },
  detailBtn: {
    alignSelf: "flex-start",
    backgroundColor: colors.text,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: space.sm,
  },
  detailBtnText: { color: colors.white, fontFamily: fonts.bold },
});
