/**
 * Skupni gradniki vseh e-mailov Top5ob5 (CGP): papir, črnilo, serifni naslovi.
 * Postavitev: glava s logotipom (slika, da je pisava povsod točna), naslov na sredini,
 * kartica s podatki, velik gumb, kratka noga. Samo tabele, vrstični slogi in barvne
 * celice (bgcolor), da je videti enako v Gmailu, Apple Mailu, Outlooku in drugih.
 * Brez strežniških odvisnosti (predogled in testi).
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

/** Prepreči, da bi telefon datume, ure in številke spremenil v povezave. */
export function noLink(text: string): string {
  return esc(text).replace(/(\d)(?=\d)/g, "$1&#8203;");
}

/** Barvna ploskev kot celica tabele (bgcolor) — ostane vidna v vseh odjemalcih. */
export function bar(color: string, w: number, h: number, radius = 0): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr><td width="${w}" height="${h}" bgcolor="${color}" style="width:${w}px;height:${h}px;background-color:${color};border-radius:${radius}px;font-size:0;line-height:${h}px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table>`;
}

/** Oznaka (npr. »ZA ZAČETEK«, »NOVA IGRA«) kot celica tabele z ozadjem. */
export function pill(text: string, bg: string, opts: { size?: number; center?: boolean } = {}): string {
  const size = opts.size ?? 9;
  return `<table role="presentation" ${opts.center ? 'align="center" ' : ""}cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;${opts.center ? "margin:0 auto;" : ""}"><tr><td bgcolor="${bg}" style="background-color:${bg};border-radius:6px;padding:${size > 9 ? "5px 9px" : "4px 7px"};font-family:${SANS};font-size:${size}px;line-height:${size + 1}px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#FFFFFF;white-space:nowrap;">${esc(text)}</td></tr></table>`;
}

/** Tanka črta čez vso širino. */
export function rule(color: string = C.border, h = 1): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="${h}" bgcolor="${color}" style="height:${h}px;background-color:${color};font-size:0;line-height:${h}px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table>`;
}

export function spacer(h: number): string {
  return `<div style="height:${h}px;line-height:${h}px;font-size:0;">&nbsp;</div>`;
}

export function eyebrow(text: string, color: string = C.muted): string {
  return `<div style="font-family:${SANS};font-size:11px;line-height:14px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${color};">${esc(text)}</div>`;
}

/** Bela kartica s podatki (kot kartice na strani). */
export function card(inner: string, opts: { pad?: string; bg?: string; border?: string } = {}): string {
  const bg = opts.bg ?? C.card;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
  <tr><td bgcolor="${bg}" style="background-color:${bg};border:1px solid ${opts.border ?? C.border};border-radius:14px;padding:${opts.pad ?? "20px 20px"};">${inner}</td></tr></table>`;
}

/** Vrstice »oznaka — vrednost« v kartici. */
export function rows(items: Array<[string, string]>): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${items
    .map(
      ([k, v], i) =>
        `<tr><td style="padding:${i ? 10 : 0}px 12px 0 0;font-family:${SANS};font-size:13px;line-height:18px;color:${C.faint};white-space:nowrap;vertical-align:top;">${esc(k)}</td><td align="right" style="padding:${i ? 10 : 0}px 0 0;font-family:${SANS};font-size:14px;line-height:18px;font-weight:600;color:${C.ink};">${noLink(v)}</td></tr>`,
    )
    .join("")}</table>`;
}

/** Velika koda za prijavo ali potrditev. */
export function codeCard(code: string, note: string): string {
  const bars = LOGO_BARS.map((c, i) => `<td style="padding:0 ${i < 4 ? 5 : 0}px 0 0;">${bar(c, 22, 4, 2)}</td>`).join("");
  return card(
    `<div style="text-align:center;font-family:${SANS};font-size:38px;line-height:44px;font-weight:800;letter-spacing:.22em;color:${C.ink};padding-left:.22em;">${esc(code)}</div>
    <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:14px auto 0;"><tr>${bars}</tr></table>
    <div style="padding-top:12px;text-align:center;font-family:${SANS};font-size:13px;line-height:18px;color:${C.muted};">${noLink(note)}</div>`,
    { pad: "26px 16px 20px", border: C.ink },
  );
}

/** Odstavki iz navadnega besedila (prazna vrstica = nov odstavek). */
export function paragraphs(text: string, opts: { align?: "left" | "center"; color?: string } = {}): string {
  return text
    .split(/\n{2,}/)
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-family:${SANS};font-size:16px;line-height:25px;color:${opts.color ?? C.body};text-align:${opts.align ?? "left"};">${esc(p).replace(/\n/g, "<br>")}</p>`,
    )
    .join("");
}

export function button(label: string, href: string): string {
  return `<table role="presentation" class="t5-btn" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;border-collapse:separate;">
  <tr><td align="center" bgcolor="${C.ink}" style="border-radius:12px;background-color:${C.ink};">
    <a href="${esc(href)}" style="display:block;padding:17px 40px;font-family:${SANS};font-size:16px;line-height:20px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:12px;">${esc(label)}</a>
  </td></tr></table>`;
}

/** Glava: barvni trak, logotip Top5ob5 in pet črt (slika v točni pisavi), nato datum. */
function masthead(assetBase: string, date?: string): string {
  return `<a href="${SITE}/" style="text-decoration:none;display:block;"><img src="${assetBase}/email/glava.png" width="560" alt="Top5ob5" style="display:block;width:100%;max-width:560px;height:auto;border:0;outline:none;"></a>
  ${date ? `<div style="padding:0 36px;font-family:${SERIF};font-style:italic;font-size:15px;line-height:20px;color:${C.muted};text-align:center;">${noLink(date)}</div>` : ""}`;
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
  /** Drobna opomba pod gumbom ali vsebino (že varen HTML). */
  note?: string;
  footer?: { line?: string; links?: Array<{ label: string; href: string }> };
  /** Kje so slike (privzeto https://5ob5.si); za lokalni predogled. */
  assetBase?: string;
}

export function shell(o: ShellOptions): string {
  const assetBase = o.assetBase ?? SITE;
  const links = (o.footer?.links ?? [])
    .map((l) => `<a href="${esc(l.href)}" style="color:${C.muted};text-decoration:underline;">${esc(l.label)}</a>`)
    .join(" &nbsp;·&nbsp; ");
  return `<!doctype html>
<html lang="sl" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<title>${esc(o.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@400;600;700;800&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,900;1,8..60,400&display=swap" rel="stylesheet">
<style>
  :root { color-scheme: light only; supported-color-schemes: light; }
  body { margin:0; padding:0; -webkit-text-size-adjust:100%; }
  a { color:${C.ink}; }
  a[x-apple-data-detectors], u + #body a, #MessageViewBody a { color:inherit !important; text-decoration:none !important; font-size:inherit !important; font-family:inherit !important; font-weight:inherit !important; line-height:inherit !important; }
  @media (max-width: 520px) {
    .t5-card { width:100% !important; border-radius:0 !important; border-left:0 !important; border-right:0 !important; }
    .t5-outer { padding:0 !important; }
    .t5-px { padding-left:20px !important; padding-right:20px !important; }
    .t5-h1 { font-size:30px !important; line-height:34px !important; }
    .t5-btn { width:100% !important; }
  }
</style>
</head>
<body id="body" style="margin:0;padding:0;background-color:${C.bg};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;color:${C.bg};font-size:1px;line-height:1px;">${esc(o.preheader)}&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background-color:${C.bg};">
  <tr><td class="t5-outer" align="center" style="padding:24px 10px 36px;">
    <table role="presentation" class="t5-card" width="560" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.paper}" style="width:560px;max-width:560px;background-color:${C.paper};border:1px solid ${C.hair};border-radius:18px;overflow:hidden;">
      <tr><td align="center" bgcolor="${C.paper}" style="padding:0;text-align:center;background-color:${C.paper};">${masthead(assetBase, o.date)}</td></tr>
      <tr><td class="t5-px" align="center" style="padding:${o.date ? 26 : 10}px 36px 0;text-align:center;">
        ${o.eyebrow ? eyebrow(o.eyebrow) : ""}
        <h1 class="t5-h1" style="margin:${o.eyebrow ? 10 : 0}px 0 0;font-family:${SERIF};font-size:36px;line-height:40px;font-weight:900;letter-spacing:-.02em;color:${C.ink};">${esc(o.title)}</h1>
        ${o.lead ? `<p style="margin:14px auto 0;max-width:440px;font-family:${SANS};font-size:17px;line-height:26px;color:${C.body};">${esc(o.lead)}</p>` : ""}
      </td></tr>
      ${o.content ? `<tr><td class="t5-px" style="padding:26px 36px 0;">${o.content}</td></tr>` : ""}
      ${o.cta ? `<tr><td class="t5-px" align="center" style="padding:28px 36px 0;">${button(o.cta.label, o.cta.href)}</td></tr>` : ""}
      ${o.note ? `<tr><td class="t5-px" align="center" style="padding:18px 36px 0;font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};text-align:center;">${o.note}</td></tr>` : ""}
      <tr><td class="t5-px" style="padding:32px 36px 0;">${rule()}</td></tr>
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
