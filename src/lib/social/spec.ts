// Social Studio — brand guardrails, formati in tipi vizualov.
// Vse mere so v pikslih na ciljnem platnu (1080 px širina za IG).

export const BRAND = {
  paper: "#FCFBF8",
  ink: "#141414",
  inkSoft: "#4A4A4A",
  line: "#DCD8CF",
  serif: "'Source Serif 4', Georgia, 'Times New Roman', serif",
  sans: "'Libre Franklin', 'Helvetica Neue', Arial, sans-serif",
  site: "5ob5.si",
  wordmark: "TOP5 OB 5",
} as const;

export const GAME_COLOR: Record<string, string> = {
  povezave: "#7C3AED",
  casovnica: "#EA6B1F",
  vijuga: "#EC4899",
  odmev: "#0EA5B7",
  planinka: "#15803D",
  flux: "#334155",
  preklop: "#334155",
  mini: "#334155",
  midi: "#334155",
  skandi: "#334155",
};

export const GAME_LABEL: Record<string, string> = {
  povezave: "Povezave",
  casovnica: "Časovnica",
  vijuga: "Vijuga",
  odmev: "Odmev",
  planinka: "Planinka",
  flux: "Preklop",
  preklop: "Preklop",
  mini: "Mini križanka",
  midi: "Midi križanka",
  skandi: "Velika skandinavka",
};

/** Barvne črte v glavi — pet obveznih iger. */
export const BAR_COLORS = [
  GAME_COLOR.povezave,
  GAME_COLOR.casovnica,
  GAME_COLOR.vijuga,
  GAME_COLOR.odmev,
  GAME_COLOR.planinka,
];

export const CONN_COLOR: Record<string, string> = {
  yellow: "#E3B341",
  green: "#4E9A5B",
  blue: "#3B7DD8",
  purple: "#8B5CF6",
};

export type FormatKey = "story" | "feed" | "square" | "fb";

export const FORMATS: Record<FormatKey, { w: number; h: number; label: string; short: string }> = {
  story: { w: 1080, h: 1920, label: "IG Story 1080×1920", short: "Story" },
  feed: { w: 1080, h: 1350, label: "IG Feed 1080×1350", short: "Feed" },
  square: { w: 1080, h: 1080, label: "Kvadrat 1080×1080", short: "Kvadrat" },
  fb: { w: 1200, h: 630, label: "Facebook 1200×630", short: "FB" },
};

export const ALL_FORMATS: FormatKey[] = ["story", "feed", "square", "fb"];

/* ------------------------------- ART ------------------------------- */

export type Art =
  | { type: "gameList"; games: Array<{ name: string; color: string }> }
  | { type: "quote"; text: string }
  | { type: "poll"; options: string[] }
  | { type: "wordGrid"; words: string[] }
  | { type: "povezaveGroups"; groups: Array<{ name: string; words: string[]; color: string }> }
  | { type: "timeline"; items: Array<{ label: string; year?: number }>; ordered: boolean }
  | { type: "letterGrid"; grid: string[]; paths?: Array<Array<[number, number]>>; words?: string[] }
  | {
      type: "peakGrid";
      size: number;
      cells: Array<{ n: number; r: number; c: number }>;
      path?: Array<[number, number]>;
      /** Polja z gorami (nedostopna). */
      blocked?: Array<[number, number]>;
      /** Pregrade med sosednjima poljema: [r1,c1,r2,c2]. */
      walls?: Array<[number, number, number, number]>;
    }
  | { type: "lightsGrid"; rows: boolean[][] }
  | { type: "song"; title: string; artist: string }
  | { type: "crossword"; pattern: string[]; solution?: string[] }
  | { type: "stats"; rows: Array<{ label: string; value: string; pct: number | null }> }
  | { type: "bigNumber"; value: string; caption: string };

export type AssetSpec = {
  id: string;
  /** Skupina v UI. */
  section: "daily" | "solutions" | "feature" | "weekly" | "atoms" | "insights" | "blank";

  label: string;
  kind: string;
  gameKey?: string;
  accent: string;
  eyebrow: string;
  headline: string;
  sub?: string;
  footnote?: string;
  art?: Art;
  formats: FormatKey[];
  /**
   * Postavitev:
   * - standard: običajna glava + naslov + art + noga
   * - fullPhoto: samo barvne črte, nato slika do robov (besedilo čez sliko)
   * - blank: glava in noga kot vedno, sredina prazna
   */
  layout?: "standard" | "fullPhoto" | "blank";
  /** URL slike za fullPhoto postavitev. */
  photoUrl?: string;
  /** Kontekst za AI besedila. */
  aiContext?: string;
};


export type Tone = "minimal" | "editorial" | "playful";

export const TONE_LABEL: Record<Tone, string> = {
  minimal: "Minimal",
  editorial: "Uredniški",
  playful: "Igriv",
};
