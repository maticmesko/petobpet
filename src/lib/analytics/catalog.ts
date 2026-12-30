/**
 * Centralni katalog iger za analitiko (zrcali tabelo public.game_catalog).
 *
 * Kanonična pravila:
 * - Dnevnih iger je natanko pet: povezave, casovnica, vijuga, odmev, planinka.
 * - Preklop (prej "flux") je OBČASNA igra in nikoli ne šteje v dnevni napredek,
 *   5/5, niz, Družbe, dnevni čas ali dnevne lestvice.
 * - Stari identifikator "flux" se preslika v kanonični "preklop", da zgodovina
 *   ostane ena serija.
 */

export type CanonicalGameKey =
  | "povezave"
  | "casovnica"
  | "vijuga"
  | "odmev"
  | "planinka"
  | "preklop"
  | "mini"
  | "midi"
  | "skandi";

export interface CatalogEntry {
  gameKey: CanonicalGameKey;
  displayName: string;
  isActive: boolean;
  isDaily: boolean;
  countsTowardDailyGoal: boolean;
  dailyOrder: number | null;
  legacyAliases: string[];
  brandColor: string;
}

export const GAME_CATALOG: CatalogEntry[] = [
  {
    gameKey: "povezave",
    displayName: "Povezave",
    isActive: true,
    isDaily: true,
    countsTowardDailyGoal: true,
    dailyOrder: 1,
    legacyAliases: [],
    brandColor: "povezave",
  },
  {
    gameKey: "casovnica",
    displayName: "Časovnica",
    isActive: true,
    isDaily: true,
    countsTowardDailyGoal: true,
    dailyOrder: 2,
    legacyAliases: [],
    brandColor: "casovnica",
  },
  {
    gameKey: "vijuga",
    displayName: "Vijuga",
    isActive: true,
    isDaily: true,
    countsTowardDailyGoal: true,
    dailyOrder: 3,
    legacyAliases: [],
    brandColor: "vijuga",
  },
  {
    gameKey: "odmev",
    displayName: "Odmev",
    isActive: true,
    isDaily: true,
    countsTowardDailyGoal: true,
    dailyOrder: 4,
    legacyAliases: [],
    brandColor: "odmev",
  },
  {
    gameKey: "planinka",
    displayName: "Planinka",
    isActive: true,
    isDaily: true,
    countsTowardDailyGoal: true,
    dailyOrder: 5,
    legacyAliases: [],
    brandColor: "planinka",
  },
  {
    gameKey: "preklop",
    displayName: "Preklop",
    isActive: true,
    isDaily: false,
    countsTowardDailyGoal: false,
    dailyOrder: null,
    legacyAliases: ["flux"],
    brandColor: "flux",
  },
  {
    gameKey: "mini",
    displayName: "Mini križanka",
    isActive: true,
    isDaily: false,
    countsTowardDailyGoal: false,
    dailyOrder: null,
    legacyAliases: [],
    brandColor: "mini",
  },
  {
    gameKey: "midi",
    displayName: "Midi križanka",
    isActive: true,
    isDaily: false,
    countsTowardDailyGoal: false,
    dailyOrder: null,
    legacyAliases: [],
    brandColor: "midi",
  },
  {
    gameKey: "skandi",
    displayName: "Velika skandinavka",
    isActive: true,
    isDaily: false,
    countsTowardDailyGoal: false,
    dailyOrder: null,
    legacyAliases: ["velika-skandinavka"],
    brandColor: "skandi",
  },
];

/** Natanko pet dnevnih iger, v fiksnem vrstnem redu. */
export const DAILY_FIVE: CanonicalGameKey[] = GAME_CATALOG.filter(
  (g) => g.isDaily && g.countsTowardDailyGoal,
)
  .sort((a, b) => (a.dailyOrder ?? 99) - (b.dailyOrder ?? 99))
  .map((g) => g.gameKey);

/** Preslika star ali vpisan ključ v kanonični ključ igre. */
export function canonicalGameKey(key: string | null | undefined): CanonicalGameKey | null {
  if (!key) return null;
  const k = key.toLowerCase().trim();
  const hit = GAME_CATALOG.find((g) => g.gameKey === k || g.legacyAliases.includes(k));
  return hit ? hit.gameKey : null;
}

export function catalogEntry(key: string | null | undefined): CatalogEntry | null {
  const canonical = canonicalGameKey(key);
  return canonical ? (GAME_CATALOG.find((g) => g.gameKey === canonical) ?? null) : null;
}

/** Ali igra šteje v dnevni cilj (5/5, niz, Družbe, dnevni čas). */
export function countsTowardDailyGoal(key: string | null | undefined): boolean {
  return catalogEntry(key)?.countsTowardDailyGoal ?? false;
}

export function displayName(key: string | null | undefined): string {
  return catalogEntry(key)?.displayName ?? String(key ?? "—");
}
