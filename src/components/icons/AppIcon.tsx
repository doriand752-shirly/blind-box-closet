import React from "react";
import Svg, { Circle, Path } from "react-native-svg";
import { colors } from "../../theme";

export type AppIconName =
  | "home"
  | "news"
  | "friends"
  | "settings"
  | "plus"
  | "search"
  | "close"
  | "check"
  | "back"
  | "forward"
  | "down"
  | "up"
  | "heart";

type Props = {
  name: AppIconName;
  size?: number;
  color: string;
  /** Solid version, used for the active tab. */
  filled?: boolean;
  strokeWidth?: number;
};

const HEX_BOX = "M7.8 9.2 H16.2 L20.6 15.8 L16.2 22.4 H7.8 L3.4 15.8 Z";
const HEAD = "M8.6 9.2 A3.5 3.5 0 1 1 15.4 9.2";
const HEX_NUT = "M7.6 3.4 H16.4 L20.8 12 L16.4 20.6 H7.6 L3.2 12 Z";
const BUBBLE =
  "M7 4.5 H17 A3.5 3.5 0 0 1 20.5 8 V13.5 A3.5 3.5 0 0 1 17 17 H13 L8.5 21 V17 H7 A3.5 3.5 0 0 1 3.5 13.5 V8 A3.5 3.5 0 0 1 7 4.5 Z";

/**
 * Icons drawn on the logo's grammar: a hexagonal box, a head peeking out of it.
 * Utility icons (plus, search, close) share the same round-capped stroke.
 */
export function AppIcon({ name, size = 24, color, filled = false, strokeWidth = 1.8 }: Props) {
  const common = {
    stroke: color,
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  const solid = filled ? color : "none";
  const cut = colors.bg;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {name === "home" ? (
        <>
          <Path d={HEX_BOX} fill={solid} {...common} />
          <Path d={HEAD} fill={solid} {...common} />
          <Circle cx={10.7} cy={6.7} r={0.65} fill={filled ? cut : color} />
          <Circle cx={13.3} cy={6.7} r={0.65} fill={filled ? cut : color} />
        </>
      ) : null}
      {name === "news" ? (
        <>
          <Path d={BUBBLE} fill={solid} {...common} />
          <Path
            d="M8 9.2 H16 M8 12.6 H13"
            {...common}
            stroke={filled ? cut : color}
            strokeWidth={1.6}
          />
        </>
      ) : null}
      {name === "friends" ? (
        <>
          <Circle cx={9} cy={8.2} r={3} fill={solid} {...common} />
          <Path
            d="M3.5 19.6 C3.5 16.1 6 14.3 9 14.3 C12 14.3 14.5 16.1 14.5 19.6 Z"
            fill={solid}
            {...common}
          />
          <Path d="M15.2 5.6 A2.7 2.7 0 0 1 15.2 11" {...common} />
          <Path d="M16.6 14.6 C19 14.9 20.6 16.5 20.6 19.6" {...common} />
        </>
      ) : null}
      {name === "settings" ? (
        <>
          <Path d={HEX_NUT} fill={solid} {...common} />
          <Circle cx={12} cy={12} r={3} {...common} stroke={filled ? cut : color} />
        </>
      ) : null}
      {name === "plus" ? <Path d="M12 5 V19 M5 12 H19" {...common} /> : null}
      {name === "search" ? (
        <>
          <Circle cx={10.5} cy={10.5} r={5.8} {...common} />
          <Path d="M15 15 L20 20" {...common} />
        </>
      ) : null}
      {name === "close" ? <Path d="M6 6 L18 18 M18 6 L6 18" {...common} /> : null}
      {name === "check" ? <Path d="M5.5 12.5 L10 17 L18.5 7.5" {...common} /> : null}
      {name === "back" ? <Path d="M14.5 5 L7.5 12 L14.5 19" {...common} /> : null}
      {name === "forward" ? <Path d="M9.5 5 L16.5 12 L9.5 19" {...common} /> : null}
      {name === "down" ? <Path d="M5 9.5 L12 16.5 L19 9.5" {...common} /> : null}
      {name === "up" ? <Path d="M5 14.5 L12 7.5 L19 14.5" {...common} /> : null}
      {name === "heart" ? (
        <Path
          d="M12 20.2 C12 20.2 4.2 15.1 4.2 9.6 C4.2 7.1 6.1 5.3 8.5 5.3 C10.1 5.3 11.4 6.1 12 7.3 C12.6 6.1 13.9 5.3 15.5 5.3 C17.9 5.3 19.8 7.1 19.8 9.6 C19.8 15.1 12 20.2 12 20.2 Z"
          fill={solid}
          {...common}
        />
      ) : null}
    </Svg>
  );
}
