/**
 * Gradniki e-mailov Top5ob5. Vsak tip e-maila ima svoj dizajn (barvna kartica,
 * časopisna naslovnica, velika tipografija), skupni pa so logotip, pisave in noga.
 * Samo tabele, vrstični slogi in barvne celice (bgcolor), da je videti enako v
 * Gmailu, Apple Mailu, Outlooku in drugih. Brez strežniških odvisnosti.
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
  flameSoft: "#F6A77D",
  green: "#15803D",
  orange: "#EA6B1F",
  red: "#C0262D",
  redSoft: "#F8E0DC",
  violet: "#7C3AED",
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
  return esc(text).replace(/(\d)(?=\d)/g, "$1&zwnj;");
}

/**
 * Logotip kot slika (točna pisava povsod). `crn` za svetle podlage, `bel` za barvne.
 * `bars` doda pet črt pod napisom.
 */
export function logo(
  assetBase: string,
  variant: "crn" | "bel",
  width: number,
  opts: { bars?: boolean; align?: "center" | "left" } = {},
): string {
  const bars = opts.bars ?? true;
  const file = `${bars ? "logo" : "napis"}-${variant}.png`;
  const h = Math.round(width * (bars ? 249 / 720 : 195 / 603));
  const center = (opts.align ?? "center") === "center";
  return `<a href="${SITE}/" style="text-decoration:none;display:inline-block;"><img src="${assetBase}/email/${file}" width="${width}" height="${h}" alt="Top5ob5" style="display:block;${center ? "margin:0 auto;" : ""}width:${width}px;height:auto;border:0;outline:none;"></a>`;
}

/** Barvna ploskev kot celica tabele (bgcolor) — ostane vidna v vseh odjemalcih. */
export function bar(color: string, w: number, h: number, radius = 0): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr><td width="${w}" height="${h}" bgcolor="${color}" style="width:${w}px;height:${h}px;background-color:${color};border-radius:${radius}px;font-size:0;line-height:${h}px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table>`;
}

/** Tanka (ali debela) črta čez vso širino. */
export function rule(color: string = C.border, h = 1): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="${h}" bgcolor="${color}" style="height:${h}px;background-color:${color};font-size:0;line-height:${h}px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table>`;
}

/** Oznaka kot celica tabele z ozadjem. */
export function pill(
  text: string,
  bg: string,
  opts: { size?: number; center?: boolean; color?: string } = {},
): string {
  const size = opts.size ?? 9;
  return `<table role="presentation" ${opts.center ? 'align="center" ' : ""}cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;${opts.center ? "margin:0 auto;" : ""}"><tr><td bgcolor="${bg}" style="background-color:${bg};border-radius:6px;padding:${size > 9 ? "5px 9px" : "4px 7px"};font-family:${SANS};font-size:${size}px;line-height:${size + 1}px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${opts.color ?? "#FFFFFF"};white-space:nowrap;">${esc(text)}</td></tr></table>`;
}

export function spacer(h: number): string {
  return `<div style="height:${h}px;line-height:${h}px;font-size:0;">&nbsp;</div>`;
}

export function eyebrow(
  text: string,
  color: string = C.muted,
  align: "center" | "left" = "center",
): string {
  return `<div style="font-family:${SANS};font-size:11px;line-height:14px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${color};text-align:${align};">${esc(text)}</div>`;
}

/** Kartica (privzeto bela z robom). */
export function card(
  inner: string,
  opts: { pad?: string; bg?: string; border?: string; radius?: number } = {},
): string {
  const bg = opts.bg ?? C.card;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
  <tr><td bgcolor="${bg}" style="background-color:${bg};border:1px solid ${opts.border ?? C.border};border-radius:${opts.radius ?? 14}px;padding:${opts.pad ?? "20px 20px"};">${inner}</td></tr></table>`;
}

/** Vrstice »oznaka — vrednost«. */
export function rows(
  items: Array<[string, string]>,
  opts: { label?: string; value?: string; gap?: number } = {},
): string {
  const gap = opts.gap ?? 10;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${items
    .map(
      ([k, v], i) =>
        `<tr><td style="padding:${i ? gap : 0}px 12px 0 0;font-family:${SANS};font-size:13px;line-height:18px;color:${opts.label ?? C.faint};white-space:nowrap;vertical-align:top;text-align:left;">${esc(k)}</td><td align="right" style="padding:${i ? gap : 0}px 0 0;font-family:${SANS};font-size:14px;line-height:18px;font-weight:600;color:${opts.value ?? C.ink};text-align:right;">${noLink(v)}</td></tr>`,
    )
    .join("")}</table>`;
}

/** Odstavki iz navadnega besedila (prazna vrstica = nov odstavek). */
export function paragraphs(
  text: string,
  opts: { align?: "left" | "center"; color?: string; serif?: boolean; size?: number } = {},
): string {
  const size = opts.size ?? 16;
  return text
    .split(/\n{2,}/)
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-family:${opts.serif ? SERIF : SANS};font-size:${size}px;line-height:${Math.round(size * 1.56)}px;color:${opts.color ?? C.body};text-align:${opts.align ?? "left"};">${esc(p).replace(/\n/g, "<br>")}</p>`,
    )
    .join("");
}

export interface BtnOptions {
  bg?: string;
  color?: string;
  /** Obroba namesto polnila. */
  outline?: string;
  full?: boolean;
  align?: "center" | "left";
}

export function button(label: string, href: string, o: BtnOptions = {}): string {
  const bg = o.outline ? "transparent" : (o.bg ?? C.ink);
  const color = o.color ?? (o.outline ? o.outline : "#FFFFFF");
  const border = o.outline ? `border:1.5px solid ${o.outline};` : "";
  const align = o.align ?? "center";
  return `<table role="presentation" class="t5-btn" ${o.full ? 'width="100%" ' : ""}align="${align}" cellpadding="0" cellspacing="0" border="0" style="${align === "center" ? "margin:0 auto;" : ""}border-collapse:separate;">
  <tr><td align="center" ${o.outline ? "" : `bgcolor="${bg}" `}style="border-radius:12px;${o.outline ? "" : `background-color:${bg};`}${border}">
    <a href="${esc(href)}" style="display:block;padding:17px 36px;font-family:${SANS};font-size:16px;line-height:20px;font-weight:700;color:${color};text-decoration:none;border-radius:12px;">${esc(label)}</a>
  </td></tr></table>`;
}

/** Vrstica znotraj kartice. `px` = notranji rob levo/desno (na telefonu 20). */
export function row(
  html: string,
  o: { pad?: string; align?: "center" | "left"; bg?: string; px?: boolean } = {},
): string {
  const align = o.align ?? "center";
  return `<tr><td ${o.px === false ? "" : 'class="t5-px" '}align="${align}" ${o.bg ? `bgcolor="${o.bg}" ` : ""}style="padding:${o.pad ?? "0 36px"};text-align:${align};${o.bg ? `background-color:${o.bg};` : ""}">${html}</td></tr>`;
}

export function h1(
  text: string,
  o: {
    size?: number;
    color?: string;
    align?: "center" | "left";
    italic?: boolean;
    weight?: number;
    mobile?: boolean;
  } = {},
): string {
  const size = o.size ?? 36;
  return `<h1 class="${o.mobile === false ? "" : "t5-h1"}" style="margin:0;font-family:${SERIF};font-size:${size}px;line-height:${Math.round(size * 1.1)}px;font-weight:${o.weight ?? 900};${o.italic ? "font-style:italic;" : ""}letter-spacing:-.02em;color:${o.color ?? C.ink};text-align:${o.align ?? "center"};">${esc(text)}</h1>`;
}

export function lead(
  text: string,
  o: {
    color?: string;
    align?: "center" | "left";
    size?: number;
    serif?: boolean;
    italic?: boolean;
  } = {},
): string {
  const size = o.size ?? 17;
  return `<p style="margin:0;font-family:${o.serif ? SERIF : SANS};${o.italic ? "font-style:italic;" : ""}font-size:${size}px;line-height:${Math.round(size * 1.53)}px;color:${o.color ?? C.body};text-align:${o.align ?? "center"};">${esc(text)}</p>`;
}

export interface FrameOptions {
  subject: string;
  preheader: string;
  /** Vrstice kartice (row(...)). */
  inner: string;
  cardBg?: string;
  cardBorder?: string;
  /** Ožja kartica (npr. potrdilo). */
  width?: number;
  footer?: { line?: string; links?: Array<{ label: string; href: string }> };
}

/** Okvir e-maila: kartica z dizajnom tipa + skupna noga pod njo. */
export function frame(o: FrameOptions): string {
  const cardBg = o.cardBg ?? C.paper;
  const width = o.width ?? 560;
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
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<title>${esc(o.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@400;600;700;800&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,700;0,8..60,900;1,8..60,400;1,8..60,700&display=swap" rel="stylesheet">
<style>
  :root { color-scheme: light only; supported-color-schemes: light; }
  body { margin:0; padding:0; -webkit-text-size-adjust:100%; }
  a[x-apple-data-detectors], u + #body a, #MessageViewBody a { color:inherit !important; text-decoration:none !important; font-size:inherit !important; font-family:inherit !important; font-weight:inherit !important; line-height:inherit !important; }
  @media (max-width: 600px) {
    .t5-card { width:100% !important; border-radius:0 !important; border-left:0 !important; border-right:0 !important; }
    .t5-outer { padding:0 !important; }
    .t5-px { padding-left:20px !important; padding-right:20px !important; }
    .t5-h1 { font-size:30px !important; line-height:34px !important; }
    .t5-big { font-size:120px !important; line-height:120px !important; }
    .t5-col { display:block !important; width:100% !important; }
    .t5-btn { width:100% !important; }
  }
</style>
</head>
<body id="body" style="margin:0;padding:0;background-color:${C.bg};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;color:${C.bg};font-size:1px;line-height:1px;">${esc(o.preheader)}&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background-color:${C.bg};">
  <tr><td class="t5-outer" align="center" style="padding:24px 10px 0;">
    <table role="presentation" class="t5-card" width="${width}" cellpadding="0" cellspacing="0" border="0" bgcolor="${cardBg}" style="width:${width}px;max-width:${width}px;background-color:${cardBg};border:1px solid ${o.cardBorder ?? C.hair};border-radius:18px;overflow:hidden;">
      ${o.inner}
    </table>
  </td></tr>
  <tr><td align="center" style="padding:20px 24px 36px;font-family:${SANS};font-size:12px;line-height:20px;color:${C.faint};text-align:center;">
    ${o.footer?.line ? `${esc(o.footer.line)}<br>` : ""}
    ${links ? `${links}<br>` : ""}
    <a href="${SITE}" style="color:${C.faint};text-decoration:none;"><b style="color:${C.muted};">Top5ob5</b> · 5ob5.si</a>
  </td></tr>
</table>
</body>
</html>`;
}
