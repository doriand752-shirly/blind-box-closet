import React from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { AppIcon } from "../icons/AppIcon";
import { colors, space, surface, type } from "../../theme";

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
};

export function SearchField({ value, onChangeText, placeholder }: Props) {
  return (
    <View style={styles.wrap}>
      <AppIcon name="search" size={19} color={colors.textMuted} strokeWidth={2} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textDim}
        style={styles.input}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        returnKeyType="search"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    ...surface.field,
    paddingHorizontal: space.md,
    paddingVertical: 11,
  },
  input: {
    flex: 1,
    ...type.body,
    color: colors.text,
    padding: 0,
  },
});
