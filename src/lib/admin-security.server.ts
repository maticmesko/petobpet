/**
 * Utrjena varnost admin dostopa (samo strežnik):
 *  - geslo + TOTP (aplikacija Google Authenticator / Authy)
 *  - omejitev poskusov: 5 napačnih / 15 min zaklep
 *  - seja 12 ur, vezana na zaupano napravo
 *  - nove naprave se zabeležijo in sprožijo e-poštno obvestilo
 */
import { getRequestHeader, useSession } from "@tanstack/react-start/server";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export type AdminSession = {
  admin?: boolean;
  /** čakamo na TOTP kodo (geslo je bilo pravilno) */
  pending?: boolean;
  /** enrolment: prva nastavitev TOTP */
  enroll?: boolean;
  deviceHash?: string;
  issuedAt?: number;
};

export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 12; // 12 ur
export const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILED_ATTEMPTS = 5;

export function sessionConfig() {
  const password = process.env["SESSION_SECRET"];
  if (!password) throw new Error("SESSION_SECRET not set");
  return {
    password,
    name: "top5-admin",
    maxAge: ADMIN_SESSION_MAX_AGE,
    cookie: {
      httpOnly: true,
      secure: true,
      sameSite: "none" as const,
      partitioned: true,
      path: "/",
    },
  };
}

export function adminSession() {
  return useSession<AdminSession>(sessionConfig());
}

export function secret(): string {
  const s = process.env["SESSION_SECRET"];
  if (!s) throw new Error("SESSION_SECRET not set");
  return s;
}

/* ------------------------------ pomožno ------------------------------ */

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function constantTimeEquals(a: string, b: string): boolean {
  const x = createHash("sha256").update(a, "utf8").digest();
  const y = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(x, y);
}

export function clientIpHash(): string {
  const raw =
    getRequestHeader("cf-connecting-ip") ??
    getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ??
    getRequestHeader("x-real-ip") ??
    "neznano";
  return sha256(`${raw}|${secret()}`);
}

async function adm() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/* --------------------------- omejitev poskusov --------------------------- */

export async function lockoutState(): Promise<{
  locked: boolean;
  retryInSec: number;
  failed: number;
}> {
  const sb = await adm();
  const since = new Date(Date.now() - LOCKOUT_WINDOW_MS).toISOString();
  const { data } = await sb
    .from("admin_login_attempts" as never)
    .select("success, attempted_at")
    .eq("ip_hash" as never, clientIpHash() as never)
    .gte("attempted_at" as never, since as never)
    .order("attempted_at" as never, { ascending: false })
    .limit(50);
  const rows = (data ?? []) as unknown as Array<{ success: boolean; attempted_at: string }>;
  const failed: Array<{ attempted_at: string }> = [];
  for (const r of rows) {
    if (r.success) break; // po uspešni prijavi števec začnemo znova
    failed.push(r);
  }
  if (failed.length < MAX_FAILED_ATTEMPTS) {
    return { locked: false, retryInSec: 0, failed: failed.length };
  }
  const newest = new Date(failed[0]!.attempted_at).getTime();
  const retry = Math.max(0, Math.ceil((newest + LOCKOUT_WINDOW_MS - Date.now()) / 1000));
  return { locked: retry > 0, retryInSec: retry, failed: failed.length };
}

export async function recordAttempt(stage: "password" | "totp", success: boolean) {
  const sb = await adm();
  await sb.from("admin_login_attempts" as never).insert({
    ip_hash: clientIpHash(),
    stage,
    success,
  } as never);
}

/* --------------------------------- TOTP --------------------------------- */

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateTotpSecret(): string {
  const bytes = randomBytes(20);
  let bits = "";
  for (const b of bytes) bits += b.toString(2).padStart(8, "0");
  let out = "";
  for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)];
  return out;
}

function base32Decode(input: string): Buffer {
  const clean = input.replace(/=+$/, "").replace(/\s+/g, "").toUpperCase();
  let bits = "";
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx < 0) throw new Error("neveljavna base32 skrivnost");
    bits += idx.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

function totpCode(secretB32: string, step: number): string {
  const key = base32Decode(secretB32);
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(step / 2 ** 32), 0);
  buf.writeUInt32BE(step % 2 ** 32, 4);
  const hmac = createHmac("sha1", key).update(buf).digest();
  const offset = hmac[hmac.length - 1]! & 0xf;
  const code =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return (code % 1_000_000).toString().padStart(6, "0");
}

/** Preveri kodo (±1 korak tolerance) in vrne uporabljeni korak ali null. */
export function verifyTotp(secretB32: string, code: string): number | null {
  const normalized = code.replace(/\D/g, "");
  if (normalized.length !== 6) return null;
  const now = Math.floor(Date.now() / 30000);
  for (const step of [now - 1, now, now + 1]) {
    if (constantTimeEquals(totpCode(secretB32, step), normalized)) return step;
  }
  return null;
}

export function totpUri(secretB32: string): string {
  const label = encodeURIComponent("Top5ob5 (admin)");
  return `otpauth://totp/${label}?secret=${secretB32}&issuer=Top5ob5&algorithm=SHA1&digits=6&period=30`;
}

/* --------------------------- stanje TOTP v bazi --------------------------- */

type SecurityRow = {
  totp_secret: string | null;
  totp_enrolled_at: string | null;
  last_totp_step: number | null;
};

export async function securityRow(): Promise<SecurityRow> {
  const sb = await adm();
  const { data } = await sb
    .from("admin_security" as never)
    .select("*")
    .eq("id" as never, true as never)
    .maybeSingle();
  if (data) return data as unknown as SecurityRow;
  await sb.from("admin_security" as never).insert({ id: true } as never);
  return { totp_secret: null, totp_enrolled_at: null, last_totp_step: null };
}

export async function saveTotpSecret(secretB32: string) {
  const sb = await adm();
  await sb
    .from("admin_security" as never)
    .upsert({
      id: true,
      totp_secret: secretB32,
      totp_enrolled_at: null,
      updated_at: new Date().toISOString(),
    } as never);
}

export async function markTotpEnrolled(step: number) {
  const sb = await adm();
  await sb.from("admin_security" as never).upsert({
    id: true,
    totp_enrolled_at: new Date().toISOString(),
    last_totp_step: step,
    updated_at: new Date().toISOString(),
  } as never);
}

/** Prepreči ponovno uporabo iste kode (replay). */
export async function consumeTotpStep(step: number): Promise<boolean> {
  const row = await securityRow();
  if (row.last_totp_step !== null && step <= Number(row.last_totp_step)) return false;
  const sb = await adm();
  await sb
    .from("admin_security" as never)
    .upsert({ id: true, last_totp_step: step, updated_at: new Date().toISOString() } as never);
  return true;
}

/* ------------------------------ naprave ------------------------------ */

export async function trustDevice(deviceId: string, label: string | null) {
  const sb = await adm();
  const hash = sha256(`${deviceId}|${secret()}`);
  const { data } = await sb
    .from("admin_devices" as never)
    .select("id")
    .eq("device_hash" as never, hash as never)
    .maybeSingle();
  const known = Boolean(data);
  await sb.from("admin_devices" as never).upsert(
    {
      device_hash: hash,
      label,
      user_agent: getRequestHeader("user-agent") ?? null,
      last_seen_at: new Date().toISOString(),
    } as never,
    { onConflict: "device_hash" } as never,
  );
  return { hash, isNew: !known };
}

export async function isTrustedDevice(hash: string | undefined): Promise<boolean> {
  if (!hash) return false;
  const sb = await adm();
  const { data } = await sb
    .from("admin_devices" as never)
    .select("id")
    .eq("device_hash" as never, hash as never)
    .maybeSingle();
  return Boolean(data);
}

export async function notifyNewDevice(label: string | null) {
  try {
    const { sendEmail, REPLY_TO } = await import("@/lib/email.server");
    const ua = getRequestHeader("user-agent") ?? "neznana naprava";
    const { internalEmail } = await import("@/lib/email-templates.server");
    const tpl = internalEmail({
      subject: "Nova naprava v Top5ob5 adminu",
      eyebrow: "Varnost · admin",
      title: "Nova naprava v adminu",
      lead: "Uspešna admin prijava z naprave, ki je še nismo videli.",
      rows: [
        ["Oznaka", label ?? "—"],
        ["Brskalnik", ua.slice(0, 160)],
        ["Čas", new Date().toLocaleString("sl-SI", { timeZone: "Europe/Ljubljana" })],
      ],
      note: "Če to nisi bil ti, takoj zamenjaj admin geslo in ponastavi dvofaktorsko avtentikacijo.",
      cta: { label: "Odpri admin", href: "https://5ob5.si/admin" },
    });
    await sendEmail({
      to: REPLY_TO,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      kind: "admin_varnost",
    });
  } catch (e) {
    console.warn("[admin-security] obvestilo o napravi ni bilo poslano", e);
  }
}

/* --------------------------- HMAC žeton (iframe) --------------------------- */

function signPayload(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

/* ------ vmesni žeton med geslom in TOTP (brez odvisnosti od piškotka) ------ */

const PENDING_TTL_SEC = 10 * 60;

export function createPendingTicket(enroll: boolean): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({ role: "pending", enroll, iat: now, exp: now + PENDING_TTL_SEC }),
    "utf8",
  ).toString("base64url");
  return `${payload}.${signPayload(payload)}`;
}

export function verifyPendingTicket(ticket: string | undefined): { enroll: boolean } | null {
  if (!ticket) return null;
  const [payload, signature] = ticket.split(".");
  if (!payload || !signature) return null;
  const expected = signPayload(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      role?: string;
      enroll?: boolean;
      exp?: number;
    };
    if (parsed.role !== "pending") return null;
    if (typeof parsed.exp !== "number" || parsed.exp <= Date.now() / 1000) return null;
    return { enroll: parsed.enroll === true };
  } catch {
    return null;
  }
}

export function createAdminToken(deviceHash: string | undefined): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({
      role: "admin",
      iat: now,
      exp: now + ADMIN_SESSION_MAX_AGE,
      dev: deviceHash ?? null,
    }),
    "utf8",
  ).toString("base64url");
  return `${payload}.${signPayload(payload)}`;
}

export async function verifyAdminToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;
  const expected = signPayload(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      role?: string;
      exp?: number;
      dev?: string | null;
    };
    if (parsed.role !== "admin") return false;
    if (typeof parsed.exp !== "number" || parsed.exp <= Date.now() / 1000) return false;
    // žeton je vezan na zaupano napravo
    return await isTrustedDevice(parsed.dev ?? undefined);
  } catch {
    return false;
  }
}

/** Edina resnica o admin dostopu: polna seja (geslo + TOTP + zaupana naprava) ali veljaven žeton. */
export async function hasAdminAccess(): Promise<boolean> {
  const session = await adminSession();
  const d = session.data;
  if (d.admin && !d.pending) {
    const fresh =
      typeof d.issuedAt === "number" && Date.now() - d.issuedAt < ADMIN_SESSION_MAX_AGE * 1000;
    if (fresh && (await isTrustedDevice(d.deviceHash))) return true;
    await session.clear();
  }
  return verifyAdminToken(getRequestHeader("x-top5-admin-token"));
}

export async function requireAdminAccess() {
  if (!(await hasAdminAccess())) throw new Error("Unauthorized");
}
