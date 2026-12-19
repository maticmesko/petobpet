/**
 * Strežniške predloge za vsa e-sporočila Top5ob5 (poslana prek Resenda).
 * Enoten uredniški (NYT-like) videz: serifni naslovi, veliko belega prostora,
 * v glavi logotip s serifno peterico in petimi barvnimi črtami (Peterček).
 */

const SITE = "https://5ob5.si";

/** Peterček — pet barv logotipa. */
const BARS = ["#7C3AED", "#EA6B1F", "#EC4899", "#0EA5B7", "#15803D"];

/** Logotip, sestavljen iz tabele — deluje v vseh odjemalcih (brez slik). */
function logoHtml(): string {
  const bars = BARS.map(
    (c) =>
      `<td style="padding:0 3px 0 0;"><div style="height:7px;border-radius:4px;background:${c};line-height:7px;font-size:0;">&nbsp;</div></td>`,
  ).join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
    <tr>
      <td style="padding-right:12px;vertical-align:middle;">
        <div style="width:46px;height:46px;border-radius:12px;background:#111111;color:#ffffff;font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:700;line-height:46px;text-align:center;">5</div>
      </td>
      <td style="vertical-align:middle;">
        <div style="font-family:Georgia,'Times New Roman',serif;font-size:19px;font-weight:700;letter-spacing:-.01em;color:#111111;">Top5 <span style="color:#8a8a8a;">ob</span> 5</div>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin-top:6px;width:128px;">
          <tr>${bars}</tr>
        </table>
      </td>
    </tr>
  </table>`;
}

function layout(opts: {
  eyebrow: string;
  title: string;
  bodyHtml: string;
  cta?: { label: string; href: string };
  footerHtml?: string;
}): string {
  return `<!doctype html>
<html lang="sl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F4F2EC;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F4F2EC;">
    <tr><td align="center" style="padding:28px 14px 34px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border:1px solid #E6E2D8;border-radius:18px;overflow:hidden;">
        <tr><td style="height:5px;font-size:0;line-height:0;padding:0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            ${BARS.map((c) => `<td style="background:${c};height:5px;font-size:0;line-height:0;">&nbsp;</td>`).join("")}
          </tr></table>
        </td></tr>
        <tr><td style="padding:26px 26px 32px;font-family:Georgia,'Times New Roman',serif;color:#111111;">
          ${logoHtml()}
          <div style="font-family:Helvetica,Arial,sans-serif;font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;color:#8a8a8a;margin:22px 0 0;">${escapeHtml(opts.eyebrow)}</div>
          <h1 style="font-size:27px;line-height:1.15;margin:8px 0 14px;font-weight:700;letter-spacing:-.015em;">${escapeHtml(opts.title)}</h1>
          <div style="font-size:16px;line-height:1.65;color:#222;">${opts.bodyHtml}</div>
          ${
            opts.cta
              ? `<div style="margin:26px 0 6px;"><a href="${opts.cta.href}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:700;padding:14px 26px;border-radius:9999px;">${escapeHtml(opts.cta.label)}</a></div>`
              : ""
          }
          <div style="margin-top:30px;border-top:1px solid #E6E2D8;padding-top:14px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:#9a9a9a;">
            <b style="color:#6b6b6b;">Top5ob5</b> · pet dnevnih miselnih iger, vsak dan ob 5.00<br>
            <a href="${SITE}" style="color:#9a9a9a;">5ob5.si</a> · odgovori na info@5ob5.si
            ${opts.footerHtml ? `<br>${opts.footerHtml}` : ""}
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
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
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0;border-collapse:separate;">
    <tr><td style="background:#FCFBF8;border:1.5px solid #111;border-radius:14px;padding:20px 10px;text-align:center;">
      <div style="font-family:Helvetica,Arial,sans-serif;font-size:34px;font-weight:800;letter-spacing:.22em;color:#111;">${escapeHtml(code)}</div>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="border-collapse:collapse;margin:14px auto 0;width:110px;"><tr>
        ${BARS.map((c) => `<td style="padding:0 3px 0 0;"><div style="height:5px;border-radius:3px;background:${c};font-size:0;line-height:5px;">&nbsp;</div></td>`).join("")}
      </tr></table>
    </td></tr>
  </table>`;
}

export type Rendered = { subject: string; html: string; text: string };

/** Potrditev registracije — koda za nov račun. */
export function signupConfirmEmail(code: string): Rendered {
  return {
    subject: "Potrdi svoj račun — Top5ob5",
    html: layout({
      eyebrow: "Potrditev registracije",
      title: "Dobrodošel v Top5ob5",
      bodyHtml: `<p style="margin:0 0 8px;">Vpiši to potrditveno kodo v aplikaciji in tvoj račun bo aktiven:</p>
        ${codeBlock(code)}
        <p style="margin:0;">Koda velja 60 minut. Če registracije nisi zahteval, to sporočilo preprosto izbriši.</p>`,
    }),
    text: `Dobrodošel v Top5ob5. Potrditvena koda: ${code} (velja 60 minut).`,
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

/** Potrdilo o prejemu odstopa od pogodbe: vsebina izjave, datum in čas prejema. */
export function withdrawalReceiptEmail(opts: { name: string; email: string; order: string | null; when: string }): Rendered {
  const rows: [string, string][] = [["Ime", opts.name], ["E-naslov", opts.email], ["Naročilo", opts.order ?? "ni navedeno"], ["Prejeto", opts.when]];
  return {
    subject: "Potrdilo o odstopu od pogodbe",
    html: layout({
      eyebrow: "Naročnina",
      title: "Odstop je prejet",
      bodyHtml: `<p style="margin:0 0 12px;">Prejeli smo izjavo: »Odstopam od pogodbe o naročnini Top5ob5.«</p>
        <table style="font-family:Helvetica,Arial,sans-serif;font-size:14px;color:#222;border-collapse:collapse;">
          ${rows.map(([k, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#6a6a6a;">${k}</td><td>${escapeHtml(v)}</td></tr>`).join("")}
        </table>
        <p style="margin:16px 0 0;">Če si odstop poslal v 14 dneh po nakupu, ti celoten znesek vrnemo na isto plačilno sredstvo najpozneje v 14 dneh od prejema. Sporočilo shrani kot potrdilo.</p>`,
    }),
    text: `Odstop je prejet.\nIzjava: Odstopam od pogodbe o naročnini Top5ob5.\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nČe si odstop poslal v 14 dneh po nakupu, ti celoten znesek vrnemo najpozneje v 14 dneh od prejema.`,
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

/** Interno opozorilo adminu o pripravljenosti ugank za naslednjo objavo. */
export function readinessAlertEmail(opts: {
  date: string;
  dateLabel: string;
  ready: boolean;
  repaired: boolean;
  rows: Array<{ label: string; source: "urejeno" | "sos" | "manjka"; ok: boolean; note?: string }>;
}): Rendered {
  const badge = (r: { source: string; ok: boolean }) =>
    r.source === "urejeno"
      ? `<span style="color:#15803D;font-weight:700;">pripravljeno</span>`
      : r.source === "sos"
        ? `<span style="color:#EA6B1F;font-weight:700;">SOS nadomestilo</span>`
        : `<span style="color:#B91C1C;font-weight:700;">MANJKA</span>`;

  const rowsHtml = opts.rows
    .map(
      (r) =>
        `<tr>
          <td style="padding:8px 10px;border-bottom:1px solid #E6E2D8;font-family:Georgia,serif;font-size:15px;">${escapeHtml(r.label)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #E6E2D8;font-family:Helvetica,Arial,sans-serif;font-size:12.5px;">${badge(r)}${
            r.note
              ? `<div style="color:#8a8a8a;font-size:11.5px;margin-top:2px;">${escapeHtml(r.note)}</div>`
              : ""
          }</td>
        </tr>`,
    )
    .join("");

  const title = opts.ready
    ? opts.repaired
      ? "Uganke rešene z SOS nadomestili"
      : "Uganke so pripravljene"
    : "POZOR: uganke niso pripravljene";

  return {
    subject: opts.ready
      ? `SOS: dan ${opts.date} rešen z nadomestili`
      : `NUJNO: uganke za ${opts.date} niso pripravljene`,
    html: layout({
      eyebrow: "Interno · pripravljenost objave",
      title,
      bodyHtml: `<p style="margin:0 0 14px;">Objava <b>${escapeHtml(opts.dateLabel)}</b> ob 5.00 (${escapeHtml(opts.date)}).</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;border-top:1px solid #E6E2D8;margin:8px 0 16px;">${rowsHtml}</table>
        <p style="margin:0;font-size:14px;color:#555;">${
          opts.ready
            ? "Igralci bodo videli poln komplet, a preveri nadomestila v adminu."
            : "Vsaj ena uganka ni na voljo niti kot nadomestilo — takoj naloži vsebino v adminu."
        }</p>`,
      cta: { label: "Odpri admin", href: `${SITE}/admin` },
    }),
    text: `Objava ${opts.date}: ${opts.rows.map((r) => `${r.label}=${r.source}`).join(", ")}. ${SITE}/admin`,
  };
}
