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
};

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
      }),
    });

    const body = await response.text();
    if (!response.ok) {
      console.error(
        `[email] napaka pri pošiljanju [${response.status}] to=${recipients.join(",")} subject="${args.subject}" body=${body}`,
      );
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
    return { ok: true, id };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[email] izjema pri pošiljanju to=${recipients.join(",")} subject="${args.subject}" err=${msg}`);
    return { ok: false, error: msg };
  }
}
