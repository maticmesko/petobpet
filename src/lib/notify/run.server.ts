/**
 * En prehod razporejevalnika opomnikov. Kliče ga časovnik vsakih 15 minut;
 * vsak prehod je varen za ponovitev, ker pred pošiljanjem prebere dnevnik dneva.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getPuzzleDate } from "@/lib/time";
import { EXTRA_GAMES, RELEASE_DATES, RELEASE_TEASERS, type ExtraKey } from "@/lib/extra/games";
import {
  decide,
  normalizePrefs,
  type Decision,
  type Moment,
  type NewsInfo,
  type PlayerSnapshot,
  type SentToday,
} from "./schedule";
import { notifyCopy, type NotifyCopy } from "./copy";
import { reminderEmail, type ReminderEmailInput } from "./email";
import { sendWebPush, type PushResult } from "./webpush";
import { getVapidKeys, VAPID_SUBJECT } from "./vapid.server";

const TZ = "Europe/Ljubljana";
const HISTORY_DAYS = 28;

export function localMinute(d: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .formatToParts(d)
    .reduce<Record<string, string>>((a, p) => ((a[p.type] = p.value), a), {});
  const h = Number(parts.hour === "24" ? "0" : parts.hour);
  return h * 60 + Number(parts.minute);
}

function addDays(day: string, n: number): string {
  const t = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) + n * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

function weekday(day: string): number {
  return new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10))).getUTCDay();
}

/** Novica dneva: izid nove igre ali sobotna vikend skandinavka. */
export async function newsForDay(day: string): Promise<NewsInfo | null> {
  const release = (Object.entries(RELEASE_DATES) as [ExtraKey, string][]).find(
    ([, d]) => d === day,
  );
  if (release) {
    const g = EXTRA_GAMES[release[0]];
    return {
      type: "release",
      gameKey: g.key,
      gameName: g.name,
      teaser: RELEASE_TEASERS[g.key] ?? "",
      route: g.route,
    };
  }
  if (weekday(day) === 6) {
    const { data } = await supabaseAdmin
      .from("crossword_schedule")
      .select("crossword_id")
      .eq("puzzle_date", day)
      .eq("variant", "skandi")
      .maybeSingle();
    if (data?.crossword_id) return { type: "skandi" };
  }
  return null;
}

interface SubRow {
  id: string;
  player_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  prefs: unknown;
  created_at: string;
  failures: number;
}

interface Recipient {
  playerId: string;
  subs: SubRow[];
  email?: { userId: string; address: string; token: string };
  prefs: ReturnType<typeof normalizePrefs>;
  subscribedDay: string;
}

function chunks<T>(xs: T[], n = 200): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

async function loadHistory(playerIds: string[], day: string) {
  const from = addDays(day, -HISTORY_DAYS);
  const lastDay = new Map<string, string>();
  const firstTimes = new Map<string, Map<string, number>>(); // player → dan → minuta
  const streak = new Map<string, number>();
  const sent = new Map<string, SentToday[]>();
  const yesterday = addDays(day, -1);

  const noteTime = (pid: string, pday: string, iso: string | null) => {
    if (!pday) return;
    if (!lastDay.has(pid) || pday > (lastDay.get(pid) as string)) lastDay.set(pid, pday);
    if (!iso) return;
    const m = localMinute(new Date(iso));
    const byDay = firstTimes.get(pid) ?? new Map<string, number>();
    const prev = byDay.get(pday);
    // Primerjamo v minutah dneva iger (dan se začne ob 5.00).
    const gm = m < 300 ? m + 1440 : m;
    const pm = prev === undefined ? Infinity : prev < 300 ? prev + 1440 : prev;
    if (gm < pm) byDay.set(pday, m);
    firstTimes.set(pid, byDay);
  };

  for (const ids of chunks(playerIds)) {
    const [plays, extras, streaks, log] = await Promise.all([
      supabaseAdmin
        .from("plays")
        .select("player_id, puzzle_date, started_at, created_at")
        .in("player_id", ids)
        .gte("puzzle_date", from),
      supabaseAdmin
        .from("extra_results")
        .select("player_id, puzzle_date, completed_at")
        .in("player_id", ids)
        .gte("puzzle_date", from),
      supabaseAdmin
        .from("player_streaks")
        .select("player_id, current_streak, last_qualified_edition_id")
        .in("player_id", ids),
      supabaseAdmin
        .from("notification_log")
        .select("player_id, kind, created_at")
        .in("player_id", ids)
        .eq("game_day", day)
        .eq("status", "sent"),
    ]);
    for (const r of plays.data ?? [])
      noteTime(r.player_id, r.puzzle_date, r.started_at ?? r.created_at);
    for (const r of extras.data ?? []) noteTime(r.player_id, r.puzzle_date, r.completed_at);
    for (const r of streaks.data ?? []) {
      const alive = !!r.last_qualified_edition_id && r.last_qualified_edition_id >= yesterday;
      streak.set(r.player_id, alive ? (r.current_streak ?? 0) : 0);
    }
    for (const r of log.data ?? []) {
      if (!r.player_id) continue;
      const list = sent.get(r.player_id) ?? [];
      list.push({ kind: r.kind as SentToday["kind"], minute: localMinute(new Date(r.created_at)) });
      sent.set(r.player_id, list);
    }
  }
  return { lastDay, firstTimes, streak, sent };
}

export interface RunSummary {
  day: string;
  minute: number;
  candidates: number;
  decisions: Array<{
    playerId: string;
    channel: "push" | "email";
    kind: string;
    copyKey: string;
    reason: string;
  }>;
  sent: number;
  failed: number;
  disabled: number;
  dryRun: boolean;
}

async function logRow(row: {
  player_id: string;
  user_id?: string | null;
  channel: "push" | "email";
  kind: string;
  copy_key: string;
  game_day: string;
}): Promise<string | null> {
  const { data } = await supabaseAdmin
    .from("notification_log")
    .insert({ ...row, status: "sent" })
    .select("id")
    .single();
  return data?.id ?? null;
}

async function pushToRecipient(r: Recipient, copy: NotifyCopy, logId: string | null) {
  const keys = await getVapidKeys();
  const payload = {
    title: copy.title,
    body: copy.body,
    url: copy.url,
    tag: "top5ob5-opomnik",
    id: logId,
  };
  let anyOk = false;
  let lastErr = "";
  let disabled = 0;
  for (const s of r.subs) {
    const res: PushResult = await sendWebPush(s, payload, keys, {
      subject: VAPID_SUBJECT,
      topic: "opomnik",
      ttl: 4 * 3600,
    });
    if (res.ok) {
      anyOk = true;
      await supabaseAdmin
        .from("push_subscriptions")
        .update({ failures: 0, last_sent_at: new Date().toISOString() })
        .eq("id", s.id);
    } else {
      lastErr = `${res.status} ${res.error ?? ""}`.trim();
      const failures = (s.failures ?? 0) + 1;
      const off = res.gone || failures >= 5;
      if (off) disabled++;
      await supabaseAdmin
        .from("push_subscriptions")
        .update({ failures, enabled: off ? false : true, updated_at: new Date().toISOString() })
        .eq("id", s.id);
    }
  }
  return { ok: anyOk, error: lastErr, disabled };
}

/**
 * Izvede en prehod. `dryRun` samo vrne odločitve (za admin predogled).
 * `now` je nastavljiv za teste in ročni predogled.
 */
export async function runScheduledNotifications(
  opts: { now?: Date; dryRun?: boolean } = {},
): Promise<RunSummary> {
  const now = opts.now ?? new Date();
  const dryRun = !!opts.dryRun;
  const day = getPuzzleDate(now);
  const minute = localMinute(now);
  const summary: RunSummary = {
    day,
    minute,
    candidates: 0,
    decisions: [],
    sent: 0,
    failed: 0,
    disabled: 0,
    dryRun,
  };

  // Ponoči ne delamo ničesar (prihrani poizvedbe).
  if (minute < 7 * 60 + 15 || minute > 21 * 60 + 45) return summary;

  const [{ data: subsRaw }, { data: contacts }] = await Promise.all([
    supabaseAdmin
      .from("push_subscriptions")
      .select("id, player_id, endpoint, p256dh, auth, prefs, created_at, failures")
      .eq("enabled", true),
    supabaseAdmin
      .from("email_contacts")
      .select("user_id, email, unsubscribe_token")
      .eq("reminders_opt_in", true),
  ]);
  const subs = (subsRaw ?? []) as SubRow[];

  const recipients = new Map<string, Recipient>();
  for (const s of subs) {
    const r = recipients.get(s.player_id);
    const subDay = getPuzzleDate(new Date(s.created_at));
    if (r) {
      r.subs.push(s);
      if (subDay < r.subscribedDay) r.subscribedDay = subDay;
    } else {
      recipients.set(s.player_id, {
        playerId: s.player_id,
        subs: [s],
        prefs: normalizePrefs(s.prefs),
        subscribedDay: subDay,
      });
    }
  }

  // E-pošta: prijavljeni brez potisnih obvestil. Igralca najdemo prek povezanega niza.
  const userIds = (contacts ?? []).map((c) => c.user_id);
  if (userIds.length) {
    const { data: links } = await supabaseAdmin
      .from("player_streaks")
      .select("player_id, user_id, created_at")
      .in("user_id", userIds);
    const byUser = new Map((links ?? []).map((l) => [l.user_id as string, l]));
    for (const c of contacts ?? []) {
      const link = byUser.get(c.user_id);
      if (!link) continue;
      const existing = recipients.get(link.player_id);
      if (existing) continue; // ima obvestila — e-pošte ne podvajamo
      recipients.set(link.player_id, {
        playerId: link.player_id,
        subs: [],
        email: { userId: c.user_id, address: c.email, token: c.unsubscribe_token },
        prefs: normalizePrefs(null),
        subscribedDay: getPuzzleDate(new Date(link.created_at)),
      });
    }
  }

  summary.candidates = recipients.size;
  if (recipients.size === 0) return summary;

  const news = await newsForDay(day);
  const moment: Moment = { day, minute, news };
  const hist = await loadHistory([...recipients.keys()], day);

  for (const r of recipients.values()) {
    const firstByDay = hist.firstTimes.get(r.playerId);
    const snap: PlayerSnapshot = {
      playerId: r.playerId,
      prefs: r.prefs,
      playedToday: hist.lastDay.get(r.playerId) === day,
      lastPlayDay: hist.lastDay.get(r.playerId) ?? null,
      subscribedDay: r.subscribedDay,
      streak: hist.streak.get(r.playerId) ?? 0,
      firstPlayMinutes: firstByDay ? [...firstByDay.values()] : [],
      sentToday: hist.sent.get(r.playerId) ?? [],
    };
    const channel: "push" | "email" = r.subs.length ? "push" : "email";
    const d: Decision | null = decide(snap, moment, channel === "push" ? 2 : 1);
    if (!d) continue;

    const copy = notifyCopy({
      kind: d.kind,
      playerId: r.playerId,
      day,
      streak: snap.streak,
      daysAway: d.daysAway,
      news,
    });
    summary.decisions.push({
      playerId: r.playerId,
      channel,
      kind: d.kind,
      copyKey: copy.key,
      reason: d.reason,
    });
    if (dryRun) continue;

    const logId = await logRow({
      player_id: r.playerId,
      user_id: r.email?.userId ?? null,
      channel,
      kind: d.kind,
      copy_key: copy.key,
      game_day: day,
    });

    let ok = false;
    let error = "";
    if (channel === "push") {
      const res = await pushToRecipient(r, copy, logId);
      ok = res.ok;
      error = res.error;
      summary.disabled += res.disabled;
    } else if (r.email) {
      const res = await sendReminderEmail(r.email, {
        playerId: r.playerId,
        kind: d.kind,
        copy,
        day,
        streak: snap.streak,
        daysAway: d.daysAway,
        news,
      });
      ok = res.ok;
      error = res.error ?? "";
    }
    if (ok) summary.sent++;
    else {
      summary.failed++;
      if (logId)
        await supabaseAdmin
          .from("notification_log")
          .update({ status: "failed", error: error.slice(0, 300) })
          .eq("id", logId);
    }
  }

  if (!dryRun && (summary.sent || summary.failed)) {
    console.log(
      `[obvestila] ${day} ${minute}: poslano=${summary.sent} napake=${summary.failed} izklopljeno=${summary.disabled}`,
    );
  }
  return summary;
}

export async function sendReminderEmail(
  to: { userId: string | null; address: string; token: string },
  input: Omit<ReminderEmailInput, "unsubscribeUrl" | "assetBase">,
  opts: { subjectPrefix?: string } = {},
) {
  const { sendEmail, unsubscribeUrl } = await import("@/lib/email.server");
  const unsub = unsubscribeUrl(to.token, "opomniki");
  const tpl = reminderEmail({ ...input, unsubscribeUrl: unsub });
  const r = await sendEmail({
    to: to.address,
    subject: `${opts.subjectPrefix ?? ""}${tpl.subject}`,
    html: tpl.html,
    text: tpl.text,
    kind: "opomnik",
    userId: to.userId,
    headers: { "List-Unsubscribe": `<${unsub}>` },
  });
  return { ok: r.ok, error: (r as { error?: string }).error };
}
