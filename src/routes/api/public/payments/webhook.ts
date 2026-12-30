/** Obvestila Stripe o naročninah: /api/public/payments/webhook?env=sandbox|live */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const env = new URL(request.url).searchParams.get("env") === "live" ? "live" : "sandbox";
        const S = await import("@/lib/billing/stripe.server");
        const raw = await request.text();
        if (
          !(await S.verifySignature(
            raw,
            request.headers.get("stripe-signature"),
            S.webhookSecret(env),
          ))
        )
          return new Response("Invalid signature", { status: 400 });
        try {
          const event = JSON.parse(raw) as {
            type?: string;
            data?: { object?: { id?: string; object?: string; metadata?: { app?: string } } };
          };
          // Nakup gosta: ustvari račun in pripiši naročnino, tudi če igralec zapre okno pred koncem.
          if (event.type === "checkout.session.completed") {
            const o = event.data?.object;
            if (o?.object !== "checkout.session" || o.metadata?.app !== "top5ob5" || !o.id)
              return Response.json({ result: "ignored" });
            const { linkCheckoutSession } = await import("@/lib/billing/guest.server");
            await linkCheckoutSession(o.id, env, { login: false });
            return Response.json({ result: "linked" });
          }
          return Response.json({ result: await S.applySubscriptionEvent(event as never, env) });
        } catch (e) {
          // Stripe ob odgovoru 5xx obvestilo pošlje znova.
          console.error("[stripe]", e instanceof Error ? e.message : e);
          return new Response("Error", { status: 500 });
        }
      },
    },
  },
});
