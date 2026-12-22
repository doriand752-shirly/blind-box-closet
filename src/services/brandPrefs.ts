import AsyncStorage from "@react-native-async-storage/async-storage";

const FAVORITES_KEY = "bbc_favorite_brands";
const ONBOARDING_KEY = "bbc_onboarding_done";

export const LIVE_BRAND_SLUGS = [
  "smiski",
  "sonny-angel",
  "labubu",
  "hirono",
  "skullpanda",
  "dimoo",
  "molly",
  "crybaby",
  "chiikawa",
  "mofusand",
  "animal-bakery",
  "nyota",
  "peach-riot",
  "twinkle-twinkle",
  "pucky",
  "sanrio",
  "mini-brands",
  "kubo",
  "baby-three",
  "lulu",
  "sylvanian",
  "nanci",
  "hacipupu",
  "zsiga",
  "polar",
  "ribodiary",
  "sweet-bean",
  "duckoo",
  "chaka",
] as const;
export const COMING_SOON_SLUGS = [] as const;

export async function getFavoriteBrands(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(FAVORITES_KEY);
  if (!raw) return ["smiski"];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length) {
      return parsed.filter((s) => typeof s === "string");
    }
  } catch {
    /* ignore */
  }
  return ["smiski"];
}

export async function setFavoriteBrands(slugs: string[]): Promise<void> {
  const unique = [...new Set(slugs.filter(Boolean))];
  await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(unique.length ? unique : ["smiski"]));
}

export async function isOnboardingDone(): Promise<boolean> {
  return (await AsyncStorage.getItem(ONBOARDING_KEY)) === "1";
}

export async function setOnboardingDone(done = true): Promise<void> {
  if (done) await AsyncStorage.setItem(ONBOARDING_KEY, "1");
  else await AsyncStorage.removeItem(ONBOARDING_KEY);
}

/** Live catalog brands, known ones first, then any brand added on the server. */
export function orderCatalogBrands<T extends { slug: string; name: string; status?: string }>(
  brands: T[],
): T[] {
  const rank = new Map<string, number>(LIVE_BRAND_SLUGS.map((slug, index) => [slug, index]));
  return brands
    .filter((brand) => (brand.status || "live") === "live")
    .sort((a, b) => {
      const ai = rank.has(a.slug) ? rank.get(a.slug)! : 1000;
      const bi = rank.has(b.slug) ? rank.get(b.slug)! : 1000;
      if (ai !== bi) return ai - bi;
      return a.name.localeCompare(b.name);
    });
}

export function sortBrandsByFavorites<T extends { slug: string }>(
  brands: T[],
  favorites: string[],
): T[] {
  const favIndex = new Map(favorites.map((s, i) => [s, i]));
  return [...brands].sort((a, b) => {
    const ai = favIndex.has(a.slug) ? favIndex.get(a.slug)! : 999;
    const bi = favIndex.has(b.slug) ? favIndex.get(b.slug)! : 999;
    if (ai !== bi) return ai - bi;
    return a.slug.localeCompare(b.slug);
  });
}
