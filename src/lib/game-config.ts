// Static per-game metadata used across the app.

export type GameKey = "povezave" | "casovnica" | "vijuga" | "flux" | "planinka" | "odmev";

export interface GameMeta {
  key: GameKey;
  name: string;
  tagline: string;
  /** Kratek opis "kako igrati" — pokažemo na naslovnici, dokler ni dovolj igralcev. */
  shortHow: string;
  emoji: string;
  color: string;
  route: string;
}

export const GAMES: GameMeta[] = [
  {
    key: "povezave",
    name: "Povezave",
    tagline: "Poišči štiri skrite skupine besed.",
    shortHow: "Razvrsti 16 pojmov v štiri skupine.",
    emoji: "🟨",
    color: "povezave",
    route: "/igra/povezave",
  },
  {
    key: "casovnica",
    name: "Časovnica",
    tagline: "Razporedi dogodke od najstarejšega do najnovejšega.",
    shortHow: "Razporedi dogodke od najstarejšega do najnovejšega.",
    emoji: "📅",
    color: "casovnica",
    route: "/igra/casovnica",
  },

  {
    key: "vijuga",
    name: "Vijuga",
    tagline: "Vij pot skozi mrežo črk in poišči vse besede.",
    shortHow: "Poišči besede v mreži črk.",
    emoji: "〰️",
    color: "vijuga",
    route: "/igra/vijuga",
  },
  {
    key: "odmev",
    name: "Odmev",
    tagline: "Prepoznaj pesem po vse daljšem odlomku.",
    shortHow: "Prepoznaj skladbo po kratkem odlomku.",
    emoji: "🔊",
    color: "odmev",
    route: "/igra/odmev",
  },
  {
    key: "planinka",
    name: "Planinka",
    tagline: "Napleti markacijo do vrha skozi vsa polja.",
    shortHow: "Poveži markacije z eno neprekinjeno potjo.",

    emoji: "⛰️",
    color: "planinka",
    route: "/igra/planinka",
  },
  {
    key: "flux",
    name: "Preklop",
    tagline: "Prižgi vsa polja s premišljenimi dotiki.",
    shortHow: "Prižgi vsa polja.",
    emoji: "⬡",
    color: "flux",
    route: "/igra/flux",
  },

];

/** Igre, ki so vsak dan del "Top5" seznama. */
export const DAILY_GAME_KEYS: GameKey[] = ["povezave", "casovnica", "vijuga", "odmev", "planinka"];

/** Igre, ki so občasne (npr. Preklop — brez dnevne rotacije). */
export const BONUS_GAME_KEYS: GameKey[] = ["flux"];

export function getGame(key: string): GameMeta | undefined {
  return GAMES.find((g) => g.key === key);
}

export function dailyGames(): GameMeta[] {
  return DAILY_GAME_KEYS.map((k) => GAMES.find((g) => g.key === k)!);
}

export function bonusGames(): GameMeta[] {
  return BONUS_GAME_KEYS.map((k) => GAMES.find((g) => g.key === k)!);
}

/**
 * Edini vir resnice za vrstni red dnevnih iger.
 * Uporablja se na naslovnici, v peterčku, v napredku in pri "Nadaljuj →".
 */
export const DAILY_GAME_ORDER: readonly GameKey[] = DAILY_GAME_KEYS;

export function isDailyGame(key: string): key is GameKey {
  return (DAILY_GAME_ORDER as readonly string[]).includes(key);
}

/** Naslednja nerešena dnevna igra po fiksnem vrstnem redu (ciklično od trenutne). */
export function nextDailyGame(
  current: GameKey | string,
  solved: ReadonlySet<string>,
): GameMeta | null {
  const order = DAILY_GAME_ORDER;
  const start = order.indexOf(current as GameKey);
  for (let i = 1; i <= order.length; i++) {
    const key = order[(Math.max(0, start) + i) % order.length];
    if (key === current) continue;
    if (!solved.has(key)) return getGame(key) ?? null;
  }
  return null;
}

/** Koliko dnevnih iger je rešenih. */
export function dailySolvedCount(solved: ReadonlySet<string>): number {
  return DAILY_GAME_ORDER.filter((k) => solved.has(k)).length;
}
