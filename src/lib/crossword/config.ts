import type { CrosswordVariant } from "./types";

export interface CrosswordMeta {
  variant: CrosswordVariant;
  name: string;
  tagline: string;
  shortHow: string;
  rows: number;
  cols: number;
  color: string;
  hints: number;
}

export const CROSSWORDS: Record<CrosswordVariant, CrosswordMeta> = {
  mini: {
    variant: "mini",
    name: "Mini križanka",
    tagline: "Pet krat pet — hitra klasična križanka.",
    shortHow: "Oštevilčena mreža 5×5, vsak dan nova.",
    rows: 5,
    cols: 5,
    color: "mini",
    hints: 2,
  },
  midi: {
    variant: "midi",
    name: "Midi križanka",
    tagline: "Sedem krat sedem — malo več za razmislek.",
    shortHow: "Oštevilčena mreža 7×7 s črnimi polji.",
    rows: 7,
    cols: 7,
    color: "midi",
    hints: 3,
  },
  skandi: {
    variant: "skandi",
    name: "Vikend skandinavka",
    tagline: "Velika skandinavka z namigi v mreži.",
    shortHow: "Namigi so v mreži, puščica pove smer.",
    rows: 13,
    cols: 11,
    color: "skandi",
    hints: 3,
  },
};

export function isCrosswordVariant(v: string): v is CrosswordVariant {
  return v === "mini" || v === "midi" || v === "skandi";
}
