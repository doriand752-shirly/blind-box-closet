import type { Figure } from "../types/models";
import { api } from "./api";

let cached: Figure[] | null = null;
let inflight: Promise<Figure[]> | null = null;

export function figureIdKey(id: string) {
  return String(id || "").trim().toLowerCase();
}

async function fetchAllCatalogFigures(): Promise<Figure[]> {
  const { brands } = await api.brands();
  const slugs = brands.map((brand) => brand.slug).filter(Boolean);
  const lists = await Promise.all(
    slugs.map(async (slug) => {
      try {
        const checklist = await api.brandChecklist(slug, "all");
        return checklist.figures;
      } catch {
        return [] as Figure[];
      }
    }),
  );
  return lists.flat();
}

/** Full catalog. `/catalog/figures` is capped at 500 rows and drops later brands. */
export async function loadCatalogFigures(): Promise<Figure[]> {
  if (cached) return cached;
  if (inflight) return inflight;
  inflight = fetchAllCatalogFigures()
    .then((figures) => {
      cached = figures;
      return figures;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}
