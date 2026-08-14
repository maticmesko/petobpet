// Podatkovni model križank (mini, midi, vikend skandinavka).

export type CrosswordDir = "H" | "V";

export interface CrosswordEntry {
  dir: CrosswordDir;
  r: number;
  c: number;
  len: number;
  w: string;
  clue: string;
  /** Samo pri oštevilčenih križankah (mini, midi). */
  num?: number;
}

export interface CrosswordPuzzle {
  id: string;
  /** "numbered" = mini/midi; brez = skandinavka z namigi v mreži. */
  type?: string;
  title: string;
  rows: number;
  cols: number;
  pattern: string[];
  solution: string[];
  entries: CrosswordEntry[];
  geslo?: { word: string; dir: CrosswordDir; r: number; c: number };
}

export type CrosswordVariant = "mini" | "midi" | "skandi";

export interface PreparedEntry extends CrosswordEntry {
  i: number;
  cells: Array<[number, number]>;
}
