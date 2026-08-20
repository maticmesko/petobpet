// Server-only logic: which games are available (permanent switch + per-day disable).
export const ALL_GAME_KEYS = [
  "povezave",
  "casovnica",
  "vijuga",
  "odmev",
  "planinka",
  "flux",
  "mini",
  "midi",
  "skandi",
] as const;

export type AvailabilityGameKey = (typeof ALL_GAME_KEYS)[number];

export interface GameSwitch {
  game_key: AvailabilityGameKey;
  is_visible: boolean;
  weekdays: number[];
  dates: string[];
}

export interface DisabledDay {
  game_key: string;
  puzzle_date: string;
  reason: string | null;
}

async function adm() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function isoWeekday(date: string): number {
  const wd = new Date(`${date}T12:00:00Z`).getUTCDay();
  return wd === 0 ? 7 : wd;
}

function switchAllows(s: GameSwitch, date: string): boolean {
  if (!s.is_visible) return false;
  if (s.dates.length > 0) return s.dates.includes(date);
  if (s.weekdays.length > 0) return s.weekdays.includes(isoWeekday(date));
  return true;
}

export async function loadGameSwitches(): Promise<GameSwitch[]> {
  const sb = await adm();
  const { data } = await sb.from("optional_game_settings" as never).select("*");
  const rows = (data ?? []) as unknown as Array<{
    game_key: string;
    is_visible: boolean;
    weekdays: number[] | null;
    dates: string[] | null;
  }>;
  return ALL_GAME_KEYS.map((key) => {
    const row = rows.find((r) => r.game_key === key);
    return {
      game_key: key,
      is_visible: row ? row.is_visible : true,
      weekdays: (row?.weekdays ?? []).map(Number),
      dates: (row?.dates ?? []).map((d) => String(d).slice(0, 10)),
    };
  });
}

export async function saveGameSwitch(input: {
  gameKey: AvailabilityGameKey;
  isVisible: boolean;
  weekdays?: number[];
  dates?: string[];
}) {
  const sb = await adm();
  const { error } = await sb.from("optional_game_settings" as never).upsert(
    {
      game_key: input.gameKey,
      is_visible: input.isVisible,
      weekdays: input.weekdays ?? [],
      dates: input.dates ?? [],
    } as never,
    { onConflict: "game_key" },
  );
  if (error) throw new Error(error.message);
  return { ok: true as const };
}

export async function loadDisabledDays(from?: string, to?: string): Promise<DisabledDay[]> {
  const sb = await adm();
  let q = sb.from("puzzle_disables" as never).select("*");
  if (from) q = q.gte("puzzle_date", from);
  if (to) q = q.lte("puzzle_date", to);
  const { data } = await q;
  return ((data ?? []) as unknown as DisabledDay[]).map((r) => ({
    game_key: r.game_key,
    puzzle_date: String(r.puzzle_date).slice(0, 10),
    reason: r.reason ?? null,
  }));
}

export async function setDayDisabled(input: {
  gameKey: AvailabilityGameKey;
  date: string;
  disabled: boolean;
  reason?: string | null;
}) {
  const sb = await adm();
  if (input.disabled) {
    const { error } = await sb.from("puzzle_disables" as never).upsert(
      {
        game_key: input.gameKey,
        puzzle_date: input.date,
        reason: input.reason ?? null,
      } as never,
      { onConflict: "game_key,puzzle_date" },
    );
    if (error) throw new Error(error.message);
  } else {
    const { error } = await sb
      .from("puzzle_disables" as never)
      .delete()
      .eq("game_key", input.gameKey)
      .eq("puzzle_date", input.date);
    if (error) throw new Error(error.message);
  }
  return { ok: true as const };
}

/** Ključi iger, ki na dani datum NISO na voljo (trajno stikalo ali izklop dneva). */
export async function disabledKeysFor(date: string): Promise<AvailabilityGameKey[]> {
  const [switches, days] = await Promise.all([loadGameSwitches(), loadDisabledDays(date, date)]);
  const out = new Set<AvailabilityGameKey>();
  for (const s of switches) if (!switchAllows(s, date)) out.add(s.game_key);
  for (const d of days) {
    if ((ALL_GAME_KEYS as readonly string[]).includes(d.game_key)) {
      out.add(d.game_key as AvailabilityGameKey);
    }
  }
  return [...out];
}
