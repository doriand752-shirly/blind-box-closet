import React, { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import {
  NativeAdView,
  NativeAsset,
  NativeAssetType,
  NativeMediaView,
  TestIds,
  useNativeAd,
} from "react-native-google-mobile-ads";
import { useLocale } from "../i18n/LocaleContext";
import { brand, colors, fonts, radius, space, surface, type } from "../theme";

export function FeedBanner({ unitId, flush = false }: { unitId: string; flush?: boolean }) {
  const { t } = useLocale();
  const [adWidth, setAdWidth] = useState(0);
  const { status, nativeAd } = useNativeAd({
    adUnitId: __DEV__ ? TestIds.NATIVE : unitId,
  });

  if (status !== "loaded" || !nativeAd) return null;

  const icon = nativeAd.icon?.url;
  const media = nativeAd.mediaContent;
  const ratio = media?.aspectRatio && media.aspectRatio > 0 ? media.aspectRatio : 1.78;
  const mediaWidth = Math.max(120, adWidth > 0 ? adWidth - 20 : 0);
  const mediaHeight = Math.max(120, Math.round((mediaWidth || 280) / ratio));

  return (
    <NativeAdView
      nativeAd={nativeAd}
      style={[styles.ad, flush && styles.flush]}
      onLayout={(event) => setAdWidth(event.nativeEvent.layout.width)}
    >
      <Text style={styles.adLabel}>{t("newsAdLabel")}</Text>
      <View style={styles.top}>
        {icon ? (
          <NativeAsset assetType={NativeAssetType.ICON}>
            <Image source={{ uri: icon }} style={styles.icon} />
          </NativeAsset>
        ) : null}
        <View style={styles.copy}>
          <NativeAsset assetType={NativeAssetType.HEADLINE}>
            <Text style={styles.headline}>{nativeAd.headline}</Text>
          </NativeAsset>
          {nativeAd.body ? (
            <NativeAsset assetType={NativeAssetType.BODY}>
              <Text style={styles.body} numberOfLines={3}>
                {nativeAd.body}
              </Text>
            </NativeAsset>
          ) : null}
        </View>
      </View>
      {media ? (
        <NativeMediaView
          style={[styles.media, { height: mediaHeight, minHeight: 120, minWidth: 120 }]}
          resizeMode="cover"
        />
      ) : null}
      {nativeAd.callToAction ? (
        <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
          <Text style={styles.cta}>{nativeAd.callToAction}</Text>
        </NativeAsset>
      ) : null}
    </NativeAdView>
  );
}

const styles = StyleSheet.create({
  ad: {
    marginHorizontal: space.lg,
    marginBottom: space.sm,
    ...surface.card,
    padding: 10,
  },
  flush: { marginHorizontal: 0 },
  adLabel: {
    ...type.caption,
    color: brand.butterDeep,
    marginBottom: 8,
  },
  top: { flexDirection: "row", gap: 12, alignItems: "center" },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: colors.figureTile,
  },
  copy: { flex: 1, minWidth: 0 },
  headline: { ...type.bodyStrong, color: colors.text },
  body: { ...type.caption, color: colors.textMuted, marginTop: 4 },
  media: {
    marginTop: 12,
    borderRadius: radius.md,
    backgroundColor: colors.figureTile,
    width: "100%",
    minWidth: 120,
    minHeight: 120,
  },
  cta: {
    alignSelf: "flex-start",
    marginTop: 12,
    backgroundColor: colors.accent,
    color: colors.white,
    fontFamily: fonts.bold,
    borderRadius: radius.md,
    overflow: "hidden",
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});
