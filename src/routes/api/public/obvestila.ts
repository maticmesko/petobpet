/**
 * Časovnik opomnikov (vsakih 15 minut). Vsak klic je en prehod razporejevalnika:
 * pošlje samo, kar je za to uro na vrsti, in nič dvakrat (glej src/lib/notify).
 * Zaščita: glava `x-cron-token` (private.cron_config, ključ notify_token)
 * ali `x-cron-secret` = CRON_SECRET.
 */
import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

async function cronAuthorized(request: Request): Promise<boolean> {
  const secret = process.env["CRON_SECRET"] ?? "";
  const provided = request.headers.get("x-cron-secret") ?? "";
  if (secret && provided && safeEqual(provided, secret)) return true;
  const token = request.headers.get("x-cron-token") ?? "";
  if (!token) return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.rpc("cron_token_valid", {
    p_key: "notify_token",
    p_token: token,
  });
  return data === true;
}

export const Route = createFileRoute("/api/public/obvestila")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await cronAuthorized(request))) {
          console.warn("[obvestila] neveljaven cron žeton");
          return new Response("Unauthorized", { status: 401 });
        }
        const { runScheduledNotifications } = await import("@/lib/notify/run.server");
        const result = await runScheduledNotifications();
        return new Response(
          JSON.stringify({
            day: result.day,
            minute: result.minute,
            candidates: result.candidates,
            sent: result.sent,
            failed: result.failed,
            disabled: result.disabled,
          }),
          { headers: { "content-type": "application/json" } },
        );
      },
    },
  },
});
