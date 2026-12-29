/**
 * Stara pot za opomnike (ostaja zaradi združljivosti). Zdaj izvede en prehod
 * novega razporejevalnika (src/lib/notify), ki sam ve, komu je ta hip na vrsti.
 * Zaščita: glava `x-cron-secret` mora ustrezati skrivnosti CRON_SECRET.
 */
import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export const Route = createFileRoute("/api/public/opomniki")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["CRON_SECRET"];
        if (!secret) return new Response("CRON_SECRET ni nastavljen", { status: 500 });
        const provided =
          request.headers.get("x-cron-secret") ??
          new URL(request.url).searchParams.get("secret") ??
          "";
        if (!safeEqual(provided, secret)) {
          console.warn("[opomniki] neveljaven cron secret");
          return new Response("Unauthorized", { status: 401 });
        }
        const { runScheduledNotifications } = await import("@/lib/notify/run.server");
        const result = await runScheduledNotifications();
        return new Response(JSON.stringify(result), {
          headers: { "content-type": "application/json" },
        });
      },
    },
  },
});
