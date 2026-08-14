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
        const secret = process.env["CRON_SECRET"];
        if (!secret) return new Response("CRON_SECRET ni nastavljen", { status: 500 });
        const url = new URL(request.url);
        const provided =
          request.headers.get("x-cron-secret") ?? url.searchParams.get("secret") ?? "";
        if (!safeEqual(provided, secret)) {
          console.warn("[pripravljenost] neveljaven cron secret");
          return new Response("Unauthorized", { status: 401 });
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
