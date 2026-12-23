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
import { useCollectionApi } from "../hooks/useCollectionApi";
import { useFigureLikes } from "../hooks/useFigureLikes";
import { useLocale } from "../i18n/LocaleContext";
import { api } from "../services/api";
import { hasSeenLikeHint, markLikeHintSeen } from "../services/likeHint";
import { colors, space, type } from "../theme";
import type { CollectionItem, Figure } from "../types/models";

type LikeBucket = "missing" | "owned";

function chunkFigures(figures: Figure[], size = 3): Figure[][] {
  const rows: Figure[][] = [];
  for (let i = 0; i < figures.length; i += size) {
    rows.push(figures.slice(i, i + size));
  }
  return rows;
}

export function WishlistScreen() {
  const navigation = useNavigation<any>();
  const { t } = useLocale();
  const { loadCollection } = useCollectionApi();
  const { likedIds, isLiked, load: loadLikes, setLiked } = useFigureLikes();
  const [figuresById, setFiguresById] = useState<Record<string, Figure>>({});
  const [ownedById, setOwnedById] = useState<Record<string, number>>({});
  const [tradeById, setTradeById] = useState<Record<string, number>>({});
  const [bucket, setBucket] = useState<LikeBucket>("missing");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hintFigure, setHintFigure] = useState<Figure | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await loadLikes();
      const [collection, catalog] = await Promise.all([
        loadCollection(),
        api.figures(),
      ]);
      const byId: Record<string, Figure> = {};
      for (const figure of catalog.figures) {
        byId[figure.id] = figure;
      }
      const owned: Record<string, number> = {};
      const trade: Record<string, number> = {};
      for (const item of collection.items as CollectionItem[]) {
        owned[item.figure_id] = item.owned_qty || 0;
        trade[item.figure_id] = item.trade_qty || 0;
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
  }, [loadCollection, loadLikes, t]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const likedFigures = useMemo(() => {
    return Object.keys(likedIds)
      .map((id) => figuresById[id])
      .filter((figure): figure is Figure => Boolean(figure))
      .sort((a, b) => {
        const brand = (a.brand_name || "").localeCompare(b.brand_name || "");
        if (brand) return brand;
        return (a.name_en || "").localeCompare(b.name_en || "");
      });
  }, [figuresById, likedIds]);

  const visible = useMemo(() => {
    return likedFigures.filter((figure) => {
      const owned = (ownedById[figure.id] || 0) > 0;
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

  const rows = chunkFigures(visible);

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
        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.count}>
            {t("wishlistCount", { count: visible.length })}
          </Text>
          {rows.map((row) => (
            <View key={row.map((figure) => figure.id).join("-")} style={styles.gridRow}>
              {row.map((figure) => (
                <ChecklistFigureCard
                  key={figure.id}
                  figure={figure}
                  brandSlug={figure.brand_slug}
                  ownedQty={ownedById[figure.id] || 0}
                  tradeQty={tradeById[figure.id] || 0}
                  hideCheck
                  liked
                  onToggleLike={() => void requestLike(figure)}
                  onPress={() => openFigure(figure)}
                />
              ))}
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
      <LikeHintModal visible={!!hintFigure} onConfirm={() => void confirmLikeHint()} />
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
  tabs: { paddingHorizontal: space.xl, marginBottom: space.md },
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
