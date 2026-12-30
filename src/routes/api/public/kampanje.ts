/**
 * Cron: pošlji načrtovane e-poštne kampanje, katerih čas je prišel.
 * Zaščita: glava `x-cron-secret` ali parameter `secret` mora ustrezati CRON_SECRET.
 */
import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export const Route = createFileRoute("/api/public/kampanje")({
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
          console.warn("[kampanje] neveljaven cron secret");
          return new Response("Unauthorized", { status: 401 });
        }
        const { dispatchDueCampaigns } = await import("@/lib/campaigns.server");
        const result = await dispatchDueCampaigns();
        return new Response(JSON.stringify(result), {
          headers: { "content-type": "application/json" },
        });
      },
    },
  },
});
