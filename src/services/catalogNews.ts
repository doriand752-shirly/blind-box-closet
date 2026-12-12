import AsyncStorage from "@react-native-async-storage/async-storage";

const VERSION_KEY = "bbc_seen_app_version";
const BRANDS_KEY = "bbc_known_brand_slugs";
const SERIES_KEY = "bbc_seen_series_ids";
const SERIES_BRANDS_KEY = "bbc_seen_series_brands";

/** Brands that shipped before the big catalog expansion. */
const BASELINE_BRANDS = [
  "smiski",
  "hirono",
  "skullpanda",
  "dimoo",
  "mofusand",
  "animal-bakery",
];

export type NamedBrand = { slug: string; name: string };

async function readSlugs(key: string): Promise<string[] | null> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter((s) => typeof s === "string");
  } catch {
    /* ignore */
  }
  return null;
}

export async function loadWhatsNew(input: {
  version: string;
  brands: NamedBrand[];
  onboardingDone: boolean;
}): Promise<{ show: boolean; brands: NamedBrand[] }> {
  const seenVersion = await AsyncStorage.getItem(VERSION_KEY);
  const known = await readSlugs(BRANDS_KEY);
  const liveSlugs = input.brands.map((b) => b.slug);

  if (!seenVersion) {
    if (!input.onboardingDone) {
      await ackWhatsNew(input.version, liveSlugs);
      return { show: false, brands: [] };
    }
    const fresh = input.brands.filter((b) => !BASELINE_BRANDS.includes(b.slug));
    return { show: true, brands: fresh };
  }

  if (seenVersion === input.version) return { show: false, brands: [] };

  const baseline = known || BASELINE_BRANDS;
  const fresh = input.brands.filter((b) => !baseline.includes(b.slug));
  return { show: true, brands: fresh };
}

export async function ackWhatsNew(version: string, slugs: string[]): Promise<void> {
  await AsyncStorage.setItem(VERSION_KEY, version);
  await AsyncStorage.setItem(BRANDS_KEY, JSON.stringify([...new Set(slugs)]));
}

export type SeenSeries = {
  id: string;
  name: string;
  brandSlug: string;
  brandName: string;
};

/**
 * Series that appeared in the catalog since the last look, for collections the
 * user already followed. A collection the user has just added is taken as the
 * new baseline: its whole back catalog is not news.
 */
export async function findNewSeries(
  current: SeenSeries[],
  brandSlugs: string[],
): Promise<SeenSeries[]> {
  const known = await readSlugs(SERIES_KEY);
  const knownBrands = await readSlugs(SERIES_BRANDS_KEY);
  if (!known || !knownBrands) {
    await AsyncStorage.setItem(SERIES_KEY, JSON.stringify(current.map((s) => s.id)));
    await AsyncStorage.setItem(SERIES_BRANDS_KEY, JSON.stringify(brandSlugs));
    return [];
  }

  const seen = new Set(known);
  const followed = new Set(knownBrands);
  const fresh = current.filter((s) => followed.has(s.brandSlug) && !seen.has(s.id));
  const added = brandSlugs.filter((slug) => !followed.has(slug));
  if (added.length) {
    const absorbed = current.filter((s) => !followed.has(s.brandSlug)).map((s) => s.id);
    await AsyncStorage.setItem(SERIES_KEY, JSON.stringify([...known, ...absorbed]));
    await AsyncStorage.setItem(SERIES_BRANDS_KEY, JSON.stringify([...knownBrands, ...added]));
  }
  return fresh;
}

export async function ackSeries(ids: string[]): Promise<void> {
  const known = (await readSlugs(SERIES_KEY)) || [];
  await AsyncStorage.setItem(SERIES_KEY, JSON.stringify([...new Set([...known, ...ids])]));
}
