/** Compact phone / outer foldable width. */
export const COMPACT_MAX = 599;
/** Two-pane layouts need this much window width. */
export const SPLIT_MIN = 840;
export const COLUMN_MAX = 560;

export type AppLayout = {
  width: number;
  height: number;
  compact: boolean;
  regular: boolean;
  split: boolean;
  figureColumns: 3 | 4;
  brandColumns: 1 | 2;
  onboardingColumns: 2 | 4;
};

export function layoutFromSize(width: number, height: number): AppLayout {
  const compact = width < COMPACT_MAX + 1;
  const split = width >= SPLIT_MIN;
  return {
    width,
    height,
    compact,
    regular: !compact,
    split,
    figureColumns: compact ? 3 : 4,
    brandColumns: compact ? 1 : 2,
    onboardingColumns: compact ? 2 : 4,
  };
}
