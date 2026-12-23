import { useWindowDimensions } from "react-native";
import { layoutFromSize, type AppLayout } from "../utils/layout";

export {
  COLUMN_MAX,
  COMPACT_MAX,
  SPLIT_MIN,
  layoutFromSize,
  type AppLayout,
} from "../utils/layout";

/** Layout from the current window size. Never keys off a device name. */
export function useLayout(): AppLayout {
  const { width, height } = useWindowDimensions();
  return layoutFromSize(width, height);
}
