import React from "react";
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FigureImage } from "./FigureImage";
import { useLocale } from "../i18n/LocaleContext";
import { colors, fonts, radius, space, type } from "../theme";
import type { Figure } from "../types/models";

type Props = {
  visible: boolean;
  figure: Figure | null;
  seriesName?: string;
  brandSlug?: string;
  ownedQty?: number;
  liked?: boolean;
  tradeQty?: number;
  onClose: () => void;
};

export function FigurePreview({
  visible,
  figure,
  seriesName,
  brandSlug,
  ownedQty = 0,
  liked,
  tradeQty = 0,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { t } = useLocale();
  if (!figure) return null;

  const imageHeight = Math.min(360, Math.max(140, height - insets.top - insets.bottom - 180));

  const facts = [
    ownedQty > 0 ? `${t("owned")} ×${ownedQty}` : null,
    liked ? t("like") : null,
    tradeQty > 0 ? `${t("trade")} ×${tradeQty}` : null,
    figure.is_secret ? "Secret" : null,
  ].filter(Boolean);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              paddingBottom: Math.max(insets.bottom, 16),
              paddingLeft: Math.max(insets.left, space.lg),
              paddingRight: Math.max(insets.right, space.lg),
            },
          ]}
        >
          <View style={styles.bar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{figure.name_en}</Text>
              <Text style={styles.series} numberOfLines={1}>
                {seriesName || figure.series_name}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t("cancel")}
              style={styles.close}
            >
              <Ionicons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>
          <View style={[styles.frame, { height: imageHeight }]}>
            <FigureImage
              uri={figure.image_url}
              brandSlug={brandSlug ?? figure.brand_slug}
              style={styles.image}
            />
          </View>
          {facts.length ? <Text style={styles.facts}>{facts.join("  ·  ")}</Text> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.sheet,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: space.md,
    gap: space.md,
  },
  bar: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { ...type.subtitle, color: colors.text },
  series: { ...type.caption, color: colors.textMuted, marginTop: 2 },
  close: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  frame: {
    borderRadius: radius.lg,
    backgroundColor: colors.figureTile,
    overflow: "hidden",
  },
  image: { width: "100%", height: "100%" },
  facts: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: space.sm,
  },
});
