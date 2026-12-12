/**
 * Brand palette, anchored by the sage hexagon logo mark, with blush / butter /
 * sky / lavender accents against a cream wall. Each colour has a `deep`
 * variant dark enough for text and icons, and a `wash` for large backgrounds.
 */
export const brand = {
  wall: "#F4E8D8",
  oak: "#E7C8A5",
  oakDeep: "#B98A55",
  ink: "#3A2A1F",

  sage: "#B5BE9F",
  sageDeep: "#5F6B45",
  sageWash: "#EEF1E4",

  blush: "#F4D4CA",
  blushDeep: "#A3604F",
  blushWash: "#FBEEEA",

  butter: "#F3DCA9",
  butterDeep: "#8C6A1E",
  butterWash: "#FBF3DF",

  sky: "#B5CCDE",
  skyDeep: "#4A6C86",
  skyWash: "#E8F0F6",

  lavender: "#D7C5D8",
  lavenderDeep: "#735B79",
  lavenderWash: "#F3ECF4",
} as const;

export const colors = {
  bg: "#F4F0E8",
  bgElevated: "#FBFAF7",
  bgCard: "#FFFFFF",
  text: brand.ink,
  textMuted: "#6F6256",
  textDim: "#9A8C7E",
  border: "rgba(58, 42, 31, 0.12)",
  borderStrong: "rgba(58, 42, 31, 0.22)",

  // Sage is the product's main accent (the "mint" names predate the logo).
  mint: "#8FA070",
  mintSoft: "#DDE3CD",
  mintDeep: brand.sageDeep,
  mintWash: brand.sageWash,
  smiskiCard: "#DDE3CD",
  smiskiBar: "#8FA070",
  smiskiBarTrack: "#E9EDDD",
  figureTile: "#F3EEE6",

  accent: brand.ink,
  accentSoft: "#E8DFD4",
  continueDisabled: "#D9D0C6",
  progressTrack: "#E8DFD4",
  progressActive: "#7D8F5E",

  glow: "#8FA070",
  glowDim: "rgba(143, 160, 112, 0.22)",
  owned: brand.sageDeep,
  missing: "#E8E2D8",
  wishlist: "#6C93B3",
  wishlistSoft: brand.skyWash,
  trade: "#C08A52",
  tradeSoft: "#F8EBDD",
  danger: "#D96060",
  warning: "#E0B14A",
  secret: "#C49A2E",
  checkbox: "#3A2A1F",
  sheet: "#FBF8F2",
  tabActive: "#FFFFFF",
  tabInactive: "transparent",
  overlay: "rgba(40, 28, 20, 0.36)",
  white: "#FFFFFF",
};

export type BrandTheme = {
  slug: string;
  label: string;
  card: string;
  cardEnd: string;
  accent: string;
  bar: string;
  status: "live" | "coming_soon";
};

// One box colour per collection, like the boxes on the logo's shelves.
export const brandThemes: Record<string, BrandTheme> = {
  smiski: {
    slug: "smiski",
    label: "Smiskis",
    card: "#D5DDC2",
    cardEnd: "#E9EDDD",
    accent: brand.sageDeep,
    bar: "#7D8F5E",
    status: "live",
  },
  hirono: {
    slug: "hirono",
    label: "Hironos",
    card: brand.butter,
    cardEnd: "#FAEFD0",
    accent: brand.butterDeep,
    bar: "#CFA748",
    status: "live",
  },
  skullpanda: {
    slug: "skullpanda",
    label: "Skull Pandas",
    card: brand.oak,
    cardEnd: "#F3E2CC",
    accent: "#8A6135",
    bar: brand.oakDeep,
    status: "live",
  },
  dimoo: {
    slug: "dimoo",
    label: "Dimoo",
    card: "#D2E4EE",
    cardEnd: "#EAF3F7",
    accent: "#5E8FA8",
    bar: "#6A97AD",
    status: "live",
  },
  mofusand: {
    slug: "mofusand",
    label: "Mofusand",
    card: "#F0E0C0",
    cardEnd: "#F8F0DE",
    accent: "#C49A4A",
    bar: "#C9A35A",
    status: "live",
  },
  "animal-bakery": {
    slug: "animal-bakery",
    label: "Animal Bakery",
    card: "#EBD2C4",
    cardEnd: "#F6EBE4",
    accent: "#B07A5C",
    bar: "#B88468",
    status: "live",
  },
  "sonny-angel": {
    slug: "sonny-angel",
    label: "Sonny Angels",
    card: "#F6D7C8",
    cardEnd: "#FBE8DE",
    accent: "#C47A62",
    bar: "#D08A72",
    status: "live",
  },
  labubu: {
    slug: "labubu",
    label: "Labubu",
    card: "#D7E4C4",
    cardEnd: "#E8F0DC",
    accent: "#5E7A45",
    bar: "#7A9A62",
    status: "live",
  },
  molly: {
    slug: "molly",
    label: "Molly",
    card: "#F8D5E0",
    cardEnd: "#FBE8EE",
    accent: "#B15C78",
    bar: "#D07A96",
    status: "live",
  },
  crybaby: {
    slug: "crybaby",
    label: "Crybaby",
    card: "#E4D4F0",
    cardEnd: "#F3EAF8",
    accent: "#7A5C92",
    bar: "#9A78B0",
    status: "live",
  },
  chiikawa: {
    slug: "chiikawa",
    label: "Chiikawa",
    card: "#D5E8F6",
    cardEnd: "#EAF4FA",
    accent: "#4E7A96",
    bar: "#6A96B0",
    status: "live",
  },
  nyota: {
    slug: "nyota",
    label: "Nyota",
    card: "#F8E6DA",
    cardEnd: "#FBF3EC",
    accent: "#B07A5C",
    bar: "#C99274",
    status: "live",
  },
  "peach-riot": {
    slug: "peach-riot",
    label: "Peach Riot",
    card: "#F7D9D2",
    cardEnd: "#FBECEA",
    accent: "#C45C62",
    bar: "#D47A7E",
    status: "live",
  },
  "twinkle-twinkle": {
    slug: "twinkle-twinkle",
    label: "Twinkle Twinkle",
    card: "#F9E9C9",
    cardEnd: "#FBF4E4",
    accent: "#A8842E",
    bar: "#C9A24A",
    status: "live",
  },
  pucky: {
    slug: "pucky",
    label: "Pucky",
    card: "#EDE3F4",
    cardEnd: "#F6F1FA",
    accent: "#7A5C92",
    bar: "#9A78B0",
    status: "live",
  },
  sanrio: {
    slug: "sanrio",
    label: "Sanrio",
    card: "#F8D5E4",
    cardEnd: "#FBEAF1",
    accent: "#C45C86",
    bar: "#D98AAB",
    status: "live",
  },
  "mini-brands": {
    slug: "mini-brands",
    label: "Mini Brands",
    card: "#E4DDF5",
    cardEnd: "#F3EFFA",
    accent: "#6C5A96",
    bar: "#8A78B4",
    status: "live",
  },
  kubo: {
    slug: "kubo",
    label: "Kubo",
    card: "#E8E2D6",
    cardEnd: "#F4F0E8",
    accent: "#7A6A58",
    bar: "#9A8A74",
    status: "live",
  },
  "baby-three": {
    slug: "baby-three",
    label: "Baby Three",
    card: "#F6C2D8",
    cardEnd: "#FBE4EE",
    accent: "#C23B74",
    bar: "#D45C90",
    status: "live",
  },
  lulu: {
    slug: "lulu",
    label: "LuLu the Piggy",
    card: "#F8E0E6",
    cardEnd: "#FBF0F3",
    accent: "#C46A84",
    bar: "#D890A4",
    status: "live",
  },
  sylvanian: {
    slug: "sylvanian",
    label: "Sylvanian",
    card: "#E4E0F4",
    cardEnd: "#F2F0FA",
    accent: "#6A62A0",
    bar: "#8880B8",
    status: "live",
  },
  nanci: {
    slug: "nanci",
    label: "Nanci",
    card: "#FFF0CB",
    cardEnd: "#FBF6E4",
    accent: "#A8842E",
    bar: "#C9A24A",
    status: "live",
  },
};

export function getBrandTheme(slug: string): BrandTheme {
  return (
    brandThemes[slug] || {
      slug,
      label: slug,
      card: "#EDE6DC",
      cardEnd: "#F7F3EC",
      accent: colors.text,
      bar: colors.progressActive,
      status: "coming_soon",
    }
  );
}
