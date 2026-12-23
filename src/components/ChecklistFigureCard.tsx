import React from "react";
import { StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { AppIcon } from "./icons/AppIcon";
import { SoftPressable } from "./ui/SoftPressable";
import { FigureImage } from "./FigureImage";
import { brand, colors, fonts, radius, space, type } from "../theme";
import type { Figure } from "../types/models";

type Props = {
  figure: Figure;
  brandSlug?: string;
  ownedQty?: number;
  wishlist?: boolean;
  tradeQty?: number;
  selected?: boolean;
  onPress?: () => void;
  onToggleOwned?: () => void;
  hideCheck?: boolean;
  liked?: boolean;
  onToggleLike?: () => void;
  /** Take the whole width of the parent cell instead of a third of the row. */
  fill?: boolean;
};

export function ChecklistFigureCard({
  figure,
  brandSlug,
  ownedQty = 0,
  wishlist = false,
  tradeQty = 0,
  selected,
  onPress,
  onToggleOwned,
  hideCheck,
  liked = false,
  onToggleLike,
  fill,
}: Props) {
  const owned = ownedQty > 0;

  return (
    <SoftPressable onPress={onPress} style={fill ? styles.wrapFill : styles.wrap} scaleTo={0.96}>
      <View style={[styles.tile, selected && styles.tileSelected, owned && styles.tileOwned]}>
        {ownedQty > 1 ? (
          <View style={styles.qtyPill}>
            <Text style={styles.qtyText}>×{ownedQty}</Text>
          </View>
        ) : null}

        <View style={styles.markers}>
          {wishlist ? <View style={[styles.dot, styles.dotWish]} /> : null}
          {tradeQty > 0 ? <View style={[styles.dot, styles.dotTrade]} /> : null}
          {figure.is_secret ? (
            <View style={styles.secretPill}>
              <Text style={styles.secretText}>S</Text>
            </View>
          ) : null}
        </View>

        {hideCheck ? null : (
          <SoftPressable
            style={[styles.check, owned && styles.checkOn]}
            scaleTo={0.9}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
              onToggleOwned?.();
            }}
            hitSlop={10}
          >
            {owned ? (
              <AppIcon name="check" size={13} color={colors.white} strokeWidth={2.8} />
            ) : null}
          </SoftPressable>
        )}

        {onToggleLike ? (
          <SoftPressable
            style={styles.heart}
            scaleTo={0.9}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
              onToggleLike();
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={figure.name_en}
            accessibilityState={{ selected: liked }}
          >
            <AppIcon
              name="heart"
              size={14}
              color={liked ? brand.blushDeep : colors.textDim}
              filled={liked}
              strokeWidth={1.8}
            />
          </SoftPressable>
        ) : null}

        <FigureImage
          uri={figure.image_url}
          brandSlug={brandSlug ?? figure.brand_slug}
          style={styles.image}
        />
      </View>
      <Text style={styles.name} numberOfLines={2}>
        {figure.name_en}
      </Text>
    </SoftPressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, minWidth: 0, marginBottom: space.lg },
  wrapFill: { width: "100%", marginBottom: space.sm },
  tile: {
    aspectRatio: 1,
    borderRadius: radius.lg,
    backgroundColor: colors.bgCard,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  tileOwned: {
    borderColor: colors.owned,
    backgroundColor: colors.mintWash,
  },
  tileSelected: { borderColor: colors.text, borderWidth: 1.5 },
  image: { width: "100%", height: "100%" },
  check: {
    position: "absolute",
    top: 8,
    right: 8,
    zIndex: 2,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { backgroundColor: colors.owned, borderColor: colors.owned },
  qtyPill: {
    position: "absolute",
    top: 8,
    left: 8,
    zIndex: 2,
    backgroundColor: colors.white,
    borderRadius: radius.full,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  qtyText: { color: colors.text, fontSize: 11, fontFamily: fonts.extrabold },
  markers: {
    position: "absolute",
    left: 8,
    bottom: 8,
    zIndex: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotWish: { backgroundColor: colors.wishlist },
  dotTrade: { backgroundColor: colors.trade },
  secretPill: {
    backgroundColor: colors.secret,
    borderRadius: radius.full,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  secretText: { color: colors.white, fontSize: 9, fontFamily: fonts.extrabold },
  heart: {
    position: "absolute",
    right: 6,
    bottom: 6,
    zIndex: 2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    ...type.micro,
    color: colors.text,
    textAlign: "center",
    marginTop: 6,
    minHeight: 28,
  },
});
