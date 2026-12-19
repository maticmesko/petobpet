/**
 * Odstop od pogodbe o naročnini. Zapiše se med sporočila v adminu, obvesti uredništvo
 * in kupcu pošlje potrdilo z vsebino izjave ter datumom in časom prejema.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(3).max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  order: z.string().trim().max(80).nullable().optional(),
});
const buckets = new Map<string, { count: number; start: number }>();
function limited(key: string, max: number): boolean {
  const now = Date.now(),
    b = buckets.get(key);
  if (!b || now - b.start > 600_000) {
    if (buckets.size > 5000) buckets.clear();
    buckets.set(key, { count: 1, start: now });
    return false;
  }
  return ++b.count > max;
}

export const Route = createFileRoute("/api/public/odstop")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { loadPromo } = await import("@/lib/billing/access.server");
        if (!(await loadPromo()).billing.enabled) return new Response("Not found", { status: 404 });
        const parsed = schema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Invalid payload", { status: 400 });
        const { name, email, order } = parsed.data;
        const ip =
          request.headers.get("cf-connecting-ip") ??
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          "unknown";
        if (limited(`ip:${ip}`, 5) || limited(`e:${email}`, 2))
          return new Response("Rate limited", { status: 429 });

        const { ljubljanaTime } = await import("@/lib/account-email.server");
        const when = ljubljanaTime();
        const statement = `Odstopam od pogodbe o naročnini Top5ob5.\nIme: ${name}\nE-naslov: ${email}\nNaročilo: ${order || "ni navedeno"}\nPrejeto: ${when}`;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin
          .from("user_messages" as "praise_lines")
          .insert({
            kind: "general",
            message: `ODSTOP OD POGODBE\n${statement}`,
            reply_email: email,
            page_path: "/vracila",
          } as never);
        if (error) {
          console.error("[odstop] zapis ni uspel", error);
          return new Response("Storage error", { status: 500 });
        }

        const { sendEmail, REPLY_TO } = await import("@/lib/email.server");
        const { withdrawalReceiptEmail } = await import("@/lib/email-templates.server");
        const mail = withdrawalReceiptEmail({ name, email, order: order || null, when });
        const [sent] = await Promise.all([
          sendEmail({ to: email, ...mail, kind: "odstop" }),
          sendEmail({
            to: REPLY_TO,
            subject: "Odstop od pogodbe: vrni znesek v 14 dneh",
            html: mail.html,
            text: statement,
            replyTo: email,
            kind: "odstop-urednistvo",
          }),
        ]);
        return Response.json({ when, emailed: sent.ok });
      },
    },
  },
});
