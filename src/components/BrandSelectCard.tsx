import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { AppIcon } from "./icons/AppIcon";
import { SoftPressable } from "./ui/SoftPressable";
import { FigureImage } from "./FigureImage";
import { brandThemes, colors, fonts, getBrandTheme, radius, space, surface, type } from "../theme";

type Props = {
  slug: string;
  name?: string;
  selected: boolean;
  disabled?: boolean;
  coverUrl?: string | null;
  comingSoonLabel?: string;
  onPress: () => void;
};

export function BrandSelectCard({
  slug,
  name,
  selected,
  disabled,
  coverUrl,
  comingSoonLabel = "Coming soon",
  onPress,
}: Props) {
  const theme = getBrandTheme(slug);
  const label = brandThemes[slug] ? theme.label : name || theme.label;
  // Series banners are wide transparent artwork; figure photos fill the tile.
  const banner = !!coverUrl && /\/media\/series\//.test(coverUrl);

  return (
    <SoftPressable
      style={[surface.card, styles.wrap, selected && styles.selected, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      scaleTo={0.97}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected, disabled: !!disabled }}
      accessibilityLabel={label}
    >
      <View style={[styles.photo, { backgroundColor: theme.card }]}>
        <FigureImage
          uri={coverUrl}
          brandSlug={slug}
          style={banner ? styles.photoBanner : styles.photoFill}
          contentFit={banner ? "contain" : "cover"}
        />
        <View style={[styles.check, selected && styles.checkOn]}>
          {selected ? (
            <AppIcon name="check" size={13} color={colors.white} strokeWidth={2.8} />
          ) : null}
        </View>
        {disabled ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{comingSoonLabel}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {label}
      </Text>
    </SoftPressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    padding: 8,
    marginBottom: space.md,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  selected: {
    borderColor: colors.owned,
    backgroundColor: colors.mintWash,
  },
  disabled: { opacity: 0.55 },
  photo: {
    aspectRatio: 1,
    borderRadius: radius.lg,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  photoFill: { width: "100%", height: "100%" },
  photoBanner: { width: "88%", height: "88%" },
  check: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { backgroundColor: colors.owned, borderColor: colors.owned },
  name: {
    ...type.display,
    fontSize: 17,
    lineHeight: 22,
    color: colors.text,
    marginTop: 8,
    marginBottom: 2,
    paddingHorizontal: 4,
  },
  badge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontFamily: fonts.semibold,
    fontSize: 10,
    color: colors.textMuted,
  },
});
