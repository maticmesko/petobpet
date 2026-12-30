/** Obvestila Stripe o naročninah: /api/public/payments/webhook?env=sandbox|live */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const env = new URL(request.url).searchParams.get("env") === "live" ? "live" : "sandbox";
        const S = await import("@/lib/billing/stripe.server");
        const raw = await request.text();
        if (!(await S.verifySignature(raw, request.headers.get("stripe-signature"), S.webhookSecret(env)))) return new Response("Invalid signature", { status: 400 });
        try {
          return Response.json({ result: await S.applySubscriptionEvent(JSON.parse(raw), env) });
        } catch (e) {
          // Stripe ob odgovoru 5xx obvestilo pošlje znova.
          console.error("[stripe]", e instanceof Error ? e.message : e);
          return new Response("Error", { status: 500 });
        }
      },
    },
  },
});
