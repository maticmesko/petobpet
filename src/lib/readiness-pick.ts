// Izbira nadomestne uganke. Brez dostopa do baze, da jo je lahko preveriti.

/** Ključ vsebine: ponovljene kopije iste uganke morajo veljati za isto uganko. */
export function eventContentKey(row: Record<string, unknown>): string {
  const skip = new Set(["id", "created_at", "updated_at"]);
  return JSON.stringify(
    Object.keys(row)
      .filter((k) => !skip.has(k))
      .sort()
      .map((k) => [k, row[k]]),
  );
}

export const songKey = (row: Record<string, unknown>) => `${row.artist}|${row.title}`.toLowerCase();

/**
 * Planinka brez shranjene mreže: igra jo izračuna iz datuma, zato je vsak dan druga.
 * Od prejšnje uganke ostaneta le vrh in težavnost.
 */
export function planinkaForNewDay(row: Record<string, unknown>): Record<string, unknown> {
  return { ...row, checkpoints: [], solution: [], blocked: [], walls: [] };
}

export interface Pick<T> {
  row: T;
  /** Datum zadnje objave te vsebine ali null, če še ni bila na sporedu. */
  lastUsed: string | null;
  /** Zapis z isto vsebino, ki ga ne zaseda noben dan. */
  free: T | null;
}

/**
 * Najprej vsebina, ki še ni bila objavljena (po vrstnem redu zapisov), sicer tista,
 * ki je bila objavljena najdlje nazaj. Vse kopije iste vsebine štejejo skupaj.
 */
export function pickLeastRecent<T>(
  rows: T[],
  keyOf: (row: T) => string,
  usedOn: (row: T) => string | undefined,
): Pick<T> | null {
  const groups = new Map<string, Pick<T>>();
  for (const row of rows) {
    const key = keyOf(row);
    const date = usedOn(row) ?? null;
    const group = groups.get(key) ?? { row, lastUsed: null, free: null };
    if (date === null) group.free ??= row;
    else if (group.lastUsed === null || date > group.lastUsed) group.lastUsed = date;
    groups.set(key, group);
  }
  let best: Pick<T> | null = null;
  for (const g of groups.values()) {
    if (!best || (g.lastUsed ?? "") < (best.lastUsed ?? "")) best = g;
  }
  return best;
}
