import React from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PrimaryButton } from "./ui/PrimaryButton";
import { useLocale } from "../i18n/LocaleContext";
import { colors, fonts, radius, space, type } from "../theme";
import type { NamedBrand } from "../services/catalogNews";

type Props = {
  visible: boolean;
  brands: NamedBrand[];
  onClose: () => void;
};

export function WhatsNewModal({ visible, brands, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { t } = useLocale();
  const points = [t("whatsNewSearch"), t("whatsNewSeries"), t("whatsNewFriend")];

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={[styles.card, { marginTop: insets.top + 24, marginBottom: insets.bottom + 24 }]}>
          <Text style={styles.title}>{t("whatsNewTitle")}</Text>
          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            {points.map((point) => (
              <Text key={point} style={styles.point}>
                • {point}
              </Text>
            ))}
            {brands.length ? (
              <>
                <Text style={styles.brandsTitle}>{t("whatsNewBrands")}</Text>
                <View style={styles.chips}>
                  {brands.map((b) => (
                    <View key={b.slug} style={styles.chip}>
                      <Text style={styles.chipText}>{b.name}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </ScrollView>
          <PrimaryButton label={t("whatsNewOk")} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "center",
    paddingHorizontal: space.lg,
  },
  card: {
    backgroundColor: colors.sheet,
    borderRadius: radius.xl,
    padding: space.lg,
    maxHeight: "80%",
    gap: space.md,
  },
  title: { ...type.title, color: colors.text },
  scroll: { flexGrow: 0 },
  point: { ...type.body, color: colors.text, marginBottom: space.sm },
  brandsTitle: {
    ...type.bodyStrong,
    color: colors.text,
    marginTop: space.sm,
    marginBottom: space.sm,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    backgroundColor: colors.bgElevated,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
});
