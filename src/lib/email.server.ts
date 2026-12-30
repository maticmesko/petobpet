/**
 * Strežniško pošiljanje e-pošte prek povezave Resend (Top5ob5).
 * Klici gredo skozi Lovable connector gateway — API ključ nikoli ne zapusti strežnika.
 */

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";

export const FROM_NAME = "Top5ob5";
export const FROM_EMAIL = "noreply@5ob5.si";
export const REPLY_TO = "info@5ob5.si";

export type SendEmailArgs = {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  /** Vrsta sporočila za dnevnik (npr. "registracija", "opomnik", "marketing"). */
  kind?: string;
  /** Povezan uporabnik, če obstaja. */
  userId?: string | null;
  /** Glave (npr. List-Unsubscribe). */
  headers?: Record<string, string>;
};

/** Javni naslov aplikacije (za povezave v e-pošti). */
export const SITE_URL = "https://5ob5.si";

export function unsubscribeUrl(token: string, kind: "marketing" | "opomniki"): string {
  return `${SITE_URL}/api/public/odjava?token=${encodeURIComponent(token)}&vrsta=${kind}`;
}

async function logEmail(entry: {
  kind: string;
  to: string;
  userId?: string | null;
  subject: string;
  status: string;
  providerId?: string | null;
  error?: string | null;
}) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("email_log").insert({
      kind: entry.kind,
      to_email: entry.to,
      user_id: entry.userId ?? null,
      subject: entry.subject,
      status: entry.status,
      provider_id: entry.providerId ?? null,
      error: entry.error ?? null,
    });
  } catch (e) {
    console.error(
      "[email] dnevnika ni bilo mogoče zapisati:",
      e instanceof Error ? e.message : String(e),
    );
  }
}

export type SendEmailResult = { ok: true; id: string | null } | { ok: false; error: string };

export async function sendEmail(args: SendEmailArgs): Promise<SendEmailResult> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  if (!lovableKey) {
    console.error("[email] LOVABLE_API_KEY ni nastavljen");
    return { ok: false, error: "LOVABLE_API_KEY ni nastavljen" };
  }
  if (!resendKey) {
    console.error("[email] RESEND_API_KEY ni nastavljen (poveži Resend)");
    return { ok: false, error: "RESEND_API_KEY ni nastavljen" };
  }

  const recipients = Array.isArray(args.to) ? args.to : [args.to];
  const started = Date.now();

  try {
    const response = await fetch(`${GATEWAY_URL}/emails`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": resendKey,
      },
      body: JSON.stringify({
        from: `${FROM_NAME} <${FROM_EMAIL}>`,
        to: recipients,
        reply_to: args.replyTo ?? REPLY_TO,
        subject: args.subject,
        html: args.html,
        ...(args.text ? { text: args.text } : {}),
        ...(args.headers ? { headers: args.headers } : {}),
      }),
    });

    const body = await response.text();
    if (!response.ok) {
      console.error(
        `[email] napaka pri pošiljanju [${response.status}] to=${recipients.join(",")} subject="${args.subject}" body=${body}`,
      );
      await logEmail({
        kind: args.kind ?? "splosno",
        to: recipients.join(","),
        userId: args.userId,
        subject: args.subject,
        status: "napaka",
        error: `Resend [${response.status}]: ${body}`.slice(0, 900),
      });
      return { ok: false, error: `Resend [${response.status}]: ${body}` };
    }

    let id: string | null = null;
    try {
      id = (JSON.parse(body) as { id?: string }).id ?? null;
    } catch {
      id = null;
    }
    console.log(
      `[email] poslano ok id=${id ?? "—"} to=${recipients.join(",")} subject="${args.subject}" ms=${Date.now() - started}`,
    );
    await logEmail({
      kind: args.kind ?? "splosno",
      to: recipients.join(","),
      userId: args.userId,
      subject: args.subject,
      status: "poslano",
      providerId: id,
    });
    return { ok: true, id };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(
      `[email] izjema pri pošiljanju to=${recipients.join(",")} subject="${args.subject}" err=${msg}`,
    );
    await logEmail({
      kind: args.kind ?? "splosno",
      to: recipients.join(","),
      userId: args.userId,
      subject: args.subject,
      status: "napaka",
      error: msg.slice(0, 900),
    });
    return { ok: false, error: msg };
  }
}
