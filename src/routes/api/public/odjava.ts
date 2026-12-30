/** Javna odjava od marketinških obvestil ali opomnikov (povezava iz noge e-pošte). */
import { createFileRoute } from "@tanstack/react-router";

function page(title: string, message: string, ok: boolean): Response {
  return new Response(
    `<!doctype html><html lang="sl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} — Top5ob5</title></head>
<body style="margin:0;background:#FCFBF8;font-family:Georgia,serif;color:#111">
<div style="max-width:520px;margin:0 auto;padding:56px 24px">
  <div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#6b6b6b;border-bottom:1px solid #111;padding-bottom:10px">Top5ob5</div>
  <h1 style="font-size:28px;margin:22px 0 12px;font-weight:900">${title}</h1>
  <p style="font-size:16px;line-height:1.6">${message}</p>
  <p style="margin-top:28px"><a href="https://5ob5.si" style="display:inline-block;background:#111;color:#fff;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-weight:700;padding:13px 20px;border-radius:9999px">Nazaj na Top5ob5</a></p>
</div></body></html>`,
    { status: ok ? 200 : 400, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}

export const Route = createFileRoute("/api/public/odjava")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const token = url.searchParams.get("token") ?? "";
        const vrsta = url.searchParams.get("vrsta") === "marketing" ? "marketing" : "opomniki";
        if (!/^[0-9a-fA-F-]{36}$/.test(token)) {
          return page(
            "Neveljavna povezava",
            "Povezava za odjavo ni veljavna. Nastavitve lahko urediš v aplikaciji pod Nastavitve e-pošte.",
            false,
          );
        }
        const { unsubscribeByToken } = await import("@/lib/account-email.server");
        const result = await unsubscribeByToken(token, vrsta);
        if (!result.ok) {
          return page(
            "Odjava ni uspela",
            "Povezave nismo našli. Nastavitve lahko urediš v aplikaciji pod Nastavitve e-pošte.",
            false,
          );
        }
        return page(
          "Odjavljen si",
          vrsta === "marketing"
            ? "Ne bomo ti več pošiljali obvestil. Dnevni opomniki ostanejo nespremenjeni."
            : "Ne bomo ti več pošiljali dnevnih opomnikov. Kadarkoli jih lahko znova vklopiš v nastavitvah.",
          true,
        );
      },
    },
  },
});
