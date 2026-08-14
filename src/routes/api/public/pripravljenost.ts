/**
 * Cron (00:00 Ljubljana): preveri, ali so uganke za objavo ob 5.00 pripravljene.
 * Če kaj manjka, izvede SOS nadomestitev in adminu takoj pošlje e-pošto.
 * Zaščita: glava `x-cron-secret` mora ustrezati skrivnosti CRON_SECRET.
 */
import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Koledarski datum v Ljubljani = uganka, ki gre v objavo danes ob 5.00. */
function upcomingEditionDate(): string {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Ljubljana",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return p;
}

export const Route = createFileRoute("/api/public/pripravljenost")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const secret = process.env["CRON_SECRET"] ?? "";
        const provided =
          request.headers.get("x-cron-secret") ?? url.searchParams.get("secret") ?? "";
        const dbToken = request.headers.get("x-cron-token") ?? "";

        let authorized = !!secret && !!provided && safeEqual(provided, secret);
        if (!authorized && dbToken) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data } = await supabaseAdmin.rpc(
            "cron_token_valid" as never,
            {
              p_key: "readiness_token",
              p_token: dbToken,
            } as never,
          );
          authorized = data === true;
        }
        if (!authorized) {
          console.warn("[pripravljenost] neveljaven cron žeton");
          return new Response("Unauthorized", { status: 401 });
        }

        // pg_cron teče v UTC, zato je nastavljen dvakrat (22:00 in 23:00 UTC).
        // Izvedemo le, ko je v Ljubljani res polnoč (ali ob ?force=1).
        const localHour = Number(
          new Intl.DateTimeFormat("en-GB", {
            timeZone: "Europe/Ljubljana",
            hour: "2-digit",
            hour12: false,
          }).format(new Date()),
        );
        if (localHour % 24 !== 0 && url.searchParams.get("force") !== "1") {
          return new Response(JSON.stringify({ skipped: true, localHour }), {
            headers: { "content-type": "application/json" },
          });
        }
        const date = url.searchParams.get("datum") ?? upcomingEditionDate();
        const { runReadinessCheck } = await import("@/lib/readiness.server");
        const result = await runReadinessCheck(date);
        return new Response(JSON.stringify(result), {
          headers: { "content-type": "application/json" },
        });
      },
    },
  },
});
