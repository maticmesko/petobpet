/**
 * Strežniška logika za e-pošto računa: prijavne/registracijske kode, sprememba
 * e-naslova, varnostna opozorila in naročniške nastavitve.
 *
 * Vsa sporočila gredo prek Resenda (src/lib/email.server.ts) — GoTrue jih ne pošilja,
 * ker kode generiramo z admin API-jem (generateLink) in jih razpošljemo sami.
 */
import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendEmail, unsubscribeUrl } from "@/lib/email.server";
import {
  emailChangeCodeEmail,
  loginCodeEmail,
  marketingEmail,
  reminderEmail,
  securityAlertEmail,
  signupConfirmEmail,
} from "@/lib/email-templates.server";
import { getPuzzleDate } from "@/lib/time";

const GAMES = ["povezave", "casovnica", "vijuga", "flux", "planinka", "odmev"] as const;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function ljubljanaTime(d = new Date()): string {
  return new Intl.DateTimeFormat("sl-SI", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Ljubljana",
  }).format(d);
}

/** Preprosta omejitev: največ `max` sporočil iste vrste na naslov v `minutes`. */
async function rateLimited(kind: string, email: string, max: number, minutes: number): Promise<boolean> {
  const since = new Date(Date.now() - minutes * 60_000).toISOString();
  const { count } = await supabaseAdmin
    .from("email_log")
    .select("*", { count: "exact", head: true })
    .eq("kind", kind)
    .eq("to_email", email)
    .gte("created_at", since);
  return (count ?? 0) >= max;
}

async function findUserByEmail(email: string): Promise<{ id: string; email: string } | null> {
  // Admin API ne ponuja iskanja po e-pošti, zato preletimo strani (majhna baza).
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data) return null;
    const hit = data.users.find((u) => (u.email ?? "").toLowerCase() === email);
    if (hit?.email) return { id: hit.id, email: hit.email };
    if (data.users.length < 200) return null;
  }
  return null;
}

async function upsertContact(userId: string, email: string) {
  const { data } = await supabaseAdmin
    .from("email_contacts")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (data) {
    await supabaseAdmin.from("email_contacts").update({ email }).eq("user_id", userId);
  } else {
    await supabaseAdmin.from("email_contacts").insert({ user_id: userId, email });
  }
}

async function contactFor(userId: string, fallbackEmail?: string | null) {
  const { data } = await supabaseAdmin
    .from("email_contacts")
    .select("user_id, email, marketing_opt_in, reminders_opt_in, unsubscribe_token")
    .eq("user_id", userId)
    .maybeSingle();
  if (data) return data;
  if (!fallbackEmail) return null;
  await upsertContact(userId, fallbackEmail);
  const { data: created } = await supabaseAdmin
    .from("email_contacts")
    .select("user_id, email, marketing_opt_in, reminders_opt_in, unsubscribe_token")
    .eq("user_id", userId)
    .maybeSingle();
  return created ?? null;
}

/**
 * Pošlje kodo za prijavo ali potrditev registracije prek Resenda.
 * Vrne `{ ok: true, isNew }` — sporočilo je vedno enako nevtralno, da ne razkriva
 * obstoja računa v UI (isNew uporabimo le za izbiro predloge).
 */
export async function sendAuthCode(rawEmail: string): Promise<{ ok: true; isNew: boolean } | { ok: false; error: string }> {
  const email = normalizeEmail(rawEmail);
  if (await rateLimited("prijavna-koda", email, 5, 10)) {
    return { ok: false, error: "Preveč poskusov. Poskusi znova v nekaj minutah." };
  }

  let user = await findUserByEmail(email);
  const isNew = !user;
  if (!user) {
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email,
      email_confirm: false,
    });
    if (createErr || !created?.user) {
      console.error("[auth-email] ustvarjanje uporabnika ni uspelo:", createErr?.message);
      return { ok: false, error: "Računa ni bilo mogoče pripraviti. Poskusi znova." };
    }
    user = { id: created.user.id, email };
  }

  const { data: link, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  const code = link?.properties?.email_otp;
  if (linkErr || !code) {
    console.error("[auth-email] generateLink ni uspel:", linkErr?.message);
    return { ok: false, error: "Kode ni bilo mogoče ustvariti. Poskusi znova." };
  }

  const tpl = isNew ? signupConfirmEmail(code) : loginCodeEmail(code);
  const result = await sendEmail({
    to: email,
    subject: tpl.subject,
    html: tpl.html,
    text: tpl.text,
    kind: "prijavna-koda",
    userId: user.id,
  });
  if (!result.ok) return { ok: false, error: "Sporočila ni bilo mogoče poslati. Poskusi znova." };

  await upsertContact(user.id, email);
  return { ok: true, isNew };
}

/** Zahteva za spremembo e-naslova: koda na nov naslov + opozorilo na stari. */
export async function requestEmailChangeFor(
  userId: string,
  currentEmail: string,
  rawNew: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const newEmail = normalizeEmail(rawNew);
  if (newEmail === normalizeEmail(currentEmail)) return { ok: false, error: "To je tvoj obstoječi e-naslov." };
  if (await rateLimited("sprememba-emaila", newEmail, 3, 15)) {
    return { ok: false, error: "Preveč poskusov. Poskusi znova pozneje." };
  }
  const existing = await findUserByEmail(newEmail);
  if (existing) return { ok: false, error: "Ta e-naslov je že v uporabi." };

  const { data: link, error } = await supabaseAdmin.auth.admin.generateLink({
    type: "email_change_new",
    email: currentEmail,
    newEmail,
  });
  const code = link?.properties?.email_otp;
  if (error || !code) {
    console.error("[auth-email] email_change generateLink ni uspel:", error?.message);
    return { ok: false, error: "Zahteve ni bilo mogoče pripraviti." };
  }

  const tpl = emailChangeCodeEmail(code, newEmail);
  const sent = await sendEmail({
    to: newEmail,
    subject: tpl.subject,
    html: tpl.html,
    text: tpl.text,
    kind: "sprememba-emaila",
    userId,
  });
  if (!sent.ok) return { ok: false, error: "Sporočila ni bilo mogoče poslati." };

  const alert = securityAlertEmail({
    headline: "Zahtevana sprememba e-naslova",
    detail: `Za tvoj račun je bila zahtevana zamenjava e-naslova na ${newEmail}. Sprememba se izvede šele po potrditvi kode na novem naslovu.`,
    when: ljubljanaTime(),
  });
  await sendEmail({
    to: currentEmail,
    subject: alert.subject,
    html: alert.html,
    text: alert.text,
    kind: "varnostno-opozorilo",
    userId,
  });
  return { ok: true };
}

/** Varnostno opozorilo ob prijavi z nove naprave. */
export async function registerSignInDevice(opts: {
  userId: string;
  email: string;
  userAgent: string | null;
  ip: string | null;
}): Promise<{ alerted: boolean }> {
  const hash = createHash("sha256")
    .update(`${opts.userAgent ?? ""}|${opts.ip ?? ""}`)
    .digest("hex")
    .slice(0, 32);

  await upsertContact(opts.userId, opts.email);

  const { data: existing } = await supabaseAdmin
    .from("auth_known_devices")
    .select("id, device_hash")
    .eq("user_id", opts.userId);

  const known = (existing ?? []).some((d) => d.device_hash === hash);
  if (known) {
    await supabaseAdmin
      .from("auth_known_devices")
      .update({ last_seen_at: new Date().toISOString() })
      .eq("user_id", opts.userId)
      .eq("device_hash", hash);
    return { alerted: false };
  }

  await supabaseAdmin.from("auth_known_devices").insert({
    user_id: opts.userId,
    device_hash: hash,
    user_agent: (opts.userAgent ?? "").slice(0, 300),
  });

  // Prva naprava = registracija, ne pošiljamo opozorila.
  if ((existing ?? []).length === 0) return { alerted: false };

  const tpl = securityAlertEmail({
    headline: "Nova prijava v tvoj račun",
    detail: "Zaznali smo prijavo z naprave, ki je še nismo videli.",
    when: ljubljanaTime(),
    device: opts.userAgent ? opts.userAgent.slice(0, 160) : null,
  });
  const sent = await sendEmail({
    to: opts.email,
    subject: tpl.subject,
    html: tpl.html,
    text: tpl.text,
    kind: "varnostno-opozorilo",
    userId: opts.userId,
  });
  return { alerted: sent.ok };
}

export async function getPreferences(userId: string, email: string) {
  const c = await contactFor(userId, email);
  return {
    email: c?.email ?? email,
    marketing: c?.marketing_opt_in ?? true,
    reminders: c?.reminders_opt_in ?? true,
  };
}

export async function setPreferences(
  userId: string,
  email: string,
  patch: { marketing?: boolean; reminders?: boolean },
) {
  await contactFor(userId, email);
  const update: { marketing_opt_in?: boolean; reminders_opt_in?: boolean } = {};
  if (typeof patch.marketing === "boolean") update.marketing_opt_in = patch.marketing;
  if (typeof patch.reminders === "boolean") update.reminders_opt_in = patch.reminders;
  if (Object.keys(update).length > 0) {
    await supabaseAdmin.from("email_contacts").update(update).eq("user_id", userId);
  }
  return getPreferences(userId, email);
}

/** Odjava prek žetona iz noge sporočila. */
export async function unsubscribeByToken(
  token: string,
  kind: "marketing" | "opomniki",
): Promise<{ ok: boolean }> {
  const patch = kind === "marketing" ? { marketing_opt_in: false } : { reminders_opt_in: false };
  const { data, error } = await supabaseAdmin
    .from("email_contacts")
    .update(patch)
    .eq("unsubscribe_token", token)
    .select("user_id");
  return { ok: !error && (data?.length ?? 0) > 0 };
}

/* ----------------------------- Marketing & opomniki ----------------------------- */

export async function sendMarketingCampaign(opts: {
  subject: string;
  body: string;
  testTo?: string | null;
}): Promise<{ sent: number; failed: number; test: boolean }> {
  if (opts.testTo) {
    const tpl = marketingEmail({
      subject: opts.subject,
      body: opts.body,
      unsubscribeUrl: `${"https://5ob5.si"}/api/public/odjava?token=test&vrsta=marketing`,
    });
    const r = await sendEmail({
      to: opts.testTo,
      subject: `[TEST] ${tpl.subject}`,
      html: tpl.html,
      text: tpl.text,
      kind: "marketing-test",
    });
    return { sent: r.ok ? 1 : 0, failed: r.ok ? 0 : 1, test: true };
  }

  const { data: contacts } = await supabaseAdmin
    .from("email_contacts")
    .select("user_id, email, unsubscribe_token")
    .eq("marketing_opt_in", true);

  let sent = 0;
  let failed = 0;
  for (const c of contacts ?? []) {
    const tpl = marketingEmail({
      subject: opts.subject,
      body: opts.body,
      unsubscribeUrl: unsubscribeUrl(c.unsubscribe_token, "marketing"),
    });
    const r = await sendEmail({
      to: c.email,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      kind: "marketing",
      userId: c.user_id,
      headers: { "List-Unsubscribe": `<${unsubscribeUrl(c.unsubscribe_token, "marketing")}>` },
    });
    if (r.ok) sent++;
    else failed++;
    await new Promise((res) => setTimeout(res, 120)); // nežno do omejitev Resenda
  }

  await supabaseAdmin.from("email_campaigns").insert({
    subject: opts.subject,
    body: opts.body,
    recipients_count: sent,
    failed_count: failed,
  });
  return { sent, failed, test: false };
}

/** Opomniki igralcem, ki danes še niso rešili vseh petih ugank. */
export async function sendDailyReminders(): Promise<{ sent: number; skipped: number; failed: number }> {
  const today = getPuzzleDate();
  const { data: contacts } = await supabaseAdmin
    .from("email_contacts")
    .select("user_id, email, unsubscribe_token, last_reminder_sent_on")
    .eq("reminders_opt_in", true);

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const c of contacts ?? []) {
    if (c.last_reminder_sent_on === today) {
      skipped++;
      continue;
    }
    const { data: player } = await supabaseAdmin
      .from("players")
      .select("id, nickname")
      .eq("id", c.user_id)
      .maybeSingle();

    const { data: plays } = await supabaseAdmin
      .from("plays")
      .select("game, solved")
      .eq("player_id", c.user_id)
      .eq("puzzle_date", today);

    const solvedGames = new Set((plays ?? []).filter((p) => p.solved).map((p) => p.game as string));
    const remaining = GAMES.filter((g) => !solvedGames.has(g)).length;
    if (remaining === 0) {
      skipped++;
      continue;
    }

    const { data: streak } = await supabaseAdmin
      .from("player_streaks")
      .select("current_streak")
      .eq("player_id", c.user_id)
      .maybeSingle();

    const tpl = reminderEmail({
      nickname: player?.nickname ?? null,
      remaining,
      streak: streak?.current_streak ?? null,
      unsubscribeUrl: unsubscribeUrl(c.unsubscribe_token, "opomniki"),
    });
    const r = await sendEmail({
      to: c.email,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      kind: "opomnik",
      userId: c.user_id,
      headers: { "List-Unsubscribe": `<${unsubscribeUrl(c.unsubscribe_token, "opomniki")}>` },
    });
    if (r.ok) {
      sent++;
      await supabaseAdmin
        .from("email_contacts")
        .update({ last_reminder_sent_on: today })
        .eq("user_id", c.user_id);
    } else {
      failed++;
    }
    await new Promise((res) => setTimeout(res, 120));
  }

  console.log(`[email] opomniki: poslano=${sent} preskočeno=${skipped} napake=${failed} datum=${today}`);
  return { sent, skipped, failed };
}

export async function recentEmailLog(limit = 100) {
  const { data } = await supabaseAdmin
    .from("email_log")
    .select("id, kind, to_email, subject, status, error, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export async function emailAudienceStats() {
  const [{ count: total }, { count: marketing }, { count: reminders }] = await Promise.all([
    supabaseAdmin.from("email_contacts").select("*", { count: "exact", head: true }),
    supabaseAdmin.from("email_contacts").select("*", { count: "exact", head: true }).eq("marketing_opt_in", true),
    supabaseAdmin.from("email_contacts").select("*", { count: "exact", head: true }).eq("reminders_opt_in", true),
  ]);
  return { total: total ?? 0, marketing: marketing ?? 0, reminders: reminders ?? 0 };
}

/* ------------------------- Admin: upravljanje kontaktov ------------------------- */

export type AdminContactRow = {
  user_id: string;
  email: string;
  marketing_opt_in: boolean;
  reminders_opt_in: boolean;
  last_reminder_sent_on: string | null;
  created_at: string;
  updated_at: string;
};

/** Vsi kontakti v bazi (samo za admina). */
export async function listEmailContacts(): Promise<AdminContactRow[]> {
  const { data, error } = await supabaseAdmin
    .from("email_contacts")
    .select("user_id, email, marketing_opt_in, reminders_opt_in, last_reminder_sent_on, created_at, updated_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminContactRow[];
}

/**
 * Ročno doda kontakt na mailing listo. Ker email_contacts zahteva povezan račun,
 * po potrebi ustvarimo (nepotrjen) uporabniški račun brez gesla.
 */
export async function addEmailContact(args: {
  email: string;
  marketing: boolean;
  reminders: boolean;
}): Promise<{ ok: true; created: boolean } | { ok: false; error: string }> {
  const email = args.email.trim().toLowerCase();

  const existing = await supabaseAdmin
    .from("email_contacts")
    .select("user_id")
    .eq("email", email)
    .maybeSingle();

  if (existing.data) {
    const { error } = await supabaseAdmin
      .from("email_contacts")
      .update({ marketing_opt_in: args.marketing, reminders_opt_in: args.reminders })
      .eq("user_id", existing.data.user_id);
    if (error) return { ok: false, error: error.message };
    return { ok: true, created: false };
  }

  let userId: string | null = null;
  const created = await supabaseAdmin.auth.admin.createUser({ email, email_confirm: false });
  if (created.data?.user) {
    userId = created.data.user.id;
  } else {
    // Račun morda že obstaja — poišči ga.
    const list = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    userId = list.data?.users.find((u) => (u.email ?? "").toLowerCase() === email)?.id ?? null;
    if (!userId) return { ok: false, error: created.error?.message ?? "Računa ni bilo mogoče ustvariti." };
  }

  const { error } = await supabaseAdmin.from("email_contacts").upsert(
    {
      user_id: userId,
      email,
      marketing_opt_in: args.marketing,
      reminders_opt_in: args.reminders,
    },
    { onConflict: "user_id" },
  );
  if (error) return { ok: false, error: error.message };
  return { ok: true, created: true };
}

/** Posodobi privolitve kontakta. */
export async function setEmailContactOptIns(args: {
  userId: string;
  marketing: boolean;
  reminders: boolean;
}) {
  const { error } = await supabaseAdmin
    .from("email_contacts")
    .update({ marketing_opt_in: args.marketing, reminders_opt_in: args.reminders })
    .eq("user_id", args.userId);
  if (error) throw new Error(error.message);
  return { ok: true as const };
}

/** Odstrani kontakt z mailing liste (račun ostane). */
export async function deleteEmailContact(userId: string) {
  const { error } = await supabaseAdmin.from("email_contacts").delete().eq("user_id", userId);
  if (error) throw new Error(error.message);
  return { ok: true as const };
}
