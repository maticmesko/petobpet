/**
 * Strežniške predloge za vsa e-sporočila Top5ob5 (poslana prek Resenda).
 * Vsak tip ima svoj dizajn; skupni so logotip, pisave in noga (src/lib/email/kit.ts).
 *  - prijavna koda: velike števke v okencih (kot mreža uganke)
 *  - potrditev registracije: vijolična kartica dobrodošlice
 *  - sprememba e-naslova: časopisno obvestilo
 *  - varnostno opozorilo: rdeča opozorilna kartica
 *  - novice: časopisni članek z inicialko
 *  - odgovor uredništva: rubrika »Pisma bralcev«
 *  - potrdilo o odstopu: potrdilo kot račun
 *  - interno: nadzorna plošča in prijava (»ticket«)
 */
import {
  C,
  LOGO_BARS,
  SANS,
  SERIF,
  SITE,
  bar,
  button,
  card,
  esc,
  eyebrow,
  frame,
  h1,
  lead,
  logo,
  noLink,
  paragraphs,
  pill,
  row,
  rows,
  rule,
  spacer,
} from "@/lib/email/kit";
import { formatDateSlovenian, getPuzzleDate } from "@/lib/time";

export type Rendered = { subject: string; html: string; text: string };

/** Ohranjeno zaradi obstoječih uvozov. */
export function escapeHtml(s: string): string {
  return esc(s);
}

/** Kje so slike (za lokalni predogled se zamenja v samples.ts). */
const A = SITE;
const AUTO_FOOTER = {
  line: "To sporočilo je bilo poslano samodejno. Za vprašanja piši na info@5ob5.si.",
};

function todayLong(): string {
  const day = getPuzzleDate();
  return `${formatDateSlovenian(day).replace(/^[^,]+,\s*/, "")} ${day.slice(0, 4)}`;
}

// ───────────── Prijavna koda: števke v okencih ─────────────

function codeBoxes(
  code: string,
  opts: { border?: string; color?: string; bg?: string } = {},
): string {
  const cells = code
    .split("")
    .map(
      (ch, i) =>
        `<td style="padding:0 ${i < code.length - 1 ? 5 : 0}px 0 0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr><td width="34" height="48" align="center" bgcolor="${opts.bg ?? C.card}" style="width:34px;height:48px;background-color:${opts.bg ?? C.card};border:2px solid ${opts.border ?? C.ink};border-radius:8px;font-family:${SERIF};font-size:28px;line-height:48px;font-weight:900;color:${opts.color ?? C.ink};text-align:center;">${esc(ch)}</td></tr></table></td>`,
    )
    .join("");
  return `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>${cells}</tr></table>`;
}

export function loginCodeEmail(code: string): Rendered {
  const subject = "Tvoja prijavna koda — Top5ob5";
  const inner = [
    row(logo(A, "crn", 150), { pad: "34px 36px 0" }),
    row(`${eyebrow("Prijava")}${spacer(10)}${h1("Tvoja prijavna koda")}`, { pad: "30px 36px 0" }),
    row(lead("Vpiši jo v okno za prijavo in nadaljuj, kjer si ostal."), { pad: "12px 36px 0" }),
    row(codeBoxes(code), { pad: "28px 16px 0" }),
    row(
      `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>${LOGO_BARS.map((c, i) => `<td style="padding:0 ${i < 4 ? 5 : 0}px 0 0;">${bar(c, 22, 4, 2)}</td>`).join("")}</tr></table>`,
      { pad: "18px 36px 0" },
    ),
    row(
      `<div style="font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};">Koda velja 60 minut.<br>Če prijave nisi zahteval, sporočilo izbriši. Brez te kode nihče ne more v tvoj račun.</div>`,
      { pad: "16px 36px 38px" },
    ),
  ].join("");
  return {
    subject,
    html: frame({
      subject,
      preheader: `Prijavna koda: ${code}. Velja 60 minut.`,
      inner,
      cardBg: C.paper,
      footer: AUTO_FOOTER,
    }),
    text: `Prijavna koda za Top5ob5: ${code} (velja 60 minut).`,
  };
}

// ───────────── Potrditev registracije: vijolična dobrodošlica ─────────────

export function signupConfirmEmail(code: string): Rendered {
  const subject = "Potrdi svoj račun — Top5ob5";
  const v = C.violet;
  const inner = [
    row(logo(A, "bel", 150), { pad: "34px 36px 0" }),
    row(
      `<div style="font-family:${SERIF};font-size:68px;line-height:70px;font-weight:900;letter-spacing:-.03em;color:#FFFFFF;">Dobrodošel</div>`,
      { pad: "34px 20px 0" },
    ),
    row(
      `<div style="font-family:${SERIF};font-style:italic;font-size:22px;line-height:28px;color:#E7DBFF;">v Top5ob5. Pet ugank vsak dan ob 5.00.</div>`,
      { pad: "10px 36px 0" },
    ),
    row(
      card(
        `${eyebrow("Potrditvena koda", C.muted)}${spacer(14)}${codeBoxes(code, { border: v, color: v })}${spacer(14)}<div style="font-family:${SANS};font-size:13px;line-height:18px;color:${C.muted};text-align:center;">Vpiši jo v okno za registracijo. Velja 60 minut.</div>`,
        { pad: "22px 10px 20px", border: "#FFFFFF", radius: 16 },
      ),
      { pad: "30px 28px 0" },
    ),
    row(
      `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>${[
        "Povezave",
        "Časovnica",
        "Vijuga",
        "Odmev",
        "Planinka",
      ]
        .map(
          (n) =>
            `<td style="padding:0 6px;font-family:${SANS};font-size:12px;line-height:16px;font-weight:700;color:#FFFFFF;white-space:nowrap;">${n}</td>`,
        )
        .join("")}</tr></table>`,
      { pad: "22px 12px 0" },
    ),
    row(
      `<div style="font-family:${SANS};font-size:12px;line-height:18px;color:#D9C8FF;">Če registracije nisi zahteval, sporočilo preprosto izbriši.</div>`,
      { pad: "18px 36px 34px" },
    ),
  ].join("");
  return {
    subject,
    html: frame({
      subject,
      preheader: `Tvoja potrditvena koda: ${code}`,
      inner,
      cardBg: v,
      cardBorder: v,
      footer: AUTO_FOOTER,
    }),
    text: `Dobrodošel v Top5ob5. Potrditvena koda: ${code} (velja 60 minut).`,
  };
}

// ───────────── Sprememba e-naslova: časopisno obvestilo ─────────────

export function emailChangeCodeEmail(code: string, newEmail: string): Rendered {
  const subject = "Potrdi nov e-naslov — Top5ob5";
  const inner = [
    row(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="text-align:left;vertical-align:bottom;">${logo(A, "crn", 130, { bars: false, align: "left" })}</td>
        <td align="right" style="text-align:right;vertical-align:bottom;font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:${C.ink};">Obvestilo<br>uredništva</td>
      </tr></table>`,
      { pad: "30px 36px 0", align: "left" },
    ),
    row(`${rule(C.ink, 3)}${spacer(2)}${rule(C.ink, 1)}`, { pad: "14px 36px 0" }),
    row(
      `${h1("Nov naslov za tvoj račun", { size: 34, align: "left" })}${spacer(10)}${lead("Za zamenjavo e-naslova vpiši spodnjo kodo v nastavitvah računa.", { align: "left" })}`,
      {
        pad: "24px 36px 0",
        align: "left",
      },
    ),
    row(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-left:3px solid ${C.ink};"><tr><td style="padding:2px 0 2px 16px;text-align:left;">
        ${eyebrow("Nov e-naslov", C.faint, "left")}
        <div style="padding-top:4px;font-family:${SERIF};font-size:22px;line-height:28px;font-weight:700;color:${C.ink};word-break:break-all;">${noLink(newEmail)}</div>
      </td></tr></table>`,
      { pad: "22px 36px 0", align: "left" },
    ),
    row(
      card(`${eyebrow("Koda", C.faint)}${spacer(12)}${codeBoxes(code)}`, {
        pad: "20px 10px",
        border: C.ink,
        bg: C.card,
      }),
      { pad: "24px 36px 0" },
    ),
    row(
      `<div style="font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};">Koda velja 60 minut. Dokler je ne vpišeš, velja stari naslov.</div>`,
      { pad: "14px 36px 36px" },
    ),
  ].join("");
  return {
    subject,
    html: frame({
      subject,
      preheader: `Koda za nov e-naslov: ${code}`,
      inner,
      cardBg: C.paper,
      footer: AUTO_FOOTER,
    }),
    text: `Potrditvena koda za nov e-naslov (${newEmail}): ${code}`,
  };
}

// ───────────── Varnostno opozorilo: rdeča kartica ─────────────

export function securityAlertEmail(opts: {
  headline: string;
  detail: string;
  when: string;
  device?: string | null;
}): Rendered {
  const subject = `Varnostno opozorilo — ${opts.headline}`;
  const items: Array<[string, string]> = [["Čas", opts.when]];
  if (opts.device) items.push(["Naprava", opts.device]);
  const inner = [
    row(rule(C.red, 8), { pad: "0", px: false }),
    row(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="text-align:left;">${logo(A, "crn", 110, { align: "left" })}</td>
        <td align="right" style="text-align:right;">${pill("Varnost", C.red, { size: 10 })}</td>
      </tr></table>`,
      { pad: "26px 32px 0", align: "left" },
    ),
    row(
      `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="56" height="56" align="center" bgcolor="${C.red}" style="width:56px;height:56px;background-color:${C.red};border-radius:28px;font-family:${SERIF};font-size:34px;line-height:56px;font-weight:900;color:#FFFFFF;text-align:center;">!</td></tr></table>`,
      { pad: "30px 32px 0", align: "left" },
    ),
    row(
      `${h1(opts.headline, { size: 32, align: "left" })}${spacer(10)}${lead(opts.detail, { align: "left" })}`,
      { pad: "18px 32px 0", align: "left" },
    ),
    row(card(rows(items), { border: "#EBC4BE" }), { pad: "22px 32px 0" }),
    row(
      `<div style="font-family:${SANS};font-size:14px;line-height:22px;color:${C.body};text-align:left;"><b>Si bil to ti?</b> Potem ni treba storiti ničesar.<br><b>Nisi?</b> Takoj nam piši na <a href="mailto:info@5ob5.si" style="color:${C.red};font-weight:700;">info@5ob5.si</a>.</div>`,
      { pad: "20px 32px 34px", align: "left" },
    ),
  ].join("");
  return {
    subject,
    html: frame({
      subject,
      preheader: opts.detail,
      inner,
      cardBg: C.redSoft,
      cardBorder: C.redSoft,
      footer: AUTO_FOOTER,
    }),
    text: `${opts.headline}\n${opts.detail}\nČas: ${opts.when}${opts.device ? `\nNaprava: ${opts.device}` : ""}`,
  };
}

// ───────────── Potrdilo o odstopu: kot račun ─────────────

export function withdrawalReceiptEmail(opts: {
  name: string;
  email: string;
  order: string | null;
  when: string;
}): Rendered {
  const items: Array<[string, string]> = [
    ["Ime", opts.name],
    ["E-naslov", opts.email],
    ["Naročilo", opts.order ?? "ni navedeno"],
    ["Prejeto", opts.when],
  ];
  const subject = "Potrdilo o odstopu od pogodbe";
  const dashed = `<div style="border-top:2px dashed ${C.border};height:0;line-height:0;font-size:0;">&nbsp;</div>`;
  const inner = [
    row(logo(A, "crn", 120), { pad: "30px 28px 0" }),
    row(
      `<div style="font-family:${SANS};font-size:12px;line-height:16px;font-weight:800;letter-spacing:.3em;text-transform:uppercase;color:${C.ink};">Potrdilo</div>`,
      { pad: "22px 28px 0" },
    ),
    row(
      `<div style="font-family:${SERIF};font-size:26px;line-height:30px;font-weight:900;color:${C.ink};">Odstop smo prejeli</div>`,
      { pad: "8px 28px 0" },
    ),
    row(dashed, { pad: "20px 28px 0" }),
    row(
      `<div style="font-family:${SERIF};font-style:italic;font-size:16px;line-height:24px;color:${C.body};">»Odstopam od pogodbe o naročnini Top5ob5.«</div>`,
      { pad: "18px 28px 0" },
    ),
    row(dashed, { pad: "18px 28px 0" }),
    row(rows(items, { gap: 12 }), { pad: "18px 28px 0", align: "left" }),
    row(dashed, { pad: "18px 28px 0" }),
    row(
      `<div style="font-family:${SANS};font-size:12px;line-height:19px;color:${C.muted};">Če si odstop poslal v 14 dneh po nakupu, ti celoten znesek vrnemo na isto plačilno sredstvo najpozneje v 14 dneh od prejema. Sporočilo shrani kot potrdilo.</div>`,
      { pad: "16px 28px 0" },
    ),
    row(
      `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>${LOGO_BARS.map((c, i) => `<td style="padding:0 ${i < 4 ? 4 : 0}px 0 0;">${bar(c, 14, 4, 2)}</td>`).join("")}</tr></table>`,
      { pad: "20px 28px 30px" },
    ),
  ].join("");
  return {
    subject,
    html: frame({
      subject,
      preheader: "Prejeli smo tvojo izjavo o odstopu.",
      inner,
      cardBg: C.card,
      width: 400,
      footer: AUTO_FOOTER,
    }),
    text: `Odstop smo prejeli.\nIzjava: Odstopam od pogodbe o naročnini Top5ob5.\n${items.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nČe si odstop poslal v 14 dneh po nakupu, ti celoten znesek vrnemo najpozneje v 14 dneh od prejema.`,
  };
}

// ───────────── Novice: časopisni članek z inicialko ─────────────

export function marketingEmail(opts: {
  subject: string;
  body: string;
  unsubscribeUrl: string;
}): Rendered {
  const paras = opts.body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const first = paras[0] ?? "";
  const initial = first.charAt(0);
  const firstRest = first.slice(1);
  const dropCap = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td width="58" style="width:58px;vertical-align:top;padding:2px 12px 0 0;font-family:${SERIF};font-size:72px;line-height:62px;font-weight:900;color:${C.violet};">${esc(initial)}</td>
    <td style="vertical-align:top;font-family:${SERIF};font-size:18px;line-height:28px;color:${C.body};text-align:left;">${esc(firstRest).replace(/\n/g, "<br>")}</td>
  </tr></table>`;
  const inner = [
    row(logo(A, "crn", 250, { bars: false }), { pad: "32px 36px 12px" }),
    row(
      `${rule(C.ink, 1)}<div style="padding:9px 0;font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:${C.ink};text-align:center;">Iz uredništva · ${noLink(todayLong())}</div>${rule(C.ink, 3)}`,
    ),
    row(h1(opts.subject, { size: 38 }), { pad: "28px 36px 0" }),
    row(bar(C.ink, 40, 2), { pad: "18px 36px 0" }),
    row(
      `${dropCap}${spacer(14)}${paragraphs(paras.slice(1).join("\n\n"), { serif: true, size: 18 })}`,
      { pad: "22px 36px 0", align: "left" },
    ),
    row(button("Odpri Top5ob5", `${SITE}/?utm_source=novice&utm_medium=email`), {
      pad: "14px 36px 36px",
    }),
  ].join("");
  return {
    subject: opts.subject,
    html: frame({
      subject: opts.subject,
      preheader: first.replace(/\s+/g, " ").slice(0, 140),
      inner,
      cardBg: C.paper,
      footer: {
        line: "Obvestila o novostih pošiljamo redko.",
        links: [{ label: "Odjava od obvestil", href: opts.unsubscribeUrl }],
      },
    }),
    text: `${opts.subject}\n\n${opts.body}\n\nOdjava: ${opts.unsubscribeUrl}`,
  };
}

// ───────────── Odgovor uredništva: pisma bralcev ─────────────

export function editorReplyEmail(opts: { reply: string; original: string }): Rendered {
  const subject = "Odgovor uredništva — Top5ob5";
  const inner = [
    row(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="text-align:left;vertical-align:bottom;">${logo(A, "crn", 120, { bars: false, align: "left" })}</td>
        <td align="right" style="text-align:right;vertical-align:bottom;font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:${C.ink};">Pisma<br>bralcev</td>
      </tr></table>`,
      { pad: "30px 36px 0", align: "left" },
    ),
    row(rule(C.ink, 3), { pad: "14px 36px 0" }),
    row(
      `<div style="font-family:${SERIF};font-size:80px;line-height:60px;font-weight:900;color:${C.border};">&ldquo;</div>
       <div style="font-family:${SERIF};font-style:italic;font-size:20px;line-height:30px;color:${C.ink};">${esc(opts.original).replace(/\n/g, "<br>")}</div>
       <div style="padding-top:10px;font-family:${SANS};font-size:12px;line-height:16px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${C.faint};">— Tvoje sporočilo</div>`,
      { pad: "24px 36px 0", align: "left" },
    ),
    row(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.card}" style="background-color:${C.card};border-left:4px solid ${C.ink};"><tr><td style="padding:20px 22px 6px;text-align:left;">
        ${eyebrow("Odgovor uredništva", C.ink, "left")}${spacer(12)}${paragraphs(opts.reply)}
        <p style="margin:0 0 14px;font-family:${SERIF};font-style:italic;font-size:16px;line-height:24px;color:${C.muted};">Uredništvo Top5ob5</p>
      </td></tr></table>`,
      { pad: "26px 36px 0", align: "left" },
    ),
    row(button("Odpri Top5ob5", SITE, { outline: C.ink }), { pad: "26px 36px 36px" }),
  ].join("");
  const first =
    opts.reply
      .split(/\n{2,}/)[0]
      ?.replace(/\s+/g, " ")
      .trim() ?? "";
  return {
    subject,
    html: frame({
      subject,
      preheader: first.slice(0, 140),
      inner,
      cardBg: C.paper,
      footer: { line: "Odgovoriš lahko kar na to sporočilo." },
    }),
    text: `${opts.reply}\n\n—\nTvoje sporočilo:\n${opts.original}`,
  };
}

// ───────────── Interno: pripravljenost objave (nadzorna plošča) ─────────────

export function readinessAlertEmail(opts: {
  date: string;
  dateLabel: string;
  ready: boolean;
  repaired: boolean;
  rows: Array<{ label: string; source: "urejeno" | "sos" | "manjka"; ok: boolean; note?: string }>;
}): Rendered {
  const tone = !opts.ready ? C.red : opts.repaired ? C.orange : C.green;
  const title = opts.ready
    ? opts.repaired
      ? "Rešeno z nadomestili"
      : "Vse je pripravljeno"
    : "Uganke niso pripravljene";
  const subject = opts.ready
    ? `SOS: dan ${opts.date} rešen z nadomestili`
    : `NUJNO: uganke za ${opts.date} niso pripravljene`;
  const status = (r: { source: string }) =>
    r.source === "urejeno"
      ? [C.green, "pripravljeno"]
      : r.source === "sos"
        ? [C.orange, "SOS nadomestilo"]
        : [C.red, "MANJKA"];
  const list = opts.rows
    .map((r, i) => {
      const [c, label] = status(r);
      return `<tr>
        <td style="padding:12px 0;${i ? `border-top:1px solid ${C.hair};` : ""}font-family:${SANS};font-size:15px;line-height:20px;font-weight:700;color:${C.ink};text-align:left;"><span style="color:${c};">&#9679;</span>&nbsp; ${esc(r.label)}</td>
        <td align="right" style="padding:12px 0;${i ? `border-top:1px solid ${C.hair};` : ""}font-family:${SANS};font-size:13px;line-height:18px;font-weight:700;color:${c};text-align:right;">${esc(label)}${r.note ? `<div style="font-weight:400;color:${C.faint};font-size:12px;">${esc(r.note)}</div>` : ""}</td>
      </tr>`;
    })
    .join("");
  const inner = [
    row(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="text-align:left;">${logo(A, "bel", 110, { align: "left" })}</td>
        <td align="right" style="text-align:right;font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#FFFFFF;">Interno</td>
      </tr></table>
      <div style="padding-top:26px;font-family:${SANS};font-size:11px;line-height:14px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.8);text-align:left;">Pripravljenost objave · ${noLink(opts.dateLabel)} ob 5.00</div>
      <div style="padding-top:8px;font-family:${SERIF};font-size:34px;line-height:38px;font-weight:900;color:#FFFFFF;text-align:left;">${esc(title)}</div>`,
      { pad: "28px 32px 28px", align: "left", bg: tone },
    ),
    row(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${list}</table>`,
      { pad: "14px 32px 0", align: "left" },
    ),
    row(
      `<div style="font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};text-align:left;">${esc(
        opts.ready
          ? "Igralci bodo videli poln komplet, a preveri nadomestila v adminu."
          : "Vsaj ena uganka ni na voljo niti kot nadomestilo. Takoj naloži vsebino v adminu.",
      )}</div>`,
      { pad: "16px 32px 0", align: "left" },
    ),
    row(button("Odpri admin", `${SITE}/admin`, { bg: tone, full: true }), {
      pad: "22px 32px 32px",
    }),
  ].join("");
  return {
    subject,
    html: frame({ subject, preheader: `Objava ${opts.dateLabel} ob 5.00`, inner, cardBg: C.card }),
    text: `Objava ${opts.date}: ${opts.rows.map((r) => `${r.label}=${r.source}`).join(", ")}. ${SITE}/admin`,
  };
}

// ───────────── Interno: prijava / obvestilo (ticket) ─────────────

export function internalEmail(opts: {
  subject: string;
  eyebrow: string;
  title: string;
  lead?: string;
  rows?: Array<[string, string]>;
  body?: string;
  note?: string;
  cta?: { label: string; href: string };
}): Rendered {
  const meta = (opts.rows ?? []).map(
    ([k, v]) =>
      `<td class="t5-col" width="50%" style="width:50%;padding:0 8px 12px 0;vertical-align:top;text-align:left;"><div style="font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${C.faint};">${esc(k)}</div><div style="padding-top:3px;font-family:${SANS};font-size:14px;line-height:19px;font-weight:600;color:${C.ink};word-break:break-word;">${noLink(v)}</div></td>`,
  );
  const metaRows: string[] = [];
  for (let i = 0; i < meta.length; i += 2)
    metaRows.push(`<tr>${meta[i]}${meta[i + 1] ?? '<td class="t5-col"></td>'}</tr>`);
  const inner = [
    row(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="text-align:left;">${logo(A, "bel", 100, { align: "left" })}</td>
        <td align="right" style="text-align:right;">${pill(opts.eyebrow, "#FFFFFF", { size: 10, color: C.ink })}</td>
      </tr></table>
      <div style="padding-top:22px;font-family:${SERIF};font-size:28px;line-height:32px;font-weight:900;color:#FFFFFF;text-align:left;">${esc(opts.title)}</div>
      ${opts.lead ? `<div style="padding-top:8px;font-family:${SANS};font-size:15px;line-height:22px;color:#D6D6D6;text-align:left;">${esc(opts.lead)}</div>` : ""}`,
      { pad: "26px 30px 26px", align: "left", bg: C.ink },
    ),
    metaRows.length
      ? row(
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${metaRows.join("")}</table>`,
          { pad: "22px 30px 0", align: "left" },
        )
      : "",
    opts.body
      ? row(
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background-color:${C.bg};border-radius:12px;"><tr><td style="padding:18px 18px 4px;text-align:left;">${paragraphs(opts.body, { size: 15 })}</td></tr></table>`,
          { pad: `${metaRows.length ? 6 : 22}px 30px 0`, align: "left" },
        )
      : "",
    opts.note
      ? row(
          `<div style="font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};text-align:left;">${esc(opts.note)}</div>`,
          { pad: "16px 30px 0", align: "left" },
        )
      : "",
    row(opts.cta ? button(opts.cta.label, opts.cta.href, { full: true }) : "", {
      pad: `22px 30px ${opts.cta ? 30 : 8}px`,
    }),
  ].join("");
  return {
    subject: opts.subject,
    html: frame({
      subject: opts.subject,
      preheader: opts.lead ?? opts.title,
      inner,
      cardBg: C.card,
      footer: { line: "Notranje obvestilo uredništvu." },
    }),
    text: [
      opts.title,
      opts.lead,
      ...(opts.rows ?? []).map(([k, v]) => `${k}: ${v}`),
      opts.body,
      opts.note,
    ]
      .filter(Boolean)
      .join("\n"),
  };
}
