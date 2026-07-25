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
    tagline: "Razvrsti dogodke od najstarejšega do najnovejšega.",
    shortHow: "Postavi pet dogodkov v pravi vrstni red.",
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
    tagline: "Napleti markacijo do vrha, obiskati moraš vsako celico.",
    shortHow: "Poveži koče z neprekinjeno potjo.",
    emoji: "⛰️",
    color: "planinka",
    route: "/igra/planinka",
  },
  {
    key: "flux",
    name: "Preklop",
    tagline: "Prižgi vse celice s premišljenimi dotiki.",
    shortHow: "Ugasni vse luči.",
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
