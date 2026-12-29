/**
 * Zabeleži klik na opomnik (kliče ga service worker ob dotiku obvestila).
 * Sprejme samo id vrstice dnevnika; nič drugega se ne zapiše.
 */
import { createFileRoute } from "@tanstack/react-router";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/api/public/obvestila-klik")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let id = "";
        try {
          const body = (await request.json()) as { id?: unknown };
          id = typeof body.id === "string" ? body.id : "";
        } catch {
          /* prazno telo */
        }
        if (!UUID.test(id)) return new Response(null, { status: 204 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin
          .from("notification_log")
          .update({ clicked_at: new Date().toISOString() })
          .eq("id", id)
          .is("clicked_at", null);
        return new Response(null, { status: 204 });
      },
    },
  },
});
