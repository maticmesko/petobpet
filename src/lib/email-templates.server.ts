/**
 * Strežniške predloge za vsa e-sporočila Top5ob5 (poslana prek Resenda).
 * Enoten uredniški (NYT-like) videz: serifni naslovi, veliko belega prostora.
 */

const SITE = "https://5ob5.si";

function layout(opts: {
  eyebrow: string;
  title: string;
  bodyHtml: string;
  cta?: { label: string; href: string };
  footerHtml?: string;
}): string {
  return `<!doctype html>
<html lang="sl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#ffffff;">
  <div style="max-width:560px;margin:0 auto;padding:28px 22px;font-family:Georgia,'Times New Roman',serif;color:#111111;">
    <div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#6b6b6b;border-bottom:1px solid #111;padding-bottom:10px;">
      Top5 ob 5 &nbsp;·&nbsp; ${escapeHtml(opts.eyebrow)}
    </div>
    <h1 style="font-size:26px;line-height:1.15;margin:22px 0 14px;font-weight:900;">${escapeHtml(opts.title)}</h1>
    <div style="font-size:16px;line-height:1.6;color:#222;">${opts.bodyHtml}</div>
    ${
      opts.cta
        ? `<div style="margin:26px 0 6px;"><a href="${opts.cta.href}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:700;padding:14px 22px;border-radius:9999px;">${escapeHtml(opts.cta.label)}</a></div>`
        : ""
    }
    <div style="margin-top:30px;border-top:1px solid #e3e0d8;padding-top:14px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.6;color:#8a8a8a;">
      Top5ob5 · <a href="${SITE}" style="color:#8a8a8a;">5ob5.si</a> · odgovori na info@5ob5.si
      ${opts.footerHtml ? `<br>${opts.footerHtml}` : ""}
    </div>
  </div>
</body></html>`;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function codeBlock(code: string): string {
  return `<div style="margin:22px 0;font-family:Helvetica,Arial,sans-serif;font-size:34px;font-weight:800;letter-spacing:.22em;background:#FCFBF8;border:1.5px solid #111;border-radius:14px;padding:18px 10px;text-align:center;">${escapeHtml(code)}</div>`;
}

export type Rendered = { subject: string; html: string; text: string };

/** Potrditev registracije — koda za nov račun. */
export function signupConfirmEmail(code: string): Rendered {
  return {
    subject: "Potrdi svoj račun — Top5ob5",
    html: layout({
      eyebrow: "Potrditev registracije",
      title: "Dobrodošel v Top5 ob 5",
      bodyHtml: `<p style="margin:0 0 8px;">Vpiši to potrditveno kodo v aplikaciji in tvoj račun bo aktiven:</p>
        ${codeBlock(code)}
        <p style="margin:0;">Koda velja 60 minut. Če registracije nisi zahteval, to sporočilo preprosto izbriši.</p>`,
    }),
    text: `Dobrodošel v Top5 ob 5. Potrditvena koda: ${code} (velja 60 minut).`,
  };
}

/** Prijavna koda za obstoječi račun. */
export function loginCodeEmail(code: string): Rendered {
  return {
    subject: "Tvoja prijavna koda — Top5ob5",
    html: layout({
      eyebrow: "Prijava",
      title: "Prijavna koda",
      bodyHtml: `<p style="margin:0 0 8px;">Vpiši kodo v aplikaciji za prijavo:</p>
        ${codeBlock(code)}
        <p style="margin:0;">Koda velja 60 minut. Če prijave nisi zahteval, nihče ni vstopil v tvoj račun — sporočilo lahko izbrišeš.</p>`,
    }),
    text: `Prijavna koda za Top5ob5: ${code} (velja 60 minut).`,
  };
}

/** Sprememba e-maila — koda na NOV naslov. */
export function emailChangeCodeEmail(code: string, newEmail: string): Rendered {
  return {
    subject: "Potrdi nov e-naslov — Top5ob5",
    html: layout({
      eyebrow: "Sprememba e-naslova",
      title: "Potrdi nov e-naslov",
      bodyHtml: `<p style="margin:0 0 8px;">Za zamenjavo e-naslova na <b>${escapeHtml(newEmail)}</b> vpiši to kodo:</p>
        ${codeBlock(code)}
        <p style="margin:0;">Koda velja 60 minut.</p>`,
    }),
    text: `Potrditvena koda za nov e-naslov (${newEmail}): ${code}`,
  };
}

/** Varnostno opozorilo. */
export function securityAlertEmail(opts: {
  headline: string;
  detail: string;
  when: string;
  device?: string | null;
}): Rendered {
  return {
    subject: `Varnostno opozorilo — ${opts.headline}`,
    html: layout({
      eyebrow: "Varnostno opozorilo",
      title: opts.headline,
      bodyHtml: `<p style="margin:0 0 12px;">${escapeHtml(opts.detail)}</p>
        <table style="font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#444;border-collapse:collapse;">
          <tr><td style="padding:2px 12px 2px 0;color:#8a8a8a;">Čas</td><td>${escapeHtml(opts.when)}</td></tr>
          ${opts.device ? `<tr><td style="padding:2px 12px 2px 0;color:#8a8a8a;">Naprava</td><td>${escapeHtml(opts.device)}</td></tr>` : ""}
        </table>
        <p style="margin:16px 0 0;">Če si to bil ti, ni treba storiti ničesar. Če ne, nam takoj odgovori na info@5ob5.si.</p>`,
    }),
    text: `${opts.headline}\n${opts.detail}\nČas: ${opts.when}${opts.device ? `\nNaprava: ${opts.device}` : ""}`,
  };
}

/** Marketinško obvestilo iz admina. Telo je navadno besedilo (odstavki). */
export function marketingEmail(opts: {
  subject: string;
  body: string;
  unsubscribeUrl: string;
}): Rendered {
  const paragraphs = opts.body
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  return {
    subject: opts.subject,
    html: layout({
      eyebrow: "Obvestilo",
      title: opts.subject,
      bodyHtml: paragraphs,
      cta: { label: "Odpri Top5ob5", href: SITE },
      footerHtml: `<a href="${opts.unsubscribeUrl}" style="color:#8a8a8a;">Odjava od obvestil</a>`,
    }),
    text: `${opts.subject}\n\n${opts.body}\n\nOdjava: ${opts.unsubscribeUrl}`,
  };
}

/** Opomnik igralcu, da danes še ni odigral. */
export function reminderEmail(opts: {
  nickname?: string | null;
  remaining: number;
  streak?: number | null;
  unsubscribeUrl: string;
}): Rendered {
  const hi = opts.nickname ? `Hej, ${opts.nickname}!` : "Hej!";
  const streakLine =
    opts.streak && opts.streak > 0
      ? `<p style="margin:0 0 14px;">Tvoj niz je <b>${opts.streak}</b> ${opts.streak === 1 ? "dan" : "dni"} — danes ga lahko podaljšaš.</p>`
      : "";
  return {
    subject: "Danes še nisi odigral svojega Top5ob5",
    html: layout({
      eyebrow: "Dnevni opomnik",
      title: "Danes te čaka pet ugank",
      bodyHtml: `<p style="margin:0 0 14px;">${escapeHtml(hi)} Današnji komplet je objavljen — čaka te še <b>${opts.remaining}</b> ${opts.remaining === 1 ? "uganka" : "ugank"}.</p>
        ${streakLine}
        <p style="margin:0;">Pet minut, pet ugank. Gremo?</p>`,
      cta: { label: "Odigraj zdaj", href: SITE },
      footerHtml: `<a href="${opts.unsubscribeUrl}" style="color:#8a8a8a;">Odjava od opomnikov</a>`,
    }),
    text: `${hi} Današnji Top5ob5 te čaka (${opts.remaining} ugank). ${SITE}\n\nOdjava: ${opts.unsubscribeUrl}`,
  };
}
