/** Primeri vseh e-mailov Top5ob5 (admin gumb »Pošlji primere« in lokalni posnetki). */
import {
  editorReplyEmail,
  emailChangeCodeEmail,
  internalEmail,
  loginCodeEmail,
  marketingEmail,
  readinessAlertEmail,
  securityAlertEmail,
  signupConfirmEmail,
  withdrawalReceiptEmail,
} from "@/lib/email-templates.server";
import { reminderEmail } from "@/lib/notify/email";
import { reminderSamples } from "@/lib/notify/samples";
import { SITE } from "./kit";

export interface EmailSample {
  key: string;
  label: string;
  subject: string;
  html: string;
  text: string;
}

export function emailSamples(day: string, assetBase: string = SITE): EmailSample[] {
  const unsub = `${SITE}/opomniki`;
  const reminderLabels = [
    "Opomnik: dnevni",
    "Opomnik: niz",
    "Opomnik: nova igra",
    "Opomnik: skandinavka",
    "Opomnik: po premoru",
    "Opomnik: zadnji",
  ];
  const reminders = reminderSamples(day).map((s, i) => {
    const r = reminderEmail({ ...s, unsubscribeUrl: unsub, assetBase });
    return {
      key: `opomnik-${i + 1}`,
      label: reminderLabels[i] ?? "Opomnik",
      subject: r.subject,
      html: r.html,
      text: r.text,
    };
  });
  const when = "torek, 29. decembra 2026 ob 21.14";
  const other = [
    { key: "prijava", label: "Prijavna koda", ...loginCodeEmail("48213907") },
    { key: "registracija", label: "Potrditev registracije", ...signupConfirmEmail("73019264") },
    {
      key: "e-naslov",
      label: "Sprememba e-naslova",
      ...emailChangeCodeEmail("55102846", "novi.naslov@primer.si"),
    },
    {
      key: "varnost",
      label: "Varnostno opozorilo",
      ...securityAlertEmail({
        headline: "Nova prijava v tvoj račun",
        detail: "Zaznali smo prijavo z naprave, ki je še nismo videli.",
        when,
        device: "iPhone · Safari 19",
      }),
    },
    {
      key: "novice",
      label: "Novice",
      ...marketingEmail({
        subject: "Januar prinaša pet novih iger",
        body: "Vsak petek v januarju odklenemo eno novo igro. Prva čaka že 1. januarja ob 5.00.\n\nImena so do petka skrita pod ključavnico na naslovnici. Namigi pa ne.",
        unsubscribeUrl: unsub,
      }),
    },
    {
      key: "odgovor",
      label: "Odgovor uredništva",
      ...editorReplyEmail({
        reply:
          "Hvala, imaš prav. Letnica pri Časovnici je bila napačna, popravili smo jo in točke so ti priznane.\n\nLep dan še naprej.",
        original: "Mislim, da je pri današnji Časovnici napačna letnica pri prvem dogodku.",
      }),
    },
    {
      key: "odstop",
      label: "Potrdilo o odstopu",
      ...withdrawalReceiptEmail({
        name: "Ana Primer",
        email: "ana@primer.si",
        order: "TOP-2026-0042",
        when,
      }),
    },
    {
      key: "pripravljenost",
      label: "Interno: pripravljenost",
      ...readinessAlertEmail({
        date: "2026-12-30",
        dateLabel: "sreda, 30. decembra",
        ready: true,
        repaired: true,
        rows: [
          { label: "Povezave", source: "urejeno", ok: true },
          { label: "Časovnica", source: "sos", ok: true, note: "Kopija iz zaloge" },
          { label: "Vijuga", source: "urejeno", ok: true },
          { label: "Odmev", source: "urejeno", ok: true },
          { label: "Planinka", source: "urejeno", ok: true },
        ],
      }),
    },
    {
      key: "sporocilo",
      label: "Interno: sporočilo igralca",
      ...internalEmail({
        subject: "Prijava napake — casovnica",
        eyebrow: "Prijava napake",
        title: "Igralec je prijavil napako",
        rows: [
          ["Igra", "casovnica"],
          ["Izdaja", "2026-12-29"],
          ["Odgovor na", "igralec@primer.si"],
        ],
        body: "Mislim, da je pri današnji Časovnici napačna letnica pri prvem dogodku.",
        cta: { label: "Odgovori v adminu", href: `${SITE}/admin` },
      }),
    },
  ];
  // Predogled: slike z lokalnega strežnika.
  const fixAssets = (html: string) => (assetBase === SITE ? html : html.replaceAll(`${SITE}/email/`, `${assetBase}/email/`));
  return [...reminders, ...other].map((x) => ({ ...x, html: fixAssets(x.html) }));
}
