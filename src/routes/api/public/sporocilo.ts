/**
 * Javni vnos sporočil igralcev (prijava napake v uganki, splošna povratna informacija).
 *
 * Pot je javna, zato je vsa varnost tukaj:
 * - stroga validacija dolžin in vrednosti,
 * - omejevalnik zahtev na IP,
 * - zapis samo prek strežniškega odjemalca,
 * - obvestilo uredništvu po e-pošti (napaka pri pošiljanju ne izgubi zapisa).
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const schema = z.object({
  kind: z.enum(["puzzle_issue", "general"]).default("general"),
  message: z.string().trim().min(3).max(4000),
  replyEmail: z.string().trim().email().max(200).nullable().optional(),
  gameKey: z.string().max(40).nullable().optional(),
  editionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  puzzleNumber: z.number().int().min(0).max(1_000_000).nullable().optional(),
  pagePath: z.string().max(300).nullable().optional(),
});

const buckets = new Map<string, { count: number; windowStart: number }>();
function rateLimited(key: string): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now - b.windowStart > 600_000) {
    buckets.set(key, { count: 1, windowStart: now });
    if (buckets.size > 5000) buckets.clear();
    return false;
  }
  b.count += 1;
  return b.count > 10;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const Route = createFileRoute("/api/public/sporocilo")({
  server: {
    handlers: {
      OPTIONS: async () =>
        new Response(null, {
          status: 204,
          headers: {
            "access-control-allow-origin": "*",
            "access-control-allow-methods": "POST, OPTIONS",
            "access-control-allow-headers": "content-type",
          },
        }),
      POST: async ({ request }) => {
        let input: z.infer<typeof schema>;
        try {
          input = schema.parse(await request.json());
        } catch {
          return new Response("Invalid payload", { status: 400 });
        }

        const ip =
          request.headers.get("cf-connecting-ip") ??
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          "unknown";
        if (rateLimited(ip)) return new Response("Rate limited", { status: 429 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: row, error } = await supabaseAdmin
          .from("user_messages" as "praise_lines")
          .insert({
            kind: input.kind,
            message: input.message,
            reply_email: input.replyEmail ?? null,
            game_key: input.gameKey ?? null,
            edition_date: input.editionDate ?? null,
            puzzle_number: input.puzzleNumber ?? null,
            page_path: input.pagePath ?? null,
            user_agent: request.headers.get("user-agent")?.slice(0, 400) ?? null,
          } as never)
          .select("id")
          .single();

        if (error) {
          console.error("[sporocilo] insert failed", error);
          return new Response("Storage error", { status: 500 });
        }

        try {
          const { sendEmail, REPLY_TO } = await import("@/lib/email.server");
          const label = input.kind === "puzzle_issue" ? "Prijava napake" : "Sporočilo igralca";
          const context = [
            input.gameKey ? `Igra: ${input.gameKey}` : null,
            input.editionDate ? `Izdaja: ${input.editionDate}` : null,
            input.puzzleNumber ? `Uganka: #${input.puzzleNumber}` : null,
            input.pagePath ? `Stran: ${input.pagePath}` : null,
            `Odgovor: ${input.replyEmail ?? "ni podan"}`,
          ]
            .filter(Boolean)
            .join(" · ");
          await sendEmail({
            to: REPLY_TO,
            subject: `${label}${input.gameKey ? ` — ${input.gameKey}` : ""}`,
            html: `<p><b>${escapeHtml(label)}</b></p><p style="color:#666">${escapeHtml(context)}</p><pre style="white-space:pre-wrap;font-family:inherit">${escapeHtml(input.message)}</pre><p style="color:#666">ID: ${escapeHtml(String((row as { id?: string } | null)?.id ?? ""))}</p>`,
            text: `${label}\n${context}\n\n${input.message}`,
            replyTo: input.replyEmail ?? undefined,
            kind: "sporocilo",
          });
        } catch (e) {
          console.error("[sporocilo] e-obvestilo ni bilo poslano", e);
        }

        return Response.json({ ok: true });
      },
    },
  },
});
