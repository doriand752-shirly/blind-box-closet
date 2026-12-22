import React from "react";
import { Modal, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PrimaryButton } from "./ui/PrimaryButton";
import { useLocale } from "../i18n/LocaleContext";
import { colors, radius, space, type } from "../theme";

type Props = {
  visible: boolean;
  onConfirm: () => void;
};

export function LikeHintModal({ visible, onConfirm }: Props) {
  const insets = useSafeAreaInsets();
  const { t } = useLocale();

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onConfirm}>
      <View style={styles.root}>
        <View style={[styles.card, { marginTop: insets.top + 24, marginBottom: insets.bottom + 24 }]}>
          <Text style={styles.title}>{t("likeHintTitle")}</Text>
          <Text style={styles.body}>{t("likeHintBody")}</Text>
          <PrimaryButton label={t("whatsNewOk")} onPress={onConfirm} />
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
    gap: space.md,
  },
  title: { ...type.title, color: colors.text },
  body: { ...type.body, color: colors.text },
});
