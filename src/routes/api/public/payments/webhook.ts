/** Obvestila Paddle o naročninah: /api/public/payments/webhook?env=sandbox|live */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const env = new URL(request.url).searchParams.get("env") === "live" ? "live" : "sandbox";
        const P = await import("@/lib/billing/paddle.server");
        const raw = await request.text();
        if (!P.verifySignature(raw, request.headers.get("paddle-signature"), P.webhookSecret(env))) return new Response("Invalid signature", { status: 401 });
        try {
          return Response.json({ result: await P.applySubscriptionEvent(JSON.parse(raw), env) });
        } catch (e) {
          // Paddle ob odgovoru 5xx obvestilo pošlje znova.
          console.error("[paddle]", e instanceof Error ? e.message : e);
          return new Response("Error", { status: 500 });
        }
      },
    },
  },
});
