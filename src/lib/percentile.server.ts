/**
 * Percentil za zaključni zaslon.
 *
 * Če je danes premalo rešitev (manj kot 10), oceno naredimo iz zgodovine
 * (zadnjih 60 dni iste igre), da igralec vedno dobi primerjavo.
 */
const MIN_TODAY = 10;
const HISTORY_DAYS = 60;

type Sb = {
  from: (table: string) => any;
};

function isoDaysAgo(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/**
 * Vrne percentil (delež igralcev, ki so bili počasnejši) in vir podatkov.
 * `todayTimes` so današnji časi rešitev (ms), urejeni ali ne.
 */
export async function peerPercentile(
  sb: Sb,
  opts: { date: string; game: string; totalMs: number; todayTimes: number[] },
): Promise<{ percentileFaster: number; estimated: boolean; sampleSize: number }> {
  const today = opts.todayTimes;
  if (today.length >= MIN_TODAY) {
    const slower = today.filter((t) => t > opts.totalMs).length;
    return {
      percentileFaster: Math.round((slower / today.length) * 100),
      estimated: false,
      sampleSize: today.length,
    };
  }

  const { data } = await sb
    .from("plays")
    .select("duration_ms, penalty_ms")
    .eq("game", opts.game)
    .eq("solved", true)
    .gte("puzzle_date", isoDaysAgo(opts.date, HISTORY_DAYS))
    .lte("puzzle_date", opts.date)
    .limit(5000);

  const times: number[] = (data ?? []).map(
    (r: { duration_ms: number | null; penalty_ms: number | null }) =>
      (r.duration_ms ?? 0) + (r.penalty_ms ?? 0),
  );
  if (times.length === 0) {
    return { percentileFaster: 0, estimated: false, sampleSize: today.length };
  }
  const slower = times.filter((t) => t > opts.totalMs).length;
  return {
    percentileFaster: Math.round((slower / times.length) * 100),
    estimated: true,
    sampleSize: times.length,
  };
}
