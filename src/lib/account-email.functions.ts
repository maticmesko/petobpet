// Tanka RPC ovojnica za e-pošto računa (logika je v account-email.server.ts).
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const emailSchema = z.string().trim().toLowerCase().email().max(200);

/** Javno: pošlji kodo za prijavo ali potrditev registracije (prek Resenda). */
export const requestAuthCode = createServerFn({ method: "POST" })
  .inputValidator((data: { email: string }) => z.object({ email: emailSchema }).parse(data))
  .handler(async ({ data }) => {
    const { sendAuthCode } = await import("@/lib/account-email.server");
    const result = await sendAuthCode(data.email);
    if (!result.ok) throw new Error(result.error);
    return { ok: true as const, isNew: result.isNew };
  });

/** Prijavljen: zahtevaj spremembo e-naslova (koda na nov naslov + opozorilo na stari). */
export const requestEmailChange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { newEmail: string }) => z.object({ newEmail: emailSchema }).parse(data))
  .handler(async ({ data, context }) => {
    const { requestEmailChangeFor } = await import("@/lib/account-email.server");
    const current = (context.claims as { email?: string } | undefined)?.email;
    if (!current) throw new Error("Za račun ni znanega e-naslova.");
    const result = await requestEmailChangeFor(context.userId, current, data.newEmail);
    if (!result.ok) throw new Error(result.error);
    return { ok: true as const };
  });

/** Prijavljen: zabeleži napravo; ob neznani napravi pošlje varnostno opozorilo. */
export const registerSignIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { registerSignInDevice } = await import("@/lib/account-email.server");
    const email = (context.claims as { email?: string } | undefined)?.email;
    if (!email) return { alerted: false };
    return registerSignInDevice({
      userId: context.userId,
      email,
      userAgent: getRequestHeader("user-agent") ?? null,
      ip: getRequestHeader("cf-connecting-ip") ?? getRequestHeader("x-forwarded-for") ?? null,
    });
  });

/** Prijavljen: preberi naročniške nastavitve. */
export const getEmailPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getPreferences } = await import("@/lib/account-email.server");
    const email = (context.claims as { email?: string } | undefined)?.email ?? "";
    return getPreferences(context.userId, email);
  });

/** Prijavljen: shrani naročniške nastavitve. */
export const setEmailPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { marketing?: boolean; reminders?: boolean }) =>
    z.object({ marketing: z.boolean().optional(), reminders: z.boolean().optional() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { setPreferences } = await import("@/lib/account-email.server");
    const email = (context.claims as { email?: string } | undefined)?.email ?? "";
    return setPreferences(context.userId, email, data);
  });
