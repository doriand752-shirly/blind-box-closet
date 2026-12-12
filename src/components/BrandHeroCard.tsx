import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { SoftPressable } from "./ui/SoftPressable";
import { ProgressBar } from "./ui/ProgressBar";
import { FigureImage } from "./FigureImage";
import { colors, fonts, getBrandTheme, radius, space, surface, type } from "../theme";

type Props = {
  slug: string;
  name: string;
  owned: number;
  total: number;
  coverUrl?: string | null;
  comingSoon?: boolean;
  comingSoonLabel?: string;
  onPress?: () => void;
};

export function BrandHeroCard({
  slug,
  name,
  owned,
  total,
  coverUrl,
  comingSoon,
  comingSoonLabel = "Coming soon",
  onPress,
}: Props) {
  const theme = getBrandTheme(slug);
  const pct = total ? Math.round((owned / total) * 100) : 0;
  const label = theme.label || name;
  // Series banners are wide transparent artwork; figure photos fill the tile.
  const banner = !!coverUrl && /\/media\/series\//.test(coverUrl);

  return (
    <SoftPressable
      style={[surface.card, styles.wrap, comingSoon && styles.wrapSoon]}
      onPress={comingSoon ? undefined : onPress}
      disabled={comingSoon}
      scaleTo={0.985}
    >
      <View style={[styles.photo, { backgroundColor: theme.card }]}>
        <FigureImage
          uri={coverUrl}
          brandSlug={slug}
          style={banner ? styles.photoBanner : styles.photoFill}
          contentFit={banner ? "contain" : "cover"}
        />
      </View>
      <View style={styles.copy}>
        <Text style={styles.brand} numberOfLines={1}>
          {label}
        </Text>
        {comingSoon ? (
          <Text style={styles.soon}>{comingSoonLabel}</Text>
        ) : (
          <>
            <View style={styles.countRow}>
              <Text style={styles.count}>
                <Text style={styles.owned}>{owned}</Text>
                {` / ${total}`}
              </Text>
              <Text style={styles.pct}>{pct} %</Text>
            </View>
            <ProgressBar
              progress={pct}
              height={8}
              peek
              fillColor={theme.bar}
              trackColor={theme.cardEnd}
            />
          </>
        )}
      </View>
    </SoftPressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 10,
    paddingRight: 16,
    marginTop: space.md,
  },
  wrapSoon: { opacity: 0.6 },
  photo: {
    width: 84,
    height: 84,
    borderRadius: radius.lg,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  photoFill: { width: "100%", height: "100%" },
  photoBanner: { width: "88%", height: "88%" },
  copy: { flex: 1, minWidth: 0 },
  brand: { ...type.display, fontSize: 21, lineHeight: 26, color: colors.text },
  soon: { ...type.caption, color: colors.textMuted, marginTop: 4 },
  countRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginTop: 2,
    marginBottom: 3,
  },
  count: { ...type.caption, color: colors.textMuted },
  owned: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  pct: { ...type.caption, fontFamily: fonts.semibold, color: colors.textMuted },
});
