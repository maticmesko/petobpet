/**
 * Skupni gradniki vseh e-mailov Top5ob5 (CGP): papir, črnilo, serifni naslovi.
 * Postavitev: velik logotip, velik naslov na sredini, kartica s podatki, velik gumb,
 * kratka noga. Samo tabele in vrstični slogi, da je videti enako v Gmailu, Apple
 * Mailu in Outlooku. Brez strežniških odvisnosti (predogled in testi).
 */

export const SITE = "https://5ob5.si";

export const C = {
  bg: "#F2F1EE",
  paper: "#FBFAF7",
  ink: "#1A1A1A",
  body: "#3A3A3A",
  muted: "#5E5E5E",
  faint: "#8A8A8A",
  border: "#DCDCDC",
  hair: "#E6E4DF",
  card: "#FFFFFF",
  flame: "#E8601C",
  green: "#15803D",
  orange: "#EA6B1F",
  red: "#C0262D",
};

/** Barve iger (iz src/styles.css): [glavna, mehka]. */
export const GAME_COLOR: Record<string, [string, string]> = {
  povezave: ["#7C3AED", "#EDE4FE"],
  casovnica: ["#EA6B1F", "#FDECDD"],
  vijuga: ["#EC4899", "#FCE7F1"],
  odmev: ["#0EA5B7", "#DFF4F6"],
  planinka: ["#15803D", "#E3F2E8"],
  nit: ["#C2372E", "#F8E0DC"],
  stopnice: ["#4A6274", "#E2E8ED"],
  lestvica: ["#B88A06", "#F5EBCC"],
  cvetober: ["#E5B21F", "#FBF0CC"],
  sestavljanka: ["#A1288F", "#F5E1F1"],
  skandi: ["#7430D6", "#ECE2FB"],
};

/** Peterček — pet barv logotipa. */
export const LOGO_BARS = ["#7C3AED", "#EA6B1F", "#EC4899", "#0EA5B7", "#15803D"];

export const SERIF = "'Source Serif 4', Georgia, 'Times New Roman', serif";
export const SANS = "'Libre Franklin', 'Helvetica Neue', Helvetica, Arial, sans-serif";

export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function spacer(h: number): string {
  return `<div style="height:${h}px;line-height:${h}px;font-size:0;">&nbsp;</div>`;
}

export function eyebrow(text: string, color: string = C.muted): string {
  return `<div style="font-family:${SANS};font-size:11px;line-height:14px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${color};">${esc(text)}</div>`;
}

/** Bela kartica s podatki (kot kartice na strani). */
export function card(
  inner: string,
  opts: { pad?: string; bg?: string; border?: string } = {},
): string {
  const bg = opts.bg ?? C.card;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
  <tr><td bgcolor="${bg}" style="background:${bg};border:1px solid ${opts.border ?? C.border};border-radius:14px;padding:${opts.pad ?? "20px 20px"};">${inner}</td></tr></table>`;
}

/** Vrstice »oznaka — vrednost« v kartici. */
export function rows(items: Array<[string, string]>): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${items
    .map(
      ([k, v], i) =>
        `<tr><td style="padding:${i ? 10 : 0}px 12px 0 0;font-family:${SANS};font-size:13px;line-height:18px;color:${C.faint};white-space:nowrap;vertical-align:top;">${esc(k)}</td><td align="right" style="padding:${i ? 10 : 0}px 0 0;font-family:${SANS};font-size:14px;line-height:18px;font-weight:600;color:${C.ink};">${esc(v)}</td></tr>`,
    )
    .join("")}</table>`;
}

/** Velika koda za prijavo ali potrditev. */
export function codeCard(code: string, note: string): string {
  const bars = LOGO_BARS.map(
    (c, i) =>
      `<td style="padding:0 ${i < 4 ? 5 : 0}px 0 0;"><div style="width:22px;height:4px;border-radius:2px;background:${c};font-size:0;line-height:4px;">&nbsp;</div></td>`,
  ).join("");
  return card(
    `<div style="text-align:center;font-family:${SANS};font-size:38px;line-height:44px;font-weight:800;letter-spacing:.22em;color:${C.ink};padding-left:.22em;">${esc(code)}</div>
    <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:14px auto 0;"><tr>${bars}</tr></table>
    <div style="padding-top:12px;text-align:center;font-family:${SANS};font-size:13px;line-height:18px;color:${C.muted};">${esc(note)}</div>`,
    { pad: "26px 16px 20px", border: C.ink },
  );
}

/** Odstavki iz navadnega besedila (prazna vrstica = nov odstavek). */
export function paragraphs(text: string, align: "left" | "center" = "left"): string {
  return text
    .split(/\n{2,}/)
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-family:${SANS};font-size:16px;line-height:25px;color:${C.body};text-align:${align};">${esc(p).replace(/\n/g, "<br>")}</p>`,
    )
    .join("");
}

export function button(label: string, href: string): string {
  return `<table role="presentation" class="t5-btn" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;border-collapse:separate;">
  <tr><td align="center" bgcolor="${C.ink}" style="border-radius:12px;background:${C.ink};">
    <a href="${esc(href)}" style="display:block;padding:17px 40px;font-family:${SANS};font-size:16px;line-height:20px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:12px;">${esc(label)}</a>
  </td></tr></table>`;
}

function masthead(date?: string): string {
  const bars = LOGO_BARS.map(
    (c, i) =>
      `<td style="padding:0 ${i < 4 ? 7 : 0}px 0 0;"><div style="width:36px;height:5px;border-radius:3px;background:${c};font-size:0;line-height:5px;">&nbsp;</div></td>`,
  ).join("");
  return `<a href="${SITE}/" style="text-decoration:none;color:${C.ink};"><span class="t5-logo" style="font-family:${SERIF};font-size:48px;line-height:52px;font-weight:900;letter-spacing:-.025em;color:${C.ink};">Top5<span style="font-weight:400;font-style:italic;">ob</span>5</span></a>
  <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:12px auto 0;"><tr>${bars}</tr></table>
  ${date ? `<div style="padding-top:13px;font-family:${SERIF};font-style:italic;font-size:15px;line-height:20px;color:${C.muted};">${esc(date)}</div>` : ""}`;
}

export interface ShellOptions {
  subject: string;
  /** Besedilo, ki ga nabiralnik pokaže ob zadevi. */
  preheader: string;
  /** Datumska vrstica pod logotipom (npr. »Sreda, 6. januarja 2027 · št. 169«). */
  date?: string;
  eyebrow?: string;
  title: string;
  /** Uvodni stavek pod naslovom (na sredini). */
  lead?: string;
  /** Glavni del: kartice, seznami. */
  content?: string;
  cta?: { label: string; href: string };
  /** Drobna opomba pod gumbom ali vsebino. */
  note?: string;
  footer?: { line?: string; links?: Array<{ label: string; href: string }> };
}

export function shell(o: ShellOptions): string {
  const stripe = LOGO_BARS.map(
    (c) =>
      `<td bgcolor="${c}" style="background:${c};height:6px;font-size:0;line-height:6px;">&nbsp;</td>`,
  ).join("");
  const links = (o.footer?.links ?? [])
    .map(
      (l) =>
        `<a href="${esc(l.href)}" style="color:${C.muted};text-decoration:underline;">${esc(l.label)}</a>`,
    )
    .join(" &nbsp;·&nbsp; ");
  return `<!doctype html>
<html lang="sl" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<meta name="x-apple-disable-message-reformatting">
<title>${esc(o.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@400;600;700;800&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,900;1,8..60,400&display=swap" rel="stylesheet">
<style>
  :root { color-scheme: light only; }
  body { margin:0; padding:0; -webkit-text-size-adjust:100%; }
  a { color:${C.ink}; }
  @media (max-width: 520px) {
    .t5-card { width:100% !important; border-radius:0 !important; border-left:0 !important; border-right:0 !important; }
    .t5-outer { padding:0 !important; }
    .t5-px { padding-left:20px !important; padding-right:20px !important; }
    .t5-h1 { font-size:30px !important; line-height:34px !important; }
    .t5-logo { font-size:42px !important; line-height:46px !important; }
    .t5-btn { width:100% !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.bg};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;color:${C.bg};font-size:1px;line-height:1px;">${esc(o.preheader)}&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background:${C.bg};">
  <tr><td class="t5-outer" align="center" style="padding:24px 10px 36px;">
    <table role="presentation" class="t5-card" width="560" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.paper}" style="width:560px;max-width:560px;background:${C.paper};border:1px solid ${C.hair};border-radius:18px;overflow:hidden;">
      <tr><td style="padding:0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${stripe}</tr></table></td></tr>
      <tr><td class="t5-px" align="center" style="padding:36px 36px 0;text-align:center;">${masthead(o.date)}</td></tr>
      <tr><td class="t5-px" align="center" style="padding:30px 36px 0;text-align:center;">
        ${o.eyebrow ? eyebrow(o.eyebrow) : ""}
        <h1 class="t5-h1" style="margin:${o.eyebrow ? 10 : 0}px 0 0;font-family:${SERIF};font-size:36px;line-height:40px;font-weight:900;letter-spacing:-.02em;color:${C.ink};">${esc(o.title)}</h1>
        ${o.lead ? `<p style="margin:14px auto 0;max-width:440px;font-family:${SANS};font-size:17px;line-height:26px;color:${C.body};">${esc(o.lead)}</p>` : ""}
      </td></tr>
      ${o.content ? `<tr><td class="t5-px" style="padding:26px 36px 0;">${o.content}</td></tr>` : ""}
      ${o.cta ? `<tr><td class="t5-px" align="center" style="padding:28px 36px 0;">${button(o.cta.label, o.cta.href)}</td></tr>` : ""}
      ${o.note ? `<tr><td class="t5-px" align="center" style="padding:18px 36px 0;font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};text-align:center;">${o.note}</td></tr>` : ""}
      <tr><td class="t5-px" style="padding:32px 36px 0;"><div style="height:1px;line-height:1px;font-size:0;background:${C.border};">&nbsp;</div></td></tr>
      <tr><td class="t5-px" align="center" style="padding:16px 36px 30px;font-family:${SANS};font-size:12px;line-height:20px;color:${C.faint};text-align:center;">
        ${o.footer?.line ? `${esc(o.footer.line)}<br>` : ""}
        ${links ? `${links}<br>` : ""}
        <a href="${SITE}" style="color:${C.faint};text-decoration:none;"><b style="color:${C.muted};">Top5ob5</b> · 5ob5.si</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
