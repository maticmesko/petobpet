/**
 * Strežniške predloge za vsa e-sporočila Top5ob5 (poslana prek Resenda).
 * Vse uporabljajo skupno postavitev iz src/lib/email/kit.ts: velik logotip,
 * naslov na sredini, kartica s podatki, velik gumb, kratka noga.
 */
import { C, SANS, SITE, card, codeCard, esc, paragraphs, rows, shell } from "@/lib/email/kit";

export type Rendered = { subject: string; html: string; text: string };

/** Ohranjeno zaradi obstoječih uvozov. */
export function escapeHtml(s: string): string {
  return esc(s);
}

const AUTO_FOOTER = { line: "Sporočilo je poslano samodejno. Vprašanja: info@5ob5.si" };

/** Potrditev registracije — koda za nov račun. */
export function signupConfirmEmail(code: string): Rendered {
  const subject = "Potrdi svoj račun — Top5ob5";
  return {
    subject,
    html: shell({
      subject,
      preheader: `Tvoja potrditvena koda: ${code}`,
      eyebrow: "Potrditev registracije",
      title: "Dobrodošel v Top5ob5",
      lead: "Vpiši potrditveno kodo v aplikaciji in tvoj račun bo aktiven.",
      content: codeCard(code, "Koda velja 60 minut."),
      note: esc("Če registracije nisi zahteval, sporočilo preprosto izbriši."),
      footer: AUTO_FOOTER,
    }),
    text: `Dobrodošel v Top5ob5. Potrditvena koda: ${code} (velja 60 minut).`,
  };
}

/** Prijavna koda za obstoječi račun. */
export function loginCodeEmail(code: string): Rendered {
  const subject = "Tvoja prijavna koda — Top5ob5";
  return {
    subject,
    html: shell({
      subject,
      preheader: `Prijavna koda: ${code}. Velja 60 minut.`,
      eyebrow: "Prijava",
      title: "Tvoja prijavna koda",
      lead: "Vpiši kodo v aplikaciji in nadaljuj, kjer si ostal.",
      content: codeCard(code, "Koda velja 60 minut."),
      note: esc(
        "Če prijave nisi zahteval, nihče ni vstopil v tvoj račun. Sporočilo lahko izbrišeš.",
      ),
      footer: AUTO_FOOTER,
    }),
    text: `Prijavna koda za Top5ob5: ${code} (velja 60 minut).`,
  };
}

/** Sprememba e-maila — koda na NOV naslov. */
export function emailChangeCodeEmail(code: string, newEmail: string): Rendered {
  const subject = "Potrdi nov e-naslov — Top5ob5";
  return {
    subject,
    html: shell({
      subject,
      preheader: `Koda za nov e-naslov: ${code}`,
      eyebrow: "Sprememba e-naslova",
      title: "Potrdi nov e-naslov",
      lead: `Za zamenjavo e-naslova na ${newEmail} vpiši to kodo v aplikaciji.`,
      content: codeCard(code, "Koda velja 60 minut."),
      footer: AUTO_FOOTER,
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
  const subject = `Varnostno opozorilo — ${opts.headline}`;
  const items: Array<[string, string]> = [["Čas", opts.when]];
  if (opts.device) items.push(["Naprava", opts.device]);
  return {
    subject,
    html: shell({
      subject,
      preheader: opts.detail,
      eyebrow: "Varnostno opozorilo",
      title: opts.headline,
      lead: opts.detail,
      content: card(rows(items)),
      note: `Če si bil to ti, ni treba storiti ničesar. Če ne, nam takoj piši na <a href="mailto:info@5ob5.si" style="color:${C.ink};font-weight:700;">info@5ob5.si</a>.`,
      footer: AUTO_FOOTER,
    }),
    text: `${opts.headline}\n${opts.detail}\nČas: ${opts.when}${opts.device ? `\nNaprava: ${opts.device}` : ""}`,
  };
}

/** Potrdilo o prejemu odstopa od pogodbe: vsebina izjave, datum in čas prejema. */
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
  return {
    subject,
    html: shell({
      subject,
      preheader: "Prejeli smo tvojo izjavo o odstopu.",
      eyebrow: "Potrdilo",
      title: "Odstop je prejet",
      lead: "Prejeli smo izjavo: »Odstopam od pogodbe o naročnini Top5ob5.«",
      content: card(rows(items)),
      note: esc(
        "Če si odstop poslal v 14 dneh po nakupu, ti celoten znesek vrnemo na isto plačilno sredstvo najpozneje v 14 dneh od prejema. Sporočilo shrani kot potrdilo.",
      ),
      footer: AUTO_FOOTER,
    }),
    text: `Odstop je prejet.\nIzjava: Odstopam od pogodbe o naročnini Top5ob5.\n${items.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nČe si odstop poslal v 14 dneh po nakupu, ti celoten znesek vrnemo najpozneje v 14 dneh od prejema.`,
  };
}

/** Marketinško obvestilo iz admina. Telo je navadno besedilo (odstavki). */
export function marketingEmail(opts: {
  subject: string;
  body: string;
  unsubscribeUrl: string;
}): Rendered {
  const first =
    opts.body
      .split(/\n{2,}/)[0]
      ?.replace(/\s+/g, " ")
      .trim() ?? "";
  return {
    subject: opts.subject,
    html: shell({
      subject: opts.subject,
      preheader: first.slice(0, 140),
      eyebrow: "Novo v Top5ob5",
      title: opts.subject,
      content: card(paragraphs(opts.body), { pad: "22px 22px 8px" }),
      cta: { label: "Odpri Top5ob5", href: `${SITE}/?utm_source=novice&utm_medium=email` },
      footer: {
        line: "Obvestila o novostih pošiljamo redko.",
        links: [{ label: "Odjava od obvestil", href: opts.unsubscribeUrl }],
      },
    }),
    text: `${opts.subject}\n\n${opts.body}\n\nOdjava: ${opts.unsubscribeUrl}`,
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
  const badge = (r: { source: string }) =>
    r.source === "urejeno"
      ? `<span style="color:${C.green};font-weight:700;">pripravljeno</span>`
      : r.source === "sos"
        ? `<span style="color:${C.orange};font-weight:700;">SOS nadomestilo</span>`
        : `<span style="color:${C.red};font-weight:700;">MANJKA</span>`;
  const list = opts.rows
    .map(
      (r, i) => `<tr>
        <td style="padding:${i ? 10 : 0}px 10px 0 0;font-family:${SANS};font-size:14px;line-height:18px;font-weight:600;color:${C.ink};vertical-align:top;">${esc(r.label)}</td>
        <td align="right" style="padding:${i ? 10 : 0}px 0 0;font-family:${SANS};font-size:13px;line-height:18px;">${badge(r)}${
          r.note
            ? `<div style="color:${C.faint};font-size:12px;margin-top:2px;">${esc(r.note)}</div>`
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
  const subject = opts.ready
    ? `SOS: dan ${opts.date} rešen z nadomestili`
    : `NUJNO: uganke za ${opts.date} niso pripravljene`;
  return {
    subject,
    html: shell({
      subject,
      preheader: `Objava ${opts.dateLabel} ob 5.00`,
      eyebrow: "Interno · pripravljenost objave",
      title,
      lead: `Izdaja: ${opts.dateLabel}, ob 5.00.`,
      content: card(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${list}</table>`,
      ),
      cta: { label: "Odpri admin", href: `${SITE}/admin` },
      note: esc(
        opts.ready
          ? "Igralci bodo videli poln komplet, a preveri nadomestila v adminu."
          : "Vsaj ena uganka ni na voljo niti kot nadomestilo. Takoj naloži vsebino v adminu.",
      ),
    }),
    text: `Objava ${opts.date}: ${opts.rows.map((r) => `${r.label}=${r.source}`).join(", ")}. ${SITE}/admin`,
  };
}

/** Odgovor uredništva igralcu na sporočilo s strani »Pišite nam«. */
export function editorReplyEmail(opts: { reply: string; original: string }): Rendered {
  const subject = "Odgovor uredništva — Top5ob5";
  const first =
    opts.reply
      .split(/\n{2,}/)[0]
      ?.replace(/\s+/g, " ")
      .trim() ?? "";
  const quoted = `<div style="padding-top:12px;">${card(
    `<div style="font-family:${SANS};font-size:11px;line-height:14px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${C.faint};padding-bottom:10px;">Tvoje sporočilo</div>${paragraphs(opts.original).replace(/color:#3A3A3A/g, `color:${C.muted}`)}`,
    { bg: C.bg, border: C.bg, pad: "16px 18px 4px" },
  )}</div>`;
  return {
    subject,
    html: shell({
      subject,
      preheader: first.slice(0, 140),
      eyebrow: "Odgovor uredništva",
      title: "Odgovor na tvoje sporočilo",
      content: card(paragraphs(opts.reply), { pad: "22px 22px 8px" }) + quoted,
      cta: { label: "Odpri Top5ob5", href: SITE },
      footer: { line: "Odgovoriš lahko kar na to sporočilo." },
    }),
    text: `${opts.reply}\n\n—\nTvoje sporočilo:\n${opts.original}`,
  };
}

/** Notranja obvestila uredništvu (nova admin naprava, sporočilo igralca, preizkus pošiljanja). */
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
  const parts: string[] = [];
  if (opts.rows?.length) parts.push(card(rows(opts.rows)));
  if (opts.body)
    parts.push(
      `<div style="padding-top:${parts.length ? 12 : 0}px;">${card(paragraphs(opts.body), { pad: "20px 20px 6px" })}</div>`,
    );
  return {
    subject: opts.subject,
    html: shell({
      subject: opts.subject,
      preheader: opts.lead ?? opts.title,
      eyebrow: opts.eyebrow,
      title: opts.title,
      lead: opts.lead,
      content: parts.join("") || undefined,
      cta: opts.cta,
      note: opts.note ? esc(opts.note) : undefined,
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
