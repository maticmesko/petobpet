// Format a puzzle number as "#001", "#043", "#1000" (never truncated).
export function formatPuzzleNumber(n: number | null | undefined): string {
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return "";
  const s = String(Math.floor(n));
  return "#" + (s.length < 3 ? s.padStart(3, "0") : s);
}

export type GameType = "povezave" | "casovnica" | "vijuga" | "planinka" | "odmev";

export type PuzzleStatus = "draft" | "scheduled" | "published" | "archived" | "unpublished";

export interface PuzzleArchiveEntry {
  id: string;
  gameType: GameType;
  puzzleId: string;
  puzzleNumber: number;
  publicationDate: string | null;
  status: PuzzleStatus;
  title: string | null;
  theme: string | null;
  firstPublishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const GAME_LABELS: Record<GameType, string> = {
  povezave: "Povezave",
  casovnica: "Časovnica",
  vijuga: "Vijuga",
  planinka: "Planinka",
  odmev: "Odmev",
};
