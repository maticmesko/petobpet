// Admin gate: geslo + TOTP (2FA) + zaupana naprava. Vsa logika je v *.server modulu.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** 1. korak: geslo. Vrne, ali je potrebna nastavitev TOTP ali le vnos kode. */
export const adminLogin = createServerFn({ method: "POST" })
  .inputValidator((data: { password: string }) =>
    z.object({ password: z.string().min(1).max(200) }).parse(data),
  )
  .handler(async ({ data }) => {
    const S = await import("@/lib/admin-security.server");
    const lock = await S.lockoutState();
    if (lock.locked) {
      return { ok: false as const, stage: "locked" as const, retryInSec: lock.retryInSec };
    }
    const expected = process.env["SITE_ADMIN_PASSWORD"];
    if (!expected) throw new Error("SITE_ADMIN_PASSWORD not set");
    if (!S.constantTimeEquals(data.password, expected)) {
      await S.recordAttempt("password", false);
      const after = await S.lockoutState();
      return {
        ok: false as const,
        stage: "password" as const,
        remaining: Math.max(0, S.MAX_FAILED_ATTEMPTS - after.failed),
      };
    }
    await S.recordAttempt("password", true);

    const row = await S.securityRow();
    const session = await S.adminSession();
    if (!row.totp_secret || !row.totp_enrolled_at) {
      const secretB32 =
        row.totp_secret && !row.totp_enrolled_at ? row.totp_secret : S.generateTotpSecret();
      await S.saveTotpSecret(secretB32);
      try {
        await session.update({ admin: false, pending: true, enroll: true, issuedAt: Date.now() });
      } catch {
        /* piškotki niso nujni – uporabimo vmesni žeton */
      }
      const uri = S.totpUri(secretB32);
      const QR = await import("qrcode");
      const qr = await QR.toDataURL(uri, { margin: 1, width: 240 });
      return {
        ok: true as const,
        stage: "enroll" as const,
        secret: secretB32,
        uri,
        qr,
        ticket: S.createPendingTicket(true),
      };
    }
    try {
      await session.update({ admin: false, pending: true, enroll: false, issuedAt: Date.now() });
    } catch {
      /* ignore */
    }
    return { ok: true as const, stage: "totp" as const, ticket: S.createPendingTicket(false) };
  });

/** 2. korak: koda iz aplikacije. Ob uspehu se seja odpre in naprava zaupa. */
export const adminVerifyTotp = createServerFn({ method: "POST" })
  .inputValidator(
    (data: { code: string; deviceId: string; deviceLabel?: string; ticket?: string }) =>
      z
        .object({
          code: z.string().trim().min(6).max(8),
          deviceId: z.string().trim().min(16).max(100),
          deviceLabel: z.string().trim().max(80).optional(),
          ticket: z.string().trim().max(500).optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    const S = await import("@/lib/admin-security.server");
    const lock = await S.lockoutState();
    if (lock.locked)
      return { ok: false as const, stage: "locked" as const, retryInSec: lock.retryInSec };

    const session = await S.adminSession();
    const ticket = S.verifyPendingTicket(data.ticket);
    const pending = ticket !== null || session.data.pending === true;
    if (!pending) return { ok: false as const, stage: "password" as const };
    const enrolling = ticket ? ticket.enroll : session.data.enroll === true;

    const row = await S.securityRow();
    if (!row.totp_secret) return { ok: false as const, stage: "password" as const };

    const step = S.verifyTotp(row.totp_secret, data.code);
    if (step === null || !(await S.consumeTotpStep(step))) {
      await S.recordAttempt("totp", false);
      const after = await S.lockoutState();
      return {
        ok: false as const,
        stage: enrolling ? ("enroll" as const) : ("totp" as const),
        remaining: Math.max(0, S.MAX_FAILED_ATTEMPTS - after.failed),
      };
    }
    await S.recordAttempt("totp", true);
    if (!row.totp_enrolled_at) await S.markTotpEnrolled(step);

    const device = await S.trustDevice(data.deviceId, data.deviceLabel ?? null);
    if (device.isNew) await S.notifyNewDevice(data.deviceLabel ?? null);

    try {
      await session.update({
        admin: true,
        pending: false,
        enroll: false,
        deviceHash: device.hash,
        issuedAt: Date.now(),
      });
    } catch {
      /* žeton v localStorage zadostuje */
    }
    return { ok: true as const, token: S.createAdminToken(device.hash), newDevice: device.isNew };
  });

export const adminLogout = createServerFn({ method: "POST" }).handler(async () => {
  const S = await import("@/lib/admin-security.server");
  const session = await S.adminSession();
  await session.clear();
  return { ok: true };
});

export const adminStatus = createServerFn({ method: "GET" }).handler(async () => {
  const S = await import("@/lib/admin-security.server");
  const session = await S.adminSession();
  const lock = await S.lockoutState();
  return {
    authed: await S.hasAdminAccess(),
    pending: session.data.pending === true,
    enroll: session.data.enroll === true,
    locked: lock.locked,
    retryInSec: lock.retryInSec,
  };
});

async function requireAdmin() {
  const S = await import("@/lib/admin-security.server");
  await S.requireAdminAccess();
}

async function adm() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

type ArchiveGame =
  "povezave" | "casovnica" | "vijuga" | "planinka" | "odmev" | "flux" | "mini" | "midi" | "skandi";

async function assignArchiveNumber(args: {
  game: ArchiveGame;
  puzzleId: string;
  date: string | null;
  title?: string | null;
  theme?: string | null;
}) {
  try {
    const sb = await adm();
    // Ime uganke vedno prenesi iz izvornega zapisa, da arhiv nikoli ni brez naslova.
    let title = args.title ?? null;
    const SRC: Partial<Record<ArchiveGame, { table: string; col: string }>> = {
      povezave: { table: "povezave_events", col: "name" },
      casovnica: { table: "casovnica_events", col: "theme" },
      vijuga: { table: "vijuga_events", col: "theme" },
      planinka: { table: "planinka_events", col: "peak" },
    };
    const src = SRC[args.game];
    if (!title && src) {
      const { data: s } = await sb
        .from(src.table as "povezave_events")
        .select(src.col as "name")
        .eq("id", args.puzzleId)
        .maybeSingle();
      title = ((s as Record<string, unknown> | null)?.[src.col] as string | undefined) ?? null;
    }
    await sb.rpc(
      "assign_puzzle_number" as never,
      {
        p_game_type: args.game,
        p_puzzle_id: args.puzzleId,
        p_publication_date: args.date,
        p_title: title,
        p_theme: args.theme ?? null,
        p_status: "scheduled",
      } as never,
    );
    // En dan = ena uganka na igro: prejšnjo uganko tega dne odveži (postane spet neuporabljena).
    if (args.date) {
      await sb
        .from("puzzle_archive_entries" as "praise_lines")
        .update({ publication_date: null, status: "draft", first_published_at: null } as never)
        .eq("game_type" as never, args.game)
        .eq("publication_date" as never, args.date)
        .neq("puzzle_id" as never, args.puzzleId);
    }
  } catch (e) {
    console.warn("[archive] assign failed", e);
  }
}

/* ============================ OVERVIEW ============================ */
/** Vse igre v sistemu — peterček, Preklop in križanke. */
export const OVERVIEW_GAMES = [
  "povezave",
  "casovnica",
  "vijuga",
  "odmev",
  "planinka",
  "preklop",
  "mini",
  "midi",
  "skandi",
] as const;

export const adminOverview = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    // Merilna tabela poskusov pokriva vse igre (tudi Preklop in križanke).
    const { data: attempts } = await sb
      .from("puzzle_attempts")
      .select(
        "game_key, status, active_duration_ms, hint_count, mistake_count, solution_used, identity_key",
      )
      .eq("analytics_day", data.date)
      .limit(20000);
    const rows = (attempts ?? []) as Array<{
      game_key: string;
      status: string;
      active_duration_ms: number | null;
      hint_count: number | null;
      mistake_count: number | null;
      solution_used: boolean | null;
      identity_key: string;
    }>;
    const perGame: Record<
      string,
      {
        total: number;
        solved: number;
        gaveUp: number;
        medianMs: number;
        avgHints: number;
        avgMistakes: number;
        measured: boolean;
      }
    > = {};
    const players = new Set(rows.map((r) => r.identity_key));
    for (const g of OVERVIEW_GAMES) {
      const gr = rows.filter((r) => r.game_key === g);
      const solved = gr.filter((r) => r.status === "completed");
      const times = solved
        .map((r) => r.active_duration_ms ?? 0)
        .filter((t) => t > 0)
        .sort((a, b) => a - b);
      const median = times.length ? times[Math.floor(times.length / 2)] : 0;
      const hints = gr.reduce((a, r) => a + (r.hint_count ?? 0), 0);
      const mist = gr.reduce((a, r) => a + (r.mistake_count ?? 0), 0);
      perGame[g] = {
        total: gr.length,
        solved: solved.length,
        gaveUp: gr.filter((r) => r.solution_used).length,
        medianMs: median,
        avgHints: gr.length ? hints / gr.length : 0,
        avgMistakes: gr.length ? mist / gr.length : 0,
        measured: gr.length > 0,
      };
    }
    const { count: totalPlayers } = await sb
      .from("players")
      .select("*", { count: "exact", head: true });
    return { dailyPlayers: players.size, totalPlayers: totalPlayers ?? 0, perGame };
  });

export const adminCoverage = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const sb = await adm();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const todayStr = today.toISOString().slice(0, 10);
  const { data: rows } = await sb
    .from("daily_puzzles")
    .select(
      "puzzle_date, quote_id, povezave_event_id, casovnica_event_id, vijuga_event_id, planinka_event_id, flux_board_id",
    )
    .gte("puzzle_date", todayStr)
    .order("puzzle_date", { ascending: true });
  const list = rows ?? [];

  // Odmev is stored in a separate daily_song table.
  const { data: songRows } = await sb
    .from("daily_song" as "praise_lines")
    .select("puzzle_date, itunes_track_id")
    .gte("puzzle_date" as never, todayStr)
    .order("puzzle_date" as never, { ascending: true });
  const songByDate = new Map<string, string | null>();
  for (const r of (songRows ?? []) as unknown as Array<{
    puzzle_date: string;
    itunes_track_id: number | null;
  }>) {
    songByDate.set(r.puzzle_date, r.itunes_track_id ? String(r.itunes_track_id) : "song");
  }

  type Game = "povezave" | "casovnica" | "vijuga" | "planinka" | "odmev";
  const COL: Record<Exclude<Game, "odmev">, keyof (typeof list)[number]> = {
    povezave: "povezave_event_id",
    casovnica: "casovnica_event_id",
    vijuga: "vijuga_event_id",
    planinka: "planinka_event_id",
  };
  const perGame: Record<
    Game,
    { scheduledUntil: string | null; scheduledDays: number; usedIds: Set<string> }
  > = {
    povezave: { scheduledUntil: null, scheduledDays: 0, usedIds: new Set() },
    casovnica: { scheduledUntil: null, scheduledDays: 0, usedIds: new Set() },
    vijuga: { scheduledUntil: null, scheduledDays: 0, usedIds: new Set() },
    planinka: { scheduledUntil: null, scheduledDays: 0, usedIds: new Set() },
    odmev: { scheduledUntil: null, scheduledDays: 0, usedIds: new Set() },
  };
  for (const r of list) {
    for (const g of Object.keys(COL) as Array<Exclude<Game, "odmev">>) {
      const v = (r as Record<string, unknown>)[COL[g] as string] as string | null | undefined;
      if (v) {
        perGame[g].scheduledDays++;
        perGame[g].scheduledUntil = r.puzzle_date as string;
        perGame[g].usedIds.add(v);
      }
    }
  }
  for (const [d, tid] of songByDate) {
    perGame.odmev.scheduledDays++;
    if (!perGame.odmev.scheduledUntil || d > perGame.odmev.scheduledUntil)
      perGame.odmev.scheduledUntil = d;
    if (tid) perGame.odmev.usedIds.add(tid);
  }

  // Fetch event totals per game (+ song pool for Odmev).
  const [pov, cas, vij, plan, songPool] = await Promise.all([
    sb.from("povezave_events").select("id"),
    sb.from("casovnica_events").select("id"),
    sb.from("vijuga_events").select("id"),
    sb.from("planinka_events" as "povezave_events").select("id"),
    sb.from("song_pool" as "praise_lines").select("itunes_track_id"),
  ]);
  const totals: Record<Game, string[]> = {
    povezave: (pov.data ?? []).map((r) => r.id as string),
    casovnica: (cas.data ?? []).map((r) => r.id as string),
    vijuga: (vij.data ?? []).map((r) => r.id as string),
    planinka: (plan.data ?? []).map((r) => (r as { id: string }).id),
    odmev: ((songPool.data ?? []) as unknown as Array<{ itunes_track_id: number | null }>)
      .map((r) => (r.itunes_track_id ? String(r.itunes_track_id) : ""))
      .filter(Boolean),
  };

  const games = (["povezave", "casovnica", "vijuga", "planinka", "odmev"] as Game[]).map((g) => {
    const total = totals[g].length;
    const used = totals[g].filter((id) => perGame[g].usedIds.has(id)).length;
    const unused = Math.max(0, total - used);
    return {
      game: g,
      total,
      used,
      unused,
      scheduledUntil: perGame[g].scheduledUntil,
      scheduledDays: perGame[g].scheduledDays,
      // Nič ni več "auto-gen": Planinka potrebuje event za ime vrha in težavnost,
      // Odmev potrebuje izbrano pesem dneva.
      generative: false,
    };
  });

  // Complete-until: latest consecutive date from today where ALL 5 daily games are present.
  const manualGames: Game[] = ["povezave", "casovnica", "vijuga", "planinka", "odmev"];
  const bySet: Record<Game, Set<string>> = {
    povezave: new Set(),
    casovnica: new Set(),
    vijuga: new Set(),
    planinka: new Set(),
    odmev: new Set(),
  };
  for (const r of list) {
    for (const g of ["povezave", "casovnica", "vijuga", "planinka"] as Array<
      Exclude<Game, "odmev">
    >) {
      if ((r as Record<string, unknown>)[COL[g] as string]) bySet[g].add(r.puzzle_date as string);
    }
  }
  for (const d of songByDate.keys()) bySet.odmev.add(d);

  let completeUntil: string | null = null;
  for (let i = 0; i < 1000; i++) {
    const ds = new Date(today.getTime() + i * 86400000).toISOString().slice(0, 10);
    if (manualGames.every((g) => bySet[g].has(ds))) completeUntil = ds;
    else break;
  }

  const scheduledAllDates: string[] = [];
  for (let i = 0; i < 1000; i++) {
    const ds = new Date(today.getTime() + i * 86400000).toISOString().slice(0, 10);
    if (!manualGames.every((g) => bySet[g].has(ds))) break;
    scheduledAllDates.push(ds);
  }
  const withQuote = list.filter((r) => r.quote_id).length;
  // Pozitivne misli živijo v editorial_notes (praise_lines je stara zaloga).
  const { count: quotesCount } = await sb
    .from("editorial_notes" as "praise_lines")
    .select("*", { count: "exact", head: true });

  /* ---- Neobvezne igre: Preklop + križanke ---- */
  const [fluxAll, cwAll] = await Promise.all([
    sb.from("flux_boards" as "povezave_events").select("id"),
    sb.from("crossword_puzzles" as "povezave_events").select("id, variant, publication_date"),
  ]);
  const fluxTotal = (fluxAll.data ?? []).length;
  const fluxUsedIds = new Set<string>();
  let fluxUntil: string | null = null;
  let fluxDays = 0;
  for (const r of list) {
    const v = (r as Record<string, unknown>).flux_board_id as string | null | undefined;
    if (v) {
      fluxUsedIds.add(v);
      fluxDays++;
      fluxUntil = r.puzzle_date as string;
    }
  }
  const optional: Array<{
    game: string;
    total: number;
    used: number;
    unused: number;
    scheduledUntil: string | null;
    scheduledDays: number;
    generative: boolean;
  }> = [
    {
      game: "preklop",
      total: fluxTotal,
      used: fluxUsedIds.size,
      unused: Math.max(0, fluxTotal - fluxUsedIds.size),
      scheduledUntil: fluxUntil,
      scheduledDays: fluxDays,
      generative: true,
    },
  ];
  const cwRows = (cwAll.data ?? []) as unknown as Array<{
    id: string;
    variant: string;
    publication_date: string | null;
  }>;
  for (const variant of ["mini", "midi", "skandi"]) {
    const mine = cwRows.filter((r) => r.variant === variant);
    const future = mine.filter(
      (r) => r.publication_date && (r.publication_date as string) >= todayStr,
    );
    const dates = future.map((r) => r.publication_date as string).sort();
    optional.push({
      game: variant,
      total: mine.length,
      used: mine.filter((r) => Boolean(r.publication_date)).length,
      unused: mine.filter((r) => !r.publication_date).length,
      scheduledUntil: dates.length ? dates[dates.length - 1] : null,
      scheduledDays: dates.length,
      generative: false,
    });
  }

  return {
    todayStr,
    totalScheduled: scheduledAllDates.length,
    consecutiveFromToday: scheduledAllDates.length,
    lastScheduled: scheduledAllDates.length
      ? scheduledAllDates[scheduledAllDates.length - 1]
      : null,
    completeUntil,
    withQuote,
    quotesTotal: quotesCount ?? 0,
    games,
    optional,
  };
});

/** Auto-plan: for each manual-event game, assign every UNUSED event to the next
 *  free future day (from today forward) that doesn't yet have that game slotted.
 *  Returns per-game count assigned and the last date reached. */
export const adminAutoPlanAll = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  const sb = await adm();
  type Game = "povezave" | "casovnica" | "vijuga" | "planinka";
  const COL: Record<Game, string> = {
    povezave: "povezave_event_id",
    casovnica: "casovnica_event_id",
    vijuga: "vijuga_event_id",
    planinka: "planinka_event_id",
  };
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const todayStr = today.toISOString().slice(0, 10);

  const [pov, cas, vij, plan, daily, allDaily] = await Promise.all([
    sb.from("povezave_events").select("id, created_at").order("created_at", { ascending: true }),
    sb.from("casovnica_events").select("id, created_at").order("created_at", { ascending: true }),
    sb.from("vijuga_events").select("id, created_at").order("created_at", { ascending: true }),
    sb
      .from("planinka_events" as "povezave_events")
      .select("id, created_at")
      .order("created_at", { ascending: true }),
    sb
      .from("daily_puzzles")
      .select("*")
      .gte("puzzle_date", todayStr)
      .order("puzzle_date", { ascending: true })
      .limit(2000),
    // Full history: an event assigned in the past must not be reassigned.
    sb
      .from("daily_puzzles")
      .select("povezave_event_id,casovnica_event_id,vijuga_event_id,planinka_event_id")
      .limit(10000),
  ]);
  const allEvents: Record<Game, string[]> = {
    povezave: (pov.data ?? []).map((r) => r.id as string),
    casovnica: (cas.data ?? []).map((r) => r.id as string),
    vijuga: (vij.data ?? []).map((r) => r.id as string),
    planinka: (plan.data ?? []).map((r) => (r as { id: string }).id),
  };
  const dailyRows = (daily.data ?? []) as Array<Record<string, unknown>>;
  const byDate = new Map<string, Record<string, unknown>>();
  for (const r of dailyRows) byDate.set(r.puzzle_date as string, r);

  const usedIds: Record<Game, Set<string>> = {
    povezave: new Set(),
    casovnica: new Set(),
    vijuga: new Set(),
    planinka: new Set(),
  };
  for (const r of (allDaily.data ?? []) as Array<Record<string, unknown>>) {
    for (const g of Object.keys(COL) as Game[]) {
      const v = r[COL[g]] as string | null | undefined;
      if (v) usedIds[g].add(v);
    }
  }

  const result: Record<Game, { assigned: number; lastDate: string | null }> = {
    povezave: { assigned: 0, lastDate: null },
    casovnica: { assigned: 0, lastDate: null },
    vijuga: { assigned: 0, lastDate: null },
    planinka: { assigned: 0, lastDate: null },
  };

  for (const g of ["povezave", "casovnica", "vijuga", "planinka"] as Game[]) {
    const col = COL[g];
    const queue = allEvents[g].filter((id) => !usedIds[g].has(id));
    let cursorIdx = 0; // day offset from today
    for (const eventId of queue) {
      // find first date without this game
      let assignedDate: string | null = null;
      for (let i = cursorIdx; i < 3650; i++) {
        const d = new Date(today.getTime() + i * 86400000).toISOString().slice(0, 10);
        const row = byDate.get(d);
        if (!row || !row[col]) {
          assignedDate = d;
          if (row) {
            await sb
              .from("daily_puzzles")
              .update({ [col]: eventId } as never)
              .eq("puzzle_date", d);
            row[col] = eventId;
          } else {
            const insertRow: Record<string, unknown> = { puzzle_date: d, [col]: eventId };
            await sb.from("daily_puzzles").insert(insertRow as never);
            byDate.set(d, insertRow);
          }
          cursorIdx = i + 1;
          break;
        }
      }
      if (assignedDate) {
        result[g].assigned++;
        result[g].lastDate = assignedDate;
        await assignArchiveNumber({ game: g, puzzleId: eventId, date: assignedDate });
      }
    }
  }

  // Compute complete-until across pov/cas/vij (planinka is generative fallback)
  const manualGames: Game[] = ["povezave", "casovnica", "vijuga"];
  const bySet: Record<Game, Set<string>> = {
    povezave: new Set(),
    casovnica: new Set(),
    vijuga: new Set(),
    planinka: new Set(),
  };
  for (const [d, r] of byDate) for (const g of manualGames) if (r[COL[g]]) bySet[g].add(d);
  let completeUntil: string | null = null;
  for (let i = 0; i < 3650; i++) {
    const ds = new Date(today.getTime() + i * 86400000).toISOString().slice(0, 10);
    if (manualGames.every((g) => bySet[g].has(ds))) completeUntil = ds;
    else break;
  }

  /* ---- Neobvezne igre: križanke iz zaloge + manjkajoči dnevi Preklopa ---- */
  const optionalResult: Record<string, { assigned: number; lastDate: string | null }> = {
    preklop: { assigned: 0, lastDate: null },
    mini: { assigned: 0, lastDate: null },
    midi: { assigned: 0, lastDate: null },
    skandi: { assigned: 0, lastDate: null },
  };

  const { data: cwRows } = await sb
    .from("crossword_puzzles" as "povezave_events")
    .select("id, variant, title, publication_date, created_at")
    .order("created_at", { ascending: true });
  const cwAll = (cwRows ?? []) as unknown as Array<{
    id: string;
    variant: string;
    title: string | null;
    publication_date: string | null;
    created_at: string;
  }>;
  for (const variant of ["mini", "midi", "skandi"] as const) {
    const mine = cwAll.filter((r) => r.variant === variant);
    const taken = new Set(mine.map((r) => r.publication_date).filter(Boolean) as string[]);
    const queue = mine.filter((r) => !r.publication_date);
    let offset = 0;
    for (const item of queue) {
      let date: string | null = null;
      for (let i = offset; i < 3650; i++) {
        const ds = new Date(today.getTime() + i * 86400000).toISOString().slice(0, 10);
        if (!taken.has(ds)) {
          date = ds;
          offset = i + 1;
          break;
        }
      }
      if (!date) break;
      const { error } = await sb
        .from("crossword_puzzles" as "povezave_events")
        .update({ publication_date: date } as never)
        .eq("id", item.id);
      if (error) throw error;
      taken.add(date);
      await assignArchiveNumber({
        game: variant,
        puzzleId: item.id,
        date,
        title: item.title ?? undefined,
      });
      optionalResult[variant].assigned++;
      optionalResult[variant].lastDate = date;
    }
  }

  // Preklop: dopolni manjkajoče dneve za naslednjih 30 dni.
  {
    const { generateFluxBoard } = await import("./generators");
    const byWeekday = [2, 2, 3, 3, 4, 4, 3];
    for (let i = 0; i < 30; i++) {
      const date = new Date(today.getTime() + i * 86400000).toISOString().slice(0, 10);
      const row = byDate.get(date);
      if (row && row.flux_board_id) continue;
      const dow = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
      const board = generateFluxBoard(date, byWeekday[dow]);
      const { data: ins, error: insErr } = await sb
        .from("flux_boards" as "povezave_events")
        .insert({ size: board.size, initial: board.initial, difficulty: board.difficulty } as never)
        .select("id")
        .maybeSingle();
      if (insErr) throw insErr;
      const boardId = (ins as { id: string } | null)?.id;
      if (!boardId) continue;
      if (row) {
        const { error } = await sb
          .from("daily_puzzles")
          .update({ flux_board_id: boardId } as never)
          .eq("puzzle_date", date);
        if (error) throw error;
        row.flux_board_id = boardId;
      } else {
        const insertRow: Record<string, unknown> = { puzzle_date: date, flux_board_id: boardId };
        const { error } = await sb.from("daily_puzzles").insert(insertRow as never);
        if (error) throw error;
        byDate.set(date, insertRow);
      }
      await assignArchiveNumber({
        game: "flux",
        puzzleId: boardId,
        date,
        title: `Preklop ${board.size}×${board.size}`,
        theme: `težavnost ${board.difficulty}`,
      });
      optionalResult.preklop.assigned++;
      optionalResult.preklop.lastDate = date;
    }
  }

  return { ok: true, result, optionalResult, completeUntil };
});

/* ============================ CALENDAR ============================ */
export const adminListCalendar = createServerFn({ method: "POST" })
  .inputValidator((data: { from: string; days: number }) =>
    z.object({ from: z.string(), days: z.number().min(1).max(120) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const to = new Date(data.from + "T00:00:00");
    to.setDate(to.getDate() + data.days);
    const toStr = to.toISOString().slice(0, 10);
    const [rows, songs, crosswords] = await Promise.all([
      sb
        .from("daily_puzzles")
        .select("*")
        .gte("puzzle_date", data.from)
        .order("puzzle_date", { ascending: true })
        .limit(data.days),
      sb
        .from("daily_song" as "praise_lines")
        .select("puzzle_date")
        .gte("puzzle_date" as never, data.from)
        .lt("puzzle_date" as never, toStr),
      sb
        .from("crossword_puzzles" as "povezave_events")
        .select("variant, publication_date")
        .gte("publication_date" as never, data.from)
        .lt("publication_date" as never, toStr),
    ]);
    const songDates = new Set(
      ((songs.data ?? []) as unknown as Array<{ puzzle_date: string }>).map((r) => r.puzzle_date),
    );
    const cwByDate = new Map<string, Set<string>>();
    for (const r of (crosswords.data ?? []) as unknown as Array<{
      variant: string;
      publication_date: string | null;
    }>) {
      if (!r.publication_date) continue;
      const set = cwByDate.get(r.publication_date) ?? new Set<string>();
      set.add(r.variant);
      cwByDate.set(r.publication_date, set);
    }
    return (rows.data ?? []).map((r) => {
      const date = r.puzzle_date as string;
      const cw = cwByDate.get(date);
      return {
        ...r,
        has_odmev: songDates.has(date),
        has_mini: Boolean(cw?.has("mini")),
        has_midi: Boolean(cw?.has("midi")),
        has_skandi: Boolean(cw?.has("skandi")),
      };
    });
  });

/** For admin editing/preview — loads scheduled events plus generated flux/planinka. */
export const adminGetDaily = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { generateFlux, generatePlaninka } = await import("./generators");
    const { data: daily } = await sb
      .from("daily_puzzles")
      .select("*")
      .eq("puzzle_date", data.date)
      .maybeSingle();

    const povId = (daily?.povezave_event_id as string | null) ?? null;
    const casId = (daily?.casovnica_event_id as string | null) ?? null;
    const vijId = (daily?.vijuga_event_id as string | null) ?? null;
    const planId =
      (daily as unknown as { planinka_event_id?: string | null })?.planinka_event_id ?? null;

    const [povEv, casEv, vijEv, planEv, quote] = await Promise.all([
      povId
        ? sb.from("povezave_events").select("*").eq("id", povId).maybeSingle()
        : Promise.resolve({ data: null }),
      casId
        ? sb.from("casovnica_events").select("*").eq("id", casId).maybeSingle()
        : Promise.resolve({ data: null }),
      vijId
        ? sb.from("vijuga_events").select("*").eq("id", vijId).maybeSingle()
        : Promise.resolve({ data: null }),
      planId
        ? sb
            .from("planinka_events" as "povezave_events")
            .select("*")
            .eq("id", planId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      daily?.quote_id
        ? sb
            .from("praise_lines")
            .select("*")
            .eq("id", daily.quote_id as string)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const LEVEL_TO_COLOR = ["yellow", "green", "blue", "purple"] as const;
    interface PovG {
      level: number;
      name?: string;
      category?: string;
      theme?: string;
      title?: string;
      label?: string;
      topic?: string;
      kategorija?: string;
      words: string[];
    }
    interface CasIt {
      text: string;
      year: number;
      yearLabel?: string;
      fact?: string;
    }
    interface VijW {
      word: string;
      path: [number, number][];
    }
    interface PlanCk {
      n: number;
      r: number;
      c: number;
    }

    const povezave = povEv.data
      ? (povEv.data.groups as unknown as PovG[]).map((g, i) => ({
          id: `${povEv.data!.id}:${i}`,
          theme:
            firstNonEmptyText(
              g.category,
              g.kategorija,
              g.name,
              g.theme,
              g.title,
              g.label,
              g.topic,
            ) || `Skupina ${i + 1}`,
          words: g.words,
          color: LEVEL_TO_COLOR[g.level] ?? "yellow",
          difficulty: g.level ?? null,
        }))
      : [];
    const casovnica = casEv.data
      ? (casEv.data.items as unknown as CasIt[]).map((it, i) => ({
          id: `${casEv.data!.id}:${i}`,
          label: it.text,
          year: it.year,
          category: (casEv.data as unknown as { theme: string }).theme,
          fact: it.fact ?? null,
        }))
      : [];
    const wend = vijEv.data
      ? {
          theme: (vijEv.data as unknown as { theme: string }).theme,
          grid: (vijEv.data as unknown as { grid: string[] }).grid,
          words: (vijEv.data as unknown as { words: VijW[] }).words,
        }
      : null;

    const planData = planEv.data as unknown as { peak?: string; difficulty?: number } | null;
    const zip = generatePlaninka(data.date, {
      peak: planData?.peak,
      difficulty: planData?.difficulty,
    });

    const { data: song } = await sb
      .from("daily_song" as "praise_lines")
      .select("*")
      .eq("puzzle_date" as never, data.date)
      .maybeSingle();

    return {
      date: data.date,
      exists: Boolean(daily),
      daily: daily ?? null,
      povezave,
      casovnica,
      wend,
      flux: generateFlux(data.date),
      zip,
      quote: quote.data,
      odmev: (song ?? null) as unknown as {
        category: string;
        itunes_track_id: number;
        artist: string;
        title: string;
        preview_url: string;
        clip_start_ms: number | null;
      } | null,
    };
  });

/** Assign an event to a day, per game. Pass id or null to clear. */
export const adminSetDailyEvent = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      date: string;
      game: "povezave" | "casovnica" | "vijuga" | "planinka";
      eventId: string | null;
    }) =>
      z
        .object({
          date: dateSchema,
          game: z.enum(["povezave", "casovnica", "vijuga", "planinka"]),
          eventId: z.string().uuid().nullable(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const col = {
      povezave: "povezave_event_id",
      casovnica: "casovnica_event_id",
      vijuga: "vijuga_event_id",
      planinka: "planinka_event_id",
    }[data.game];

    // Enforce uniqueness: if eventId is already scheduled on another date, move it.
    let movedFrom: string | null = null;
    if (data.eventId) {
      const { data: dupes } = await sb
        .from("daily_puzzles")
        .select("puzzle_date")
        .eq(col as never, data.eventId)
        .neq("puzzle_date", data.date);
      const dates = ((dupes ?? []) as Array<{ puzzle_date: string }>).map((r) => r.puzzle_date);
      if (dates.length > 0) {
        movedFrom = dates[0];
        for (const d of dates) {
          const { error: clrErr } = await sb
            .from("daily_puzzles")
            .update({ [col]: null } as never)
            .eq("puzzle_date", d);
          if (clrErr) throw clrErr;
        }
      }
    }

    const { data: existing } = await sb
      .from("daily_puzzles")
      .select("puzzle_date")
      .eq("puzzle_date", data.date)
      .maybeSingle();
    if (existing) {
      const { error } = await sb
        .from("daily_puzzles")
        .update({ [col]: data.eventId } as never)
        .eq("puzzle_date", data.date);
      if (error) throw error;
    } else {
      const { error } = await sb
        .from("daily_puzzles")
        .insert({ puzzle_date: data.date, [col]: data.eventId } as never);
      if (error) throw error;
    }
    if (data.eventId) {
      await assignArchiveNumber({ game: data.game, puzzleId: data.eventId, date: data.date });
    }
    return { ok: true, moved: Boolean(movedFrom), from: movedFrom };
  });

/** Auto-assign an event to the next date (from today onwards) that doesn't have this game assigned yet. */
export const adminAutoAssignEvent = createServerFn({ method: "POST" })
  .inputValidator(
    (data: { game: "povezave" | "casovnica" | "vijuga" | "planinka"; eventId: string }) =>
      z
        .object({
          game: z.enum(["povezave", "casovnica", "vijuga", "planinka"]),
          eventId: z.string().uuid(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const col = {
      povezave: "povezave_event_id",
      casovnica: "casovnica_event_id",
      vijuga: "vijuga_event_id",
      planinka: "planinka_event_id",
    }[data.game];

    // Enforce uniqueness: reject if this event is already scheduled anywhere.
    const { data: dupes } = await sb
      .from("daily_puzzles")
      .select("puzzle_date")
      .eq(col as never, data.eventId)
      .limit(1);
    if (dupes && dupes.length > 0) {
      const existingDate = (dupes[0] as { puzzle_date: string }).puzzle_date;
      throw new Error(`DUPLICATE_EVENT: uganka je že razporejena na ${existingDate}.`);
    }

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const todayStr = today.toISOString().slice(0, 10);
    const { data: rows } = await sb
      .from("daily_puzzles")
      .select("*")
      .gte("puzzle_date", todayStr)
      .order("puzzle_date", { ascending: true })
      .limit(200);
    const filled = new Map<string, boolean>();
    for (const r of rows ?? [])
      filled.set(
        (r as Record<string, unknown>).puzzle_date as string,
        Boolean((r as Record<string, unknown>)[col]),
      );
    for (let i = 0; i < 200; i++) {
      const d = new Date(today.getTime() + i * 24 * 3600 * 1000).toISOString().slice(0, 10);
      if (!filled.get(d)) {
        const hasRow = filled.has(d);
        if (hasRow) {
          await sb
            .from("daily_puzzles")
            .update({ [col]: data.eventId } as never)
            .eq("puzzle_date", d);
        } else {
          await sb.from("daily_puzzles").insert({ puzzle_date: d, [col]: data.eventId } as never);
        }
        await assignArchiveNumber({ game: data.game, puzzleId: data.eventId, date: d });
        return { ok: true, date: d };
      }
    }
    return { ok: false, date: null };
  });

export const adminSetDailyQuote = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string; quoteId: string | null }) =>
    z.object({ date: dateSchema, quoteId: z.string().uuid().nullable() }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: existing } = await sb
      .from("daily_puzzles")
      .select("puzzle_date")
      .eq("puzzle_date", data.date)
      .maybeSingle();
    if (existing) {
      await sb
        .from("daily_puzzles")
        .update({ quote_id: data.quoteId } as never)
        .eq("puzzle_date", data.date);
    } else {
      await sb
        .from("daily_puzzles")
        .insert({ puzzle_date: data.date, quote_id: data.quoteId } as never);
    }
    return { ok: true };
  });

export const adminSetDailyEditor = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string; editorName: string | null }) =>
    z.object({ date: dateSchema, editorName: z.string().max(120).nullable() }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: existing } = await sb
      .from("daily_puzzles")
      .select("puzzle_date")
      .eq("puzzle_date", data.date)
      .maybeSingle();
    if (existing) {
      await sb
        .from("daily_puzzles")
        .update({ editor_name: data.editorName } as never)
        .eq("puzzle_date", data.date);
    } else {
      await sb
        .from("daily_puzzles")
        .insert({ puzzle_date: data.date, editor_name: data.editorName } as never);
    }
    return { ok: true };
  });

export const adminDeleteDaily = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    await sb.from("daily_puzzles").delete().eq("puzzle_date", data.date);
    return { ok: true };
  });

/** Copy a day's event/quote assignments to a range of future dates (skips days that already have any assignment). */
export const adminCopySchedule = createServerFn({ method: "POST" })
  .inputValidator((data: { from: string; toDates: string[]; overwrite?: boolean }) =>
    z
      .object({
        from: dateSchema,
        toDates: z.array(dateSchema).min(1).max(60),
        overwrite: z.boolean().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: src } = await sb
      .from("daily_puzzles")
      .select("*")
      .eq("puzzle_date", data.from)
      .maybeSingle();
    if (!src) throw new Error("Izvorni dan nima zapisa.");
    let copied = 0,
      skipped = 0;
    for (const d of data.toDates) {
      if (d === data.from) continue;
      const { data: existing } = await sb
        .from("daily_puzzles")
        .select("puzzle_date")
        .eq("puzzle_date", d)
        .maybeSingle();
      if (existing && !data.overwrite) {
        skipped++;
        continue;
      }
      // Event IDs are unique across dates — copy only non-unique fields (quote / editor).
      const payload = {
        puzzle_date: d,
        quote_id: src.quote_id,
        editor_name: (src as { editor_name?: string | null }).editor_name ?? null,
      };
      if (existing)
        await sb
          .from("daily_puzzles")
          .update(payload as never)
          .eq("puzzle_date", d);
      else await sb.from("daily_puzzles").insert(payload as never);
      copied++;
    }
    return { copied, skipped };
  });

/* ============================ EVENTS CRUD ============================ */
const EVENT_TABLES = [
  "povezave_events",
  "casovnica_events",
  "vijuga_events",
  "planinka_events",
] as const;
type EventTable = (typeof EVENT_TABLES)[number];

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

function firstNonEmptyText(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

export interface EventRow {
  id: string;
  created_at?: string;
  updated_at?: string;
  name?: string;
  theme?: string;
  icon?: string;
  groups?: Json;
  items?: Json;
  grid?: string[];
  words?: Json;
  usedOn?: string[];
}

const TABLE_TO_COL: Record<EventTable, string> = {
  povezave_events: "povezave_event_id",
  casovnica_events: "casovnica_event_id",
  vijuga_events: "vijuga_event_id",
  planinka_events: "planinka_event_id",
};

export const adminListEvents = createServerFn({ method: "POST" })
  .inputValidator((data: { table: EventTable; search?: string }) =>
    z
      .object({
        table: z.enum(EVENT_TABLES),
        search: z.string().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<EventRow[]> => {
    await requireAdmin();
    const sb = await adm();
    let q = sb
      .from(data.table as "povezave_events")
      .select("*")
      .limit(500);
    if (data.search) {
      const col =
        data.table === "povezave_events"
          ? "name"
          : data.table === "planinka_events"
            ? "peak"
            : "theme";
      q = q.ilike(col, `%${data.search}%`);
    }
    const { data: rows, error } = await q.order("created_at", { ascending: false });
    if (error) throw error;
    const eventRows = (rows ?? []) as unknown as EventRow[];
    const col = TABLE_TO_COL[data.table];
    const { data: schedRows } = await (
      sb.from("daily_puzzles").select(`puzzle_date, ${col}`) as unknown as {
        not: (
          c: string,
          o: string,
          v: null,
        ) => {
          order: (
            c: string,
            o: { ascending: boolean },
          ) => Promise<{ data: Array<Record<string, unknown>> | null }>;
        };
      }
    )
      .not(col, "is", null)
      .order("puzzle_date", { ascending: true });
    const byId = new Map<string, string[]>();
    for (const r of (schedRows ?? []) as Array<Record<string, unknown>>) {
      const id = r[col] as string | null;
      if (!id) continue;
      const arr = byId.get(id) ?? [];
      arr.push(r.puzzle_date as string);
      byId.set(id, arr);
    }
    return eventRows.map((e) => ({ ...e, usedOn: byId.get(e.id) ?? [] }));
  });

function cleanEventRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v === null || v === undefined || v === "") continue;
    if (k === "created_at" || k === "updated_at") continue;
    out[k] = v;
  }
  return out;
}

export const adminUpsertEvent = createServerFn({ method: "POST" })
  .inputValidator((data: { table: EventTable; row: Record<string, unknown> }) =>
    z
      .object({
        table: z.enum(EVENT_TABLES),
        row: z.record(z.string(), z.unknown()),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const row = cleanEventRow(data.row);
    const hasId = typeof row.id === "string" && (row.id as string).length > 0;
    const query = sb.from(data.table as "povezave_events");
    const { data: out, error } = hasId
      ? await query
          .upsert(row as never, { onConflict: "id" })
          .select("*")
          .maybeSingle()
      : await query
          .insert(row as never)
          .select("*")
          .maybeSingle();
    if (error) throw error;
    return out;
  });

export const adminDeleteEvent = createServerFn({ method: "POST" })
  .inputValidator((data: { table: EventTable; id: string }) =>
    z.object({ table: z.enum(EVENT_TABLES), id: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { error } = await sb
      .from(data.table as "povezave_events")
      .delete()
      .eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const adminBulkImportEvents = createServerFn({ method: "POST" })
  .inputValidator((data: { table: EventTable; rows: Array<Record<string, unknown>> }) =>
    z
      .object({
        table: z.enum(EVENT_TABLES),
        rows: z.array(z.record(z.string(), z.unknown())).min(1).max(1000),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const cleaned = data.rows.map(cleanEventRow);
    const ids: string[] = [];
    // Insert in original order to preserve index alignment for caller.
    for (const row of cleaned) {
      const hasId = typeof row.id === "string" && (row.id as string).length > 0;
      const query = sb.from(data.table as "povezave_events");
      const { data: out, error } = hasId
        ? await query
            .upsert(row as never, { onConflict: "id" })
            .select("id")
            .maybeSingle()
        : await query
            .insert(row as never)
            .select("id")
            .maybeSingle();
      if (error) throw error;
      ids.push((out as { id: string } | null)?.id ?? "");
    }
    return { ok: true, count: ids.length, ids };
  });

/* ============================ QUOTES ============================ */
export const adminListQuotes = createServerFn({ method: "POST" })
  .inputValidator((data: { search?: string }) =>
    z.object({ search: z.string().optional() }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    let q = sb.from("praise_lines").select("*").limit(1000);
    if (data.search) q = q.ilike("text", `%${data.search}%`);
    const { data: rows } = await q.order("created_at", { ascending: false });
    return rows ?? [];
  });

export const adminUpsertQuote = createServerFn({ method: "POST" })
  .inputValidator((data: { row: Record<string, unknown> }) =>
    z.object({ row: z.record(z.string(), z.unknown()) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: out, error } = await sb
      .from("praise_lines")
      .upsert(data.row as never, { onConflict: "id" })
      .select("*")
      .maybeSingle();
    if (error) throw error;
    return out;
  });

export const adminDeleteQuote = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    await sb.from("praise_lines").delete().eq("id", data.id);
    return { ok: true };
  });

export const adminBulkImportQuotes = createServerFn({ method: "POST" })
  .inputValidator((data: { lines: string[] }) =>
    z.object({ lines: z.array(z.string()).min(1).max(2000) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const rows = data.lines.map((t) => ({ text: t, kind: "quote" }));
    const { error, count } = await sb
      .from("praise_lines")
      .insert(rows as never, { count: "exact" });
    if (error) throw error;
    return { ok: true, count: count ?? rows.length };
  });

export const adminAssignQuotes = createServerFn({ method: "POST" })
  .inputValidator((data: { from: string; days: number }) =>
    z
      .object({
        from: dateSchema,
        days: z.number().int().min(1).max(400),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: quotes } = await sb
      .from("praise_lines")
      .select("id")
      .order("created_at", { ascending: true });
    const pool = (quotes ?? []).map((q) => q.id);
    if (pool.length === 0) return { ok: false as const, reason: "no-quotes" };
    const [y, m, d] = data.from.split("-").map(Number);
    const start = Date.UTC(y, m - 1, d);
    let updated = 0;
    for (let i = 0; i < data.days; i++) {
      const dt = new Date(start + i * 24 * 3600 * 1000);
      const dateStr = dt.toISOString().slice(0, 10);
      const doy = Math.floor((dt.getTime() - Date.UTC(dt.getUTCFullYear(), 0, 0)) / 86400000);
      const quoteId = pool[(doy - 1 + pool.length) % pool.length];
      const { data: row } = await sb
        .from("daily_puzzles")
        .select("puzzle_date")
        .eq("puzzle_date", dateStr)
        .maybeSingle();
      if (row) {
        const { error } = await sb
          .from("daily_puzzles")
          .update({ quote_id: quoteId } as never)
          .eq("puzzle_date", dateStr);
        if (!error) updated++;
      } else {
        const { error } = await sb
          .from("daily_puzzles")
          .insert({ puzzle_date: dateStr, quote_id: quoteId } as never);
        if (!error) updated++;
      }
    }
    return { ok: true as const, updated, poolSize: pool.length };
  });

/* ============================ UREDNIŠKE MISLI (365) ============================ */
const mdSchema = z.string().regex(/^\d{2}-\d{2}$/);

export const adminListEditorialNotes = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const sb = await adm();
  const { data } = await sb
    .from("editorial_notes" as "praise_lines")
    .select("*")
    .order("md" as never, { ascending: true });
  return (data ?? []) as unknown as Array<{
    md: string;
    tag: string | null;
    occasion: string;
    note: string;
    theme: string | null;
  }>;
});

export const adminUpsertEditorialNote = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      row: {
        md: string;
        tag?: string | null;
        occasion: string;
        note: string;
        theme?: string | null;
      };
    }) =>
      z
        .object({
          row: z.object({
            md: mdSchema,
            tag: z.string().nullable().optional(),
            occasion: z.string().min(1),
            note: z.string().min(1),
            theme: z.string().nullable().optional(),
          }),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { error } = await sb
      .from("editorial_notes" as "praise_lines")
      .upsert(data.row as never, { onConflict: "md" } as never);
    if (error) throw error;
    return { ok: true };
  });

export const adminDeleteEditorialNote = createServerFn({ method: "POST" })
  .inputValidator((data: { md: string }) => z.object({ md: mdSchema }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { error } = await sb
      .from("editorial_notes" as "praise_lines")
      .delete()
      .eq("md" as never, data.md);
    if (error) throw error;
    return { ok: true };
  });

export const adminBulkImportEditorialNotes = createServerFn({ method: "POST" })
  .inputValidator((data: { rows: Array<Record<string, unknown>> }) =>
    z.object({ rows: z.array(z.record(z.string(), z.unknown())).min(1).max(500) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const normalized: Array<{
      md: string;
      tag: string | null;
      occasion: string;
      note: string;
      theme: string | null;
    }> = [];
    for (const raw of data.rows) {
      const dateVal = String((raw.date ?? raw.md ?? "") as string).trim();
      // accepts "MM-DD" or "YYYY-MM-DD"
      let md = "";
      if (/^\d{2}-\d{2}$/.test(dateVal)) md = dateVal;
      else if (/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) md = dateVal.slice(5);
      else continue;
      const occasion = String((raw.occasion ?? raw.title ?? "") as string).trim();
      const note = String((raw.note ?? raw.text ?? raw.quote ?? "") as string).trim();
      if (!occasion || !note) continue;
      normalized.push({
        md,
        occasion,
        note,
        tag: (raw.tag as string | null | undefined) ?? null,
        theme: (raw.theme as string | null | undefined) ?? null,
      });
    }
    if (normalized.length === 0) return { ok: false as const, count: 0 };
    // chunked upsert to keep payload small
    let count = 0;
    for (let i = 0; i < normalized.length; i += 100) {
      const chunk = normalized.slice(i, i + 100);
      const { error } = await sb
        .from("editorial_notes" as "praise_lines")
        .upsert(chunk as never, { onConflict: "md" } as never);
      if (error) throw error;
      count += chunk.length;
    }
    return { ok: true as const, count };
  });

/* ============================ ODMEV — DAILY SONG ============================ */
export const adminSetDailySong = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      date: string;
      title: string;
      artist: string;
      previewUrl: string;
      artworkUrl?: string | null;
      itunesId?: number | null;
      category: string;
      clipStartMs?: number | null;
    }) =>
      z
        .object({
          date: dateSchema,
          title: z.string().min(1).max(300),
          artist: z.string().min(1).max(300),
          previewUrl: z.string().url(),
          artworkUrl: z.string().url().nullable().optional(),
          itunesId: z.number().int().nullable().optional(),
          category: z.string().min(1).max(200),
          clipStartMs: z.number().int().min(0).max(600000).nullable().optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const row = {
      puzzle_date: data.date,
      title: data.title,
      artist: data.artist,
      preview_url: data.previewUrl,
      artwork_url: data.artworkUrl ?? null,
      itunes_track_id: data.itunesId ?? null,
      category: data.category,
      clip_start_ms: data.clipStartMs ?? 0,
    };

    // Enforce uniqueness of itunes_track_id across dates: move any previous assignment.
    if (data.itunesId != null) {
      const { data: dupes } = await sb
        .from("daily_song" as "praise_lines")
        .select("puzzle_date")
        .eq("itunes_track_id" as never, data.itunesId as never)
        .neq("puzzle_date" as never, data.date as never);
      for (const r of (dupes ?? []) as unknown as Array<{ puzzle_date: string }>) {
        await sb
          .from("daily_song" as "praise_lines")
          .delete()
          .eq("puzzle_date" as never, r.puzzle_date as never);
      }
    }
    const { error } = await sb
      .from("daily_song" as "praise_lines")
      .upsert(row as never, { onConflict: "puzzle_date" } as never);
    if (error) throw error;
    const puzzleId = data.itunesId ? String(data.itunesId) : `date:${data.date}`;
    // Naslov uganke NIKOLI ni naslov pesmi (to je rešitev) — uporabimo namig/kategorijo.
    await assignArchiveNumber({
      game: "odmev",
      puzzleId,
      date: data.date,
      title: (data.category ?? "").trim() || "Odmev",
      theme: null,
    });

    return { ok: true };
  });

export const adminListArchive = createServerFn({ method: "POST" })
  .inputValidator(
    (data: { game?: ArchiveGame; search?: string; limit?: number; offset?: number }) =>
      z
        .object({
          game: z
            .enum([
              "povezave",
              "casovnica",
              "vijuga",
              "planinka",
              "odmev",
              "flux",
              "mini",
              "midi",
              "skandi",
            ])
            .optional(),
          search: z.string().optional(),
          limit: z.number().int().min(1).max(500).optional(),
          offset: z.number().int().min(0).optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    let q = sb
      .from("puzzle_archive_entries" as "praise_lines")
      .select("*", { count: "exact" } as never)
      .order("game_type" as never, { ascending: true })
      .order("puzzle_number" as never, { ascending: false });
    if (data.game) q = q.eq("game_type" as never, data.game);
    if (data.search) q = q.or(`title.ilike.%${data.search}%,theme.ilike.%${data.search}%` as never);
    const limit = data.limit ?? 100;
    const offset = data.offset ?? 0;
    q = q.range(offset, offset + limit - 1);
    const { data: rows, count } = await q;
    type ArchiveRow = {
      id: string;
      game_type: string;
      puzzle_id: string;
      puzzle_number: number;
      publication_date: string | null;
      status: string;
      title: string | null;
      theme: string | null;
      first_published_at: string | null;
      created_at: string;
      updated_at: string;
    };
    const list = (rows ?? []) as unknown as ArchiveRow[];

    // Fallback: derive missing title/theme straight from each game's source record.
    const missing = list.filter((r) => !r.title && !r.theme);
    if (missing.length > 0) {
      const byGame = new Map<string, string[]>();
      for (const r of missing) {
        const arr = byGame.get(r.game_type) ?? [];
        arr.push(r.puzzle_id);
        byGame.set(r.game_type, arr);
      }
      const SRC: Record<string, { table: string; key: string; title: string; theme: string }> = {
        povezave: { table: "povezave_events", key: "id", title: "name", theme: "name" },
        casovnica: { table: "casovnica_events", key: "id", title: "theme", theme: "theme" },
        vijuga: { table: "vijuga_events", key: "id", title: "theme", theme: "theme" },
        planinka: { table: "planinka_events", key: "id", title: "name", theme: "peak" },
        odmev: { table: "daily_song", key: "itunes_track_id", title: "title", theme: "artist" },
        mini: { table: "crossword_puzzles", key: "id", title: "title", theme: "variant" },
        midi: { table: "crossword_puzzles", key: "id", title: "title", theme: "variant" },
        skandi: { table: "crossword_puzzles", key: "id", title: "title", theme: "variant" },
      };
      for (const [game, ids] of byGame) {
        const src = SRC[game];
        if (!src) continue;
        const { data: srcRows } = await sb
          .from(src.table as "praise_lines")
          .select(`${src.key}, ${src.title}, ${src.theme}` as never)
          .in(src.key as never, ids as never);
        const map = new Map<string, Record<string, unknown>>();
        for (const s of (srcRows ?? []) as unknown as Array<Record<string, unknown>>) {
          map.set(String(s[src.key]), s);
        }
        for (const r of list) {
          if (r.game_type !== game || r.title || r.theme) continue;
          const s = map.get(String(r.puzzle_id));
          if (!s) continue;
          r.title = (s[src.title] as string | null) ?? null;
          r.theme = (s[src.theme] as string | null) ?? null;
        }
      }
    }
    return { rows: list, total: count ?? 0 };
  });

export const adminGetDailySong = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { data: row } = await sb
      .from("daily_song" as "praise_lines")
      .select("*")
      .eq("puzzle_date" as never, data.date)
      .maybeSingle();
    return row as unknown as null | {
      puzzle_date: string;
      title: string;
      artist: string;
      preview_url: string;
      artwork_url: string | null;
      itunes_track_id: number | null;
      category: string;
      clip_start_ms: number | null;
    };
  });

export const adminSetSongClipStart = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string; clipStartMs: number }) =>
    z.object({ date: dateSchema, clipStartMs: z.number().int().min(0).max(600000) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { error } = await sb
      .from("daily_song" as "praise_lines")
      .update({ clip_start_ms: data.clipStartMs } as never)
      .eq("puzzle_date" as never, data.date as never);
    if (error) throw error;
    return { ok: true };
  });

export const adminDeleteDailySong = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    await sb
      .from("daily_song" as "praise_lines")
      .delete()
      .eq("puzzle_date" as never, data.date);
    return { ok: true };
  });

/** Audit the schedule for any event ID that appears on more than one date. */
export const adminAuditSchedule = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const sb = await adm();
  const { data: rows } = await sb
    .from("daily_puzzles")
    .select(
      "puzzle_date, povezave_event_id, casovnica_event_id, vijuga_event_id, planinka_event_id",
    )
    .limit(10000);
  type Game = "povezave" | "casovnica" | "vijuga" | "planinka";
  const COL: Record<Game, string> = {
    povezave: "povezave_event_id",
    casovnica: "casovnica_event_id",
    vijuga: "vijuga_event_id",
    planinka: "planinka_event_id",
  };
  const seen: Record<Game, Map<string, string[]>> = {
    povezave: new Map(),
    casovnica: new Map(),
    vijuga: new Map(),
    planinka: new Map(),
  };
  for (const r of (rows ?? []) as Array<Record<string, unknown>>) {
    const d = r.puzzle_date as string;
    for (const g of Object.keys(COL) as Game[]) {
      const v = r[COL[g]] as string | null | undefined;
      if (!v) continue;
      const arr = seen[g].get(v) ?? [];
      arr.push(d);
      seen[g].set(v, arr);
    }
  }
  const violations: Array<{ game: Game; eventId: string; dates: string[] }> = [];
  for (const g of Object.keys(seen) as Game[]) {
    for (const [eventId, dates] of seen[g]) {
      if (dates.length > 1) violations.push({ game: g, eventId, dates: dates.sort() });
    }
  }
  // Odmev via daily_song
  const { data: songs } = await sb
    .from("daily_song" as "praise_lines")
    .select("puzzle_date, itunes_track_id")
    .limit(10000);
  const songSeen = new Map<string, string[]>();
  for (const r of (songs ?? []) as unknown as Array<{
    puzzle_date: string;
    itunes_track_id: number | null;
  }>) {
    if (!r.itunes_track_id) continue;
    const key = String(r.itunes_track_id);
    const arr = songSeen.get(key) ?? [];
    arr.push(r.puzzle_date);
    songSeen.set(key, arr);
  }
  const odmevViolations: Array<{ game: "odmev"; eventId: string; dates: string[] }> = [];
  for (const [eventId, dates] of songSeen) {
    if (dates.length > 1) odmevViolations.push({ game: "odmev", eventId, dates: dates.sort() });
  }
  return { violations: [...violations, ...odmevViolations] };
});

/* ============================ PLANINKA — MESEČNI PLANER ============================ */

/** Vrne dneve izbranega meseca z dodeljenim Planinka eventom (ime vrha + težavnost). */
export const adminPlaninkaMonth = createServerFn({ method: "POST" })
  .inputValidator((data: { month: string }) =>
    z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const [y, m] = data.month.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const dates: string[] = [];
    for (let d = 1; d <= last; d++) {
      dates.push(`${data.month}-${String(d).padStart(2, "0")}`);
    }
    const { data: rows } = await sb
      .from("daily_puzzles")
      .select("puzzle_date, planinka_event_id")
      .gte("puzzle_date", dates[0])
      .lte("puzzle_date", dates[dates.length - 1]);
    const byDate = new Map<string, string | null>();
    for (const r of (rows ?? []) as unknown as Array<{
      puzzle_date: string;
      planinka_event_id: string | null;
    }>) {
      byDate.set(r.puzzle_date, r.planinka_event_id);
    }
    const ids = [...byDate.values()].filter((v): v is string => Boolean(v));
    const evById = new Map<string, { peak: string | null; difficulty: number | null }>();
    if (ids.length) {
      const { data: evs } = await sb
        .from("planinka_events" as "povezave_events")
        .select("id, peak, difficulty")
        .in("id", ids);
      for (const e of (evs ?? []) as unknown as Array<{
        id: string;
        peak: string | null;
        difficulty: number | null;
      }>) {
        evById.set(e.id, { peak: e.peak, difficulty: e.difficulty });
      }
    }
    return dates.map((date) => {
      const id = byDate.get(date) ?? null;
      const ev = id ? evById.get(id) : undefined;
      return {
        date,
        eventId: id,
        peak: ev?.peak ?? null,
        difficulty: ev?.difficulty ?? null,
      };
    });
  });

/** Ustvari in dodeli Planinka uganke za cel mesec (en event na dan). */
export const adminGeneratePlaninkaMonth = createServerFn({ method: "POST" })
  .inputValidator((data: { month: string; difficulty?: number | null; overwrite?: boolean }) =>
    z
      .object({
        month: z.string().regex(/^\d{4}-\d{2}$/),
        difficulty: z.number().int().min(1).max(5).nullable().optional(),
        overwrite: z.boolean().optional().default(false),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { PEAK_CATALOG } = await import("@/lib/planinka-peaks");
    const peaks = Object.keys(PEAK_CATALOG).sort();
    const [y, m] = data.month.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();

    // Vzorec težavnosti po dnevu tedna (pon → ned), če ni izbrana fiksna.
    const byWeekday = [2, 2, 3, 3, 4, 4, 3];

    const { data: rows } = await sb
      .from("daily_puzzles")
      .select("puzzle_date, planinka_event_id")
      .gte("puzzle_date", `${data.month}-01`)
      .lte("puzzle_date", `${data.month}-${String(last).padStart(2, "0")}`);
    const existing = new Map<string, string | null>();
    for (const r of (rows ?? []) as unknown as Array<{
      puzzle_date: string;
      planinka_event_id: string | null;
    }>) {
      existing.set(r.puzzle_date, r.planinka_event_id);
    }

    let created = 0;
    let skipped = 0;
    for (let d = 1; d <= last; d++) {
      const date = `${data.month}-${String(d).padStart(2, "0")}`;
      const has = existing.get(date);
      if (has && !data.overwrite) {
        skipped++;
        continue;
      }

      const dow = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = pon
      const difficulty = data.difficulty ?? byWeekday[dow];
      const peak = peaks[(d - 1 + (y + m) * 7) % peaks.length];

      const { data: ev, error: evErr } = await sb
        .from("planinka_events" as "povezave_events")
        .insert({ peak, name: peak, difficulty, size: 7, checkpoints: [], solution: [] } as never)
        .select("id")
        .maybeSingle();
      if (evErr) throw evErr;
      const eventId = (ev as { id: string } | null)?.id;
      if (!eventId) continue;

      if (existing.has(date)) {
        const { error } = await sb
          .from("daily_puzzles")
          .update({ planinka_event_id: eventId } as never)
          .eq("puzzle_date", date);
        if (error) throw error;
      } else {
        const { error } = await sb
          .from("daily_puzzles")
          .insert({ puzzle_date: date, planinka_event_id: eventId } as never);
        if (error) throw error;
        existing.set(date, eventId);
      }
      await assignArchiveNumber({ game: "planinka", puzzleId: eventId, date, title: peak });
      created++;
    }
    return { ok: true, created, skipped };
  });

/** Hitro urejanje enega dneva: ime vrha in/ali težavnost. */
export const adminUpdatePlaninkaDay = createServerFn({ method: "POST" })
  .inputValidator((data: { eventId: string; peak?: string; difficulty?: number }) =>
    z
      .object({
        eventId: z.string().uuid(),
        peak: z.string().min(1).max(80).optional(),
        difficulty: z.number().int().min(1).max(5).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const patch: Record<string, unknown> = {};
    if (data.peak !== undefined) {
      patch.peak = data.peak.trim();
      patch.name = data.peak.trim();
    }
    if (data.difficulty !== undefined) patch.difficulty = data.difficulty;
    if (Object.keys(patch).length === 0) return { ok: true };
    const { error } = await sb
      .from("planinka_events" as "povezave_events")
      .update(patch as never)
      .eq("id", data.eventId);
    if (error) throw error;
    return { ok: true };
  });

/* ============================ E-POŠTA (Resend) ============================ */
/** Testno sporočilo prek povezave Resend Top5ob5. Samo admin. */
export const adminSendTestEmail = createServerFn({ method: "POST" })
  .inputValidator((data: { to: string }) =>
    z.object({ to: z.string().email().max(200) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const { sendEmail } = await import("@/lib/email.server");
    const { internalEmail } = await import("@/lib/email-templates.server");
    const tpl = internalEmail({
      subject: "Top5ob5 – Resend deluje",
      eyebrow: "Preizkus pošiljanja",
      title: "Resend deluje",
      lead: "Testno sporočilo je bilo uspešno poslano prek strežniške povezave Resend.",
      rows: [
        ["Pošiljatelj", "Top5ob5 <noreply@5ob5.si>"],
        ["Odgovori", "info@5ob5.si"],
      ],
    });
    const result = await sendEmail({
      to: data.to,
      subject: tpl.subject,
      text: tpl.text,
      html: tpl.html,
    });
    if (!result.ok) throw new Error(result.error);
    return { ok: true, id: result.id };
  });

/* --------------------------------- E-pošta --------------------------------- */

/** Admin: pošlji marketinško obvestilo vsem s privolitvijo (ali testno enemu naslovu). */
export const adminSendCampaign = createServerFn({ method: "POST" })
  .inputValidator((data: { subject: string; body: string; testTo?: string | null }) =>
    z
      .object({
        subject: z.string().trim().min(3).max(150),
        body: z.string().trim().min(10).max(20000),
        testTo: z.string().email().max(200).nullish(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const { sendMarketingCampaign } = await import("@/lib/account-email.server");
    return sendMarketingCampaign({
      subject: data.subject,
      body: data.body,
      testTo: data.testTo ?? null,
    });
  });

/** Admin: takoj izvedi en prehod razporejevalnika (pošlje le, kar je ta hip na vrsti). */
export const adminSendReminders = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  const { runScheduledNotifications } = await import("@/lib/notify/run.server");
  const r = await runScheduledNotifications();
  return { sent: r.sent, skipped: Math.max(0, r.candidates - r.sent - r.failed), failed: r.failed };
});

/** Admin: pošlji primere vseh e-mailov Top5ob5 na izbran naslov (za pregled videza). */
export const adminSendEmailSamples = createServerFn({ method: "POST" })
  .inputValidator((data: { to: string }) =>
    z.object({ to: z.string().email().max(200) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const { sendEmail } = await import("@/lib/email.server");
    const { emailSamples } = await import("@/lib/email/samples");
    const { getPuzzleDate } = await import("@/lib/time");
    let sent = 0;
    let failed = 0;
    for (const s of emailSamples(getPuzzleDate())) {
      const r = await sendEmail({
        to: data.to,
        subject: `[Primer] ${s.subject}`,
        html: s.html,
        text: s.text,
        kind: "primer",
      });
      if (r.ok) sent++;
      else failed++;
      // Resend dovoli nekaj zahtev na sekundo.
      await new Promise((res) => setTimeout(res, 600));
    }
    return { sent, failed };
  });

/** Admin: opomniki — naročnine, poslano, kliki in predogled, komu bi poslali zdaj. */
export const adminNotifyOverview = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { runScheduledNotifications } = await import("@/lib/notify/run.server");
  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  const [{ count: subs }, { data: log }, preview] = await Promise.all([
    supabaseAdmin
      .from("push_subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("enabled", true),
    supabaseAdmin
      .from("notification_log")
      .select("channel, kind, status, clicked_at")
      .gte("created_at", since)
      .neq("kind", "test")
      .limit(5000),
    runScheduledNotifications({ dryRun: true }),
  ]);
  const byKind: Record<string, { sent: number; clicked: number; failed: number }> = {};
  for (const r of log ?? []) {
    const k = (byKind[r.kind] ??= { sent: 0, clicked: 0, failed: 0 });
    if (r.status === "sent") k.sent++;
    else k.failed++;
    if (r.clicked_at) k.clicked++;
  }
  return {
    subscriptions: subs ?? 0,
    byKind,
    preview: {
      day: preview.day,
      minute: preview.minute,
      candidates: preview.candidates,
      decisions: preview.decisions.length,
    },
  };
});

/** Admin: statistika naročnikov + dnevnik poslanih sporočil. */
export const adminEmailOverview = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  const { emailAudienceStats, recentEmailLog } = await import("@/lib/account-email.server");
  const [audience, log] = await Promise.all([emailAudienceStats(), recentEmailLog(150)]);
  return { audience, log };
});

/** Admin: URL za zunanji urnik (dnevni opomniki ob 8:00). Vsebuje skrivnost — samo za admina. */
export const adminReminderCronUrl = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  const secret = process.env.CRON_SECRET;
  if (!secret) throw new Error("CRON_SECRET ni nastavljen");
  return {
    url: `https://5ob5.si/api/public/opomniki?secret=${encodeURIComponent(secret)}`,
    method: "POST" as const,
  };
});

/** Admin: seznam vseh kontaktov na mailing listi. */
export const adminListContacts = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  const { listEmailContacts } = await import("@/lib/account-email.server");
  return { contacts: await listEmailContacts() };
});

/** Admin: ročno dodaj (ali posodobi) kontakt na mailing listi. */
export const adminAddContact = createServerFn({ method: "POST" })
  .inputValidator((data: { email: string; marketing: boolean; reminders: boolean }) =>
    z
      .object({
        email: z.string().trim().email().max(200),
        marketing: z.boolean(),
        reminders: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const { addEmailContact } = await import("@/lib/account-email.server");
    return addEmailContact({
      email: data.email,
      marketing: data.marketing,
      reminders: data.reminders,
    });
  });

/** Admin: posodobi privolitve kontakta. */
export const adminUpdateContact = createServerFn({ method: "POST" })
  .inputValidator((data: { userId: string; marketing: boolean; reminders: boolean }) =>
    z
      .object({ userId: z.string().uuid(), marketing: z.boolean(), reminders: z.boolean() })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const { setEmailContactOptIns } = await import("@/lib/account-email.server");
    return setEmailContactOptIns(data);
  });

/** Admin: odstrani kontakt z mailing liste. */
export const adminDeleteContact = createServerFn({ method: "POST" })
  .inputValidator((data: { userId: string }) => z.object({ userId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { deleteEmailContact } = await import("@/lib/account-email.server");
    return deleteEmailContact(data.userId);
  });

/* ------------------------- E-poštne kampanje (seznam, predogled, urnik) ------------------------- */

/** Admin: predogled sporočila + število prejemnikov po seznamih + zgodovina/urnik kampanj. */
export const adminCampaignOverview = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  const { audienceCounts, listCampaigns } = await import("@/lib/campaigns.server");
  const [counts, campaigns] = await Promise.all([audienceCounts(), listCampaigns(60)]);
  return { counts, campaigns };
});

/** Admin: izriši predogled kampanje (HTML, kot ga vidi prejemnik). */
export const adminPreviewCampaign = createServerFn({ method: "POST" })
  .inputValidator((data: { subject: string; body: string }) =>
    z
      .object({
        subject: z.string().trim().min(1).max(150),
        body: z.string().trim().min(1).max(20000),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const { renderCampaignPreview } = await import("@/lib/campaigns.server");
    return renderCampaignPreview(data);
  });

/** Admin: testno sporočilo kampanje na en naslov. */
export const adminTestCampaign = createServerFn({ method: "POST" })
  .inputValidator((data: { subject: string; body: string; to: string }) =>
    z
      .object({
        subject: z.string().trim().min(3).max(150),
        body: z.string().trim().min(10).max(20000),
        to: z.string().trim().email().max(200),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const { sendCampaignTest } = await import("@/lib/campaigns.server");
    return sendCampaignTest(data);
  });

/** Admin: pošlji kampanjo takoj izbranemu seznamu. */
export const adminSendCampaignNow = createServerFn({ method: "POST" })
  .inputValidator(
    (data: { subject: string; body: string; audience: "marketing" | "opomniki" | "vsi" }) =>
      z
        .object({
          subject: z.string().trim().min(3).max(150),
          body: z.string().trim().min(10).max(20000),
          audience: z.enum(["marketing", "opomniki", "vsi"]),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const { sendCampaignNow } = await import("@/lib/campaigns.server");
    return sendCampaignNow(data);
  });

/** Admin: načrtuj kampanjo na določen datum in uro (ISO). */
export const adminScheduleCampaign = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      subject: string;
      body: string;
      audience: "marketing" | "opomniki" | "vsi";
      scheduledAt: string;
    }) =>
      z
        .object({
          subject: z.string().trim().min(3).max(150),
          body: z.string().trim().min(10).max(20000),
          audience: z.enum(["marketing", "opomniki", "vsi"]),
          scheduledAt: z.string().datetime(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const { scheduleCampaign } = await import("@/lib/campaigns.server");
    return scheduleCampaign(data);
  });

/** Admin: prekliči načrtovano kampanjo. */
export const adminCancelCampaign = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { cancelCampaign } = await import("@/lib/campaigns.server");
    return cancelCampaign(data.id);
  });

/** Admin: takoj obdelaj načrtovane kampanje, ki so zapadle. */
export const adminDispatchCampaigns = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  const { dispatchDueCampaigns } = await import("@/lib/campaigns.server");
  return dispatchDueCampaigns();
});

/** Admin: URL za zunanji urnik načrtovanih kampanj (npr. vsakih 15 minut). */
export const adminCampaignCronUrl = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  const secret = process.env.CRON_SECRET;
  if (!secret) throw new Error("CRON_SECRET ni nastavljen");
  return {
    url: `https://5ob5.si/api/public/kampanje?secret=${encodeURIComponent(secret)}`,
    method: "POST" as const,
  };
});

/* ============================ PREKLOP — MESEČNI PLANER ============================ */

/** Dnevi meseca z dodeljeno Preklop ploščo (velikost + težavnost). */
export const adminFluxMonth = createServerFn({ method: "POST" })
  .inputValidator((data: { month: string }) =>
    z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const [y, m] = data.month.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const from = `${data.month}-01`;
    const to = `${data.month}-${String(last).padStart(2, "0")}`;
    const { data: rows } = await sb
      .from("daily_puzzles")
      .select("puzzle_date, flux_board_id")
      .gte("puzzle_date", from)
      .lte("puzzle_date", to);
    const byDate = new Map<string, string | null>();
    for (const r of (rows ?? []) as unknown as Array<{
      puzzle_date: string;
      flux_board_id: string | null;
    }>) {
      byDate.set(r.puzzle_date, r.flux_board_id);
    }
    const ids = [...byDate.values()].filter((v): v is string => Boolean(v));
    const boards = new Map<string, { size: number; difficulty: number }>();
    if (ids.length) {
      const { data: bs } = await sb
        .from("flux_boards" as "povezave_events")
        .select("id, size, difficulty")
        .in("id", ids);
      for (const b of (bs ?? []) as unknown as Array<{
        id: string;
        size: number;
        difficulty: number;
      }>) {
        boards.set(b.id, { size: b.size, difficulty: b.difficulty });
      }
    }
    const days: Array<{
      date: string;
      boardId: string | null;
      size: number | null;
      difficulty: number | null;
    }> = [];
    for (let d = 1; d <= last; d++) {
      const date = `${data.month}-${String(d).padStart(2, "0")}`;
      const id = byDate.get(date) ?? null;
      const b = id ? boards.get(id) : undefined;
      days.push({ date, boardId: id, size: b?.size ?? null, difficulty: b?.difficulty ?? null });
    }
    return days;
  });

/** Ustvari in dodeli Preklop uganke za cel mesec. */
export const adminGenerateFluxMonth = createServerFn({ method: "POST" })
  .inputValidator((data: { month: string; difficulty?: number | null; overwrite?: boolean }) =>
    z
      .object({
        month: z.string().regex(/^\d{4}-\d{2}$/),
        difficulty: z.number().int().min(1).max(5).nullable().optional(),
        overwrite: z.boolean().optional().default(false),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { generateFluxBoard } = await import("./generators");
    const [y, m] = data.month.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const byWeekday = [2, 2, 3, 3, 4, 4, 3]; // pon → ned

    const { data: rows } = await sb
      .from("daily_puzzles")
      .select("puzzle_date, flux_board_id")
      .gte("puzzle_date", `${data.month}-01`)
      .lte("puzzle_date", `${data.month}-${String(last).padStart(2, "0")}`);
    const existing = new Map<string, string | null>();
    for (const r of (rows ?? []) as unknown as Array<{
      puzzle_date: string;
      flux_board_id: string | null;
    }>) {
      existing.set(r.puzzle_date, r.flux_board_id);
    }

    let created = 0;
    let skipped = 0;
    for (let d = 1; d <= last; d++) {
      const date = `${data.month}-${String(d).padStart(2, "0")}`;
      if (existing.get(date) && !data.overwrite) {
        skipped++;
        continue;
      }
      const dow = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
      const difficulty = data.difficulty ?? byWeekday[dow];
      const board = generateFluxBoard(date, difficulty);

      const { data: ins, error: insErr } = await sb
        .from("flux_boards" as "povezave_events")
        .insert({ size: board.size, initial: board.initial, difficulty: board.difficulty } as never)
        .select("id")
        .maybeSingle();
      if (insErr) throw insErr;
      const boardId = (ins as { id: string } | null)?.id;
      if (!boardId) continue;

      if (existing.has(date)) {
        const { error } = await sb
          .from("daily_puzzles")
          .update({ flux_board_id: boardId } as never)
          .eq("puzzle_date", date);
        if (error) throw error;
      } else {
        const { error } = await sb
          .from("daily_puzzles")
          .insert({ puzzle_date: date, flux_board_id: boardId } as never);
        if (error) throw error;
      }
      existing.set(date, boardId);
      await assignArchiveNumber({
        game: "flux",
        puzzleId: boardId,
        date,
        title: `Preklop ${board.size}×${board.size}`,
        theme: `težavnost ${board.difficulty}`,
      });
      created++;
    }
    return { ok: true, created, skipped };
  });

/** Sprememba težavnosti Planinke za izbrani datum — event se posodobi ali ustvari. */
export const adminSetPlaninkaDayDifficulty = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string; difficulty: number }) =>
    z.object({ date: dateSchema, difficulty: z.number().int().min(1).max(5) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { PEAK_CATALOG } = await import("@/lib/planinka-peaks");
    const peaks = Object.keys(PEAK_CATALOG).sort();

    const { data: row } = await sb
      .from("daily_puzzles")
      .select("puzzle_date, planinka_event_id")
      .eq("puzzle_date", data.date)
      .maybeSingle();
    const eventId =
      (row as unknown as { planinka_event_id?: string | null } | null)?.planinka_event_id ?? null;

    if (eventId) {
      const { error } = await sb
        .from("planinka_events" as "povezave_events")
        .update({ difficulty: data.difficulty } as never)
        .eq("id", eventId);
      if (error) throw error;
      return { ok: true, eventId };
    }

    const day = Number(data.date.slice(8, 10));
    const peak = peaks[(day * 7) % peaks.length];
    const { data: ins, error: insErr } = await sb
      .from("planinka_events" as "povezave_events")
      .insert({
        peak,
        name: peak,
        difficulty: data.difficulty,
        size: 7,
        checkpoints: [],
        solution: [],
      } as never)
      .select("id")
      .maybeSingle();
    if (insErr) throw insErr;
    const newId = (ins as { id: string } | null)?.id;
    if (!newId) throw new Error("Planinke ni bilo mogoče ustvariti.");
    if (row) {
      const { error } = await sb
        .from("daily_puzzles")
        .update({ planinka_event_id: newId } as never)
        .eq("puzzle_date", data.date);
      if (error) throw error;
    } else {
      const { error } = await sb
        .from("daily_puzzles")
        .insert({ puzzle_date: data.date, planinka_event_id: newId } as never);
      if (error) throw error;
    }
    await assignArchiveNumber({ game: "planinka", puzzleId: newId, date: data.date, title: peak });
    return { ok: true, eventId: newId };
  });

/** Sprememba težavnosti enega dneva — plošča se ponovno generira. */
export const adminUpdateFluxDay = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string; difficulty: number }) =>
    z.object({ date: dateSchema, difficulty: z.number().int().min(1).max(5) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const { generateFluxBoard } = await import("./generators");
    const board = generateFluxBoard(`${data.date}:${data.difficulty}`, data.difficulty);

    const { data: row } = await sb
      .from("daily_puzzles")
      .select("puzzle_date, flux_board_id")
      .eq("puzzle_date", data.date)
      .maybeSingle();
    const boardId =
      (row as unknown as { flux_board_id?: string | null } | null)?.flux_board_id ?? null;

    if (boardId) {
      const { error } = await sb
        .from("flux_boards" as "povezave_events")
        .update({ size: board.size, initial: board.initial, difficulty: board.difficulty } as never)
        .eq("id", boardId);
      if (error) throw error;
      await assignArchiveNumber({
        game: "flux",
        puzzleId: boardId,
        date: data.date,
        title: `Preklop ${board.size}×${board.size}`,
        theme: `težavnost ${board.difficulty}`,
      });
      return { ok: true, boardId };
    }

    const { data: ins, error: insErr } = await sb
      .from("flux_boards" as "povezave_events")
      .insert({ size: board.size, initial: board.initial, difficulty: board.difficulty } as never)
      .select("id")
      .maybeSingle();
    if (insErr) throw insErr;
    const newId = (ins as { id: string } | null)?.id;
    if (!newId) throw new Error("Plošče ni bilo mogoče ustvariti.");
    if (row) {
      const { error } = await sb
        .from("daily_puzzles")
        .update({ flux_board_id: newId } as never)
        .eq("puzzle_date", data.date);
      if (error) throw error;
    } else {
      const { error } = await sb
        .from("daily_puzzles")
        .insert({ puzzle_date: data.date, flux_board_id: newId } as never);
      if (error) throw error;
    }
    await assignArchiveNumber({
      game: "flux",
      puzzleId: newId,
      date: data.date,
      title: `Preklop ${board.size}×${board.size}`,
      theme: `težavnost ${board.difficulty}`,
    });
    return { ok: true, boardId: newId };
  });

/* ============================ SLIKA DNEVA ============================ */
export const adminListDailyVisuals = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const { listDailyVisuals } = await import("./visuals.server");
  return listDailyVisuals();
});

export const adminSaveDailyVisual = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      date: string;
      dataUrl?: string | null;
      alt?: string | null;
      caption?: string | null;
      occasion?: string | null;
    }) =>
      z
        .object({
          date: dateSchema,
          dataUrl: z.string().max(9_000_000).nullable().optional(),
          alt: z.string().max(300).nullable().optional(),
          caption: z.string().max(300).nullable().optional(),
          occasion: z.string().max(120).nullable().optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const { saveDailyVisual } = await import("./visuals.server");
    return saveDailyVisual(data);
  });

export const adminDeleteDailyVisual = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { deleteDailyVisual } = await import("./visuals.server");
    return deleteDailyVisual(data.date);
  });

/* ── Sporočila igralcev (prijave napak, povratne informacije) ───────────── */

export type UserMessageRow = {
  id: string;
  kind: string;
  message: string;
  reply_email: string | null;
  game_key: string | null;
  edition_date: string | null;
  puzzle_number: number | null;
  page_path: string | null;
  user_agent: string | null;
  status: string;
  admin_note: string | null;
  reply_body: string | null;
  replied_at: string | null;
  created_at: string;
};

export const adminListMessages = createServerFn({ method: "POST" })
  .inputValidator((data: { status?: "open" | "resolved" | "all" }) =>
    z.object({ status: z.enum(["open", "resolved", "all"]).default("open") }).parse(data ?? {}),
  )
  .handler(async ({ data }): Promise<{ rows: UserMessageRow[]; openCount: number }> => {
    await requireAdmin();
    const sb = await adm();
    let q = sb
      .from("user_messages" as "praise_lines")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300);
    if (data.status !== "all") q = q.eq("status" as never, data.status as never);
    const { data: rows, error } = await q;
    if (error) throw error;
    const { count } = await sb
      .from("user_messages" as "praise_lines")
      .select("id", { count: "exact", head: true })
      .eq("status" as never, "open" as never);
    return { rows: (rows ?? []) as unknown as UserMessageRow[], openCount: count ?? 0 };
  });

export const adminUpdateMessage = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; status?: "open" | "resolved"; adminNote?: string | null }) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["open", "resolved"]).optional(),
        adminNote: z.string().max(4000).nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const patch: Record<string, unknown> = {};
    if (data.status) patch["status"] = data.status;
    if (data.adminNote !== undefined) patch["admin_note"] = data.adminNote;
    const { error } = await sb
      .from("user_messages" as "praise_lines")
      .update(patch as never)
      .eq("id" as never, data.id as never);
    if (error) throw error;
    return { ok: true };
  });

export const adminReplyMessage = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; body: string }) =>
    z.object({ id: z.string().uuid(), body: z.string().trim().min(2).max(6000) }).parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    await requireAdmin();
    const sb = await adm();
    const { data: row, error } = await sb
      .from("user_messages" as "praise_lines")
      .select("*")
      .eq("id" as never, data.id as never)
      .single();
    if (error) throw error;
    const msg = row as unknown as UserMessageRow;
    if (!msg.reply_email) return { ok: false, error: "Igralec ni pustil e-naslova." };

    const { sendEmail } = await import("@/lib/email.server");
    const { editorReplyEmail } = await import("@/lib/email-templates.server");
    const tpl = editorReplyEmail({ reply: data.body, original: msg.message });
    const res = await sendEmail({
      to: msg.reply_email,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      kind: "odgovor",
    });
    if (!res.ok) return { ok: false, error: res.error };

    await sb
      .from("user_messages" as "praise_lines")
      .update({
        reply_body: data.body,
        replied_at: new Date().toISOString(),
        status: "resolved",
      } as never)
      .eq("id" as never, data.id as never);
    return { ok: true };
  });

/** Uredniško ime uganke za nazaj: shrani v arhiv in, kjer je mogoče, v izvorni zapis. */
export const adminSetArchiveTitle = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; title: string }) =>
    z.object({ id: z.string().uuid(), title: z.string().max(160) }).parse(data),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const sb = await adm();
    const title = data.title.trim();
    const { data: row } = await sb
      .from("puzzle_archive_entries" as "praise_lines")
      .select("*")
      .eq("id" as never, data.id as never)
      .maybeSingle();
    const entry = row as unknown as { game_type: string; puzzle_id: string } | null;
    if (!entry) throw new Error("Zapisa ni.");

    await sb
      .from("puzzle_archive_entries" as "praise_lines")
      .update({ title: title || null } as never)
      .eq("id" as never, data.id as never);

    const SRC: Record<string, { table: string; key: string; column: string }> = {
      povezave: { table: "povezave_events", key: "id", column: "name" },
      casovnica: { table: "casovnica_events", key: "id", column: "theme" },
      vijuga: { table: "vijuga_events", key: "id", column: "theme" },
      planinka: { table: "planinka_events", key: "id", column: "name" },
      mini: { table: "crossword_puzzles", key: "id", column: "title" },
      midi: { table: "crossword_puzzles", key: "id", column: "title" },
      skandi: { table: "crossword_puzzles", key: "id", column: "title" },
    };
    const src = SRC[entry.game_type];
    if (src && title) {
      await sb
        .from(src.table as "praise_lines")
        .update({ [src.column]: title } as never)
        .eq(src.key as never, entry.puzzle_id as never);
    }
    return { ok: true };
  });

/** Admin: naprave z vklopljenimi obvestili (za poskusna obvestila). */
export const adminListPushDevices = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: subs } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, player_id, user_agent, created_at, last_sent_at, failures, endpoint")
    .eq("enabled", true)
    .order("created_at", { ascending: false })
    .limit(500);
  const ids = [...new Set((subs ?? []).map((s) => s.player_id))];
  const { data: players } = ids.length
    ? await supabaseAdmin.from("players").select("id, nickname").in("id", ids)
    : { data: [] as Array<{ id: string; nickname: string | null }> };
  const nick = new Map((players ?? []).map((p) => [p.id, p.nickname]));
  const device = (ua: string | null, endpoint: string) => {
    const u = ua ?? "";
    const os = /iPhone|iPad/.test(u)
      ? "iPhone"
      : /Android/.test(u)
        ? "Android"
        : /Mac/.test(u)
          ? "Mac"
          : /Windows/.test(u)
            ? "Windows"
            : "Naprava";
    const br = /apple\.com/.test(endpoint)
      ? "Safari"
      : /mozilla/.test(endpoint)
        ? "Firefox"
        : /windows/.test(endpoint)
          ? "Edge"
          : "Chrome";
    return `${os} · ${br}`;
  };
  return (subs ?? []).map((s) => ({
    id: s.id,
    nickname: nick.get(s.player_id) ?? null,
    playerId: s.player_id,
    device: device(s.user_agent, s.endpoint),
    createdAt: s.created_at,
    lastSentAt: s.last_sent_at,
    failures: s.failures,
  }));
});

/** Admin: pošlji poskusno obvestilo izbranim napravam ali vsem. Ne šteje v dnevno omejitev. */
export const adminSendTestPush = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        ids: z.array(z.string().uuid()).max(500).optional(),
        all: z.boolean().optional(),
        title: z.string().trim().min(1).max(60).optional(),
        body: z.string().trim().min(1).max(160).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    if (!data.all && !data.ids?.length) throw new Error("Izberi vsaj eno napravo.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendWebPush } = await import("@/lib/notify/webpush");
    const { getVapidKeys, VAPID_SUBJECT } = await import("@/lib/notify/vapid.server");
    const { TEST_COPY } = await import("@/lib/notify/copy");
    const { getPuzzleDate } = await import("@/lib/time");
    let q = supabaseAdmin
      .from("push_subscriptions")
      .select("id, player_id, endpoint, p256dh, auth")
      .eq("enabled", true);
    if (!data.all) q = q.in("id", data.ids ?? []);
    const { data: subs } = await q.limit(500);
    const keys = await getVapidKeys();
    const day = getPuzzleDate();
    const title = data.title ?? TEST_COPY.title;
    const body = data.body ?? TEST_COPY.body;
    let sent = 0;
    let failed = 0;
    let gone = 0;
    for (const s of subs ?? []) {
      const { data: log } = await supabaseAdmin
        .from("notification_log")
        .insert({
          player_id: s.player_id,
          channel: "push",
          kind: "test",
          copy_key: "admin",
          game_day: day,
        })
        .select("id")
        .single();
      const r = await sendWebPush(
        s,
        { title, body, url: "/", tag: "top5ob5-test", id: log?.id ?? null },
        keys,
        {
          subject: VAPID_SUBJECT,
          ttl: 3600,
          urgency: "high",
        },
      );
      if (r.ok) sent++;
      else {
        failed++;
        if (r.gone) {
          gone++;
          await supabaseAdmin.from("push_subscriptions").update({ enabled: false }).eq("id", s.id);
        }
        if (log?.id)
          await supabaseAdmin
            .from("notification_log")
            .update({ status: r.gone ? "gone" : "failed", error: r.error ?? null })
            .eq("id", log.id);
      }
    }
    return { sent, failed, gone };
  });
