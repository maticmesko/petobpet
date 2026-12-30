/**
 * Pošlje primere e-mailov Top5ob5 na en naslov (za pregled videza): vse ali izbrane (keys).
 * Isto kot gumb v adminu, a sproži se iz baze (pg_net) z žetonom časovnika,
 * zato ga lahko uporabi samo, kdor ima dostop do baze.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/api/public/primeri-emailov")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("x-cron-token") ?? "";
        if (!token) return new Response("Unauthorized", { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: ok } = await supabaseAdmin.rpc("cron_token_valid", {
          p_key: "notify_token",
          p_token: token,
        });
        if (ok !== true) return new Response("Unauthorized", { status: 401 });

        let to = "";
        let keys: string[] | undefined;
        try {
          const body = z
            .object({
              to: z.string().email().max(200),
              keys: z.array(z.string().max(40)).max(30).optional(),
            })
            .parse(await request.json());
          to = body.to;
          keys = body.keys;
        } catch {
          return new Response("Manjka veljaven naslov", { status: 400 });
        }

        const { sendEmail } = await import("@/lib/email.server");
        const { emailSamples } = await import("@/lib/email/samples");
        const { getPuzzleDate } = await import("@/lib/time");
        let sent = 0;
        const errors: string[] = [];
        const all = emailSamples(getPuzzleDate());
        // Neobvezno: samo izbrani primeri (npr. ["opomnik-01"]), sicer vsi.
        for (const s of keys?.length ? all.filter((x) => keys.includes(x.key)) : all) {
          const r = await sendEmail({
            to,
            subject: `[Primer] ${s.subject}`,
            html: s.html,
            text: s.text,
            kind: "primer",
          });
          if (r.ok) sent++;
          else errors.push(`${s.key}: ${r.error ?? "napaka"}`);
          await new Promise((res) => setTimeout(res, 600));
        }
        return new Response(JSON.stringify({ sent, errors }), {
          headers: { "content-type": "application/json" },
        });
      },
    },
  },
});
