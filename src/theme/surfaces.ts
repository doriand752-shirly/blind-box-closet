import type { ViewStyle } from "react-native";
import { colors } from "./colors";
import { radius } from "./spacing";

/**
 * One surface language for the whole app: soft raised cards without outlines,
 * recessed fields on the wall colour. Screens spread these instead of drawing
 * their own white box with a 1px border.
 */
export const surface = {
  card: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.xl,
    shadowColor: "#3A2A1F",
    shadowOpacity: 0.07,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  } satisfies ViewStyle,
  field: {
    backgroundColor: "#ECE5D9",
    borderRadius: radius.lg,
  } satisfies ViewStyle,
  cardInset: {
    backgroundColor: colors.bgElevated,
    borderRadius: radius.xl,
  } satisfies ViewStyle,
};
