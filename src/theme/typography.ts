import { TextStyle } from "react-native";

export const fonts = {
  regular: "NotoSans_400Regular",
  medium: "NotoSans_500Medium",
  semibold: "NotoSans_600SemiBold",
  bold: "NotoSans_700Bold",
  extrabold: "NotoSans_800ExtraBold",
  // Soft serif for titles, brand names and big numbers.
  display: "NotoSerif_600SemiBold",
  displayBold: "NotoSerif_700Bold",
} as const;

export const type = {
  hero: {
    fontFamily: fonts.displayBold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.4,
  } satisfies TextStyle,
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.3,
  } satisfies TextStyle,
  subtitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    lineHeight: 24,
  } satisfies TextStyle,
  display: {
    fontFamily: fonts.display,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.2,
  } satisfies TextStyle,
  body: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 22,
  } satisfies TextStyle,
  bodyStrong: {
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 22,
  } satisfies TextStyle,
  caption: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  } satisfies TextStyle,
  micro: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
  } satisfies TextStyle,
};
