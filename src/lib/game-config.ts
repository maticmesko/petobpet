// Static per-game metadata used across the app.

export type GameKey = "povezave" | "casovnica" | "vijuga" | "flux" | "planinka";

export interface GameMeta {
  key: GameKey;
  name: string;
  tagline: string;
  emoji: string;
  color: string;        // css var name suffix, e.g. "povezave"
  route: string;
}

export const GAMES: GameMeta[] = [
  {
    key: "povezave",
    name: "Povezave",
    tagline: "Poišči štiri skrite skupine besed.",
    emoji: "🟨",
    color: "povezave",
    route: "/igra/povezave",
  },
  {
    key: "casovnica",
    name: "Časovnica",
    tagline: "Razvrsti dogodke od najstarejšega do najnovejšega.",
    emoji: "📅",
    color: "casovnica",
    route: "/igra/casovnica",
  },
  {
    key: "vijuga",
    name: "Vijuga",
    tagline: "Vij pot skozi mrežo črk in poišči vse besede.",
    emoji: "〰️",
    color: "vijuga",
    route: "/igra/vijuga",
  },
  {
    key: "flux",
    name: "FLUX",
    tagline: "Prižgi vse celice s premišljenimi dotiki.",
    emoji: "⬡",
    color: "flux",
    route: "/igra/flux",
  },
  {
    key: "planinka",
    name: "Planinka",
    tagline: "Napleti markacijo do vrha, obiskati moraš vsako celico.",
    emoji: "⛰️",
    color: "planinka",
    route: "/igra/planinka",
  },
];

export function getGame(key: string): GameMeta | undefined {
  return GAMES.find((g) => g.key === key);
}
