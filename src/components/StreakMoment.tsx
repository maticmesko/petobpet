import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { StreakFlame } from "@/components/StreakFlame";
import { getPuzzleDate } from "@/lib/time";

/** Pojavna obvestila niza (prototip v4, zasloni 51-*). */
export type MomentKind = "first" | "day" | "freeze" | "milestone" | "back";
export interface StreakMomentData {
  kind: MomentKind;
  current: number;
  longest: number;
  pauses: number;
  edition: string;
}

const KEY = "t5:streakMoment";
const SEEN = "t5:streakMomentSeen";

const MEDALS: Array<[number, string]> = [
  [3, "Zagon"],
  [7, "Teden"],
  [14, "Dva tedna"],
  [30, "Mesec"],
  [50, "Petdeset"],
  [100, "Stotica"],
  [200, "Dvesto"],
  [365, "Leto"],
];
export const medalFor = (n: number) => MEDALS.find(([d]) => d === n)?.[1] ?? null;
const nextMedal = (n: number) => MEDALS.find(([d]) => d > n) ?? null;

function dni(n: number) {
  const m100 = n % 100;
  if (m100 === 1) return `${n} dan`;
  if (m100 === 2) return `${n} dneva`;
  if (m100 === 3 || m100 === 4) return `${n} dni`;
  return `${n} dni`;
}

const MILESTONE_COPY: Record<number, [string, string]> = {
  3: ["Tri dni zapored!", "Prva medalja je tvoja. Tako se začne vsaka dobra navada."],
  7: ["Cel teden!", "Sedem juter, petintrideset ugank. Medalja Teden gre v tvojo zbirko."],
  14: ["Dva tedna!", "Štirinajst juter zapored. Navada je postala ritual."],
  30: ["Mesec dni zapored", "Trideset dni brez izjeme. To zmore malokdo, ti si med njimi."],
  50: ["Petdeset dni!", "Dvesto petdeset rešenih ugank. Plamen je pravi kres."],
  100: ["Sto dni!", "Petsto rešenih ugank. Medalja Stotica in posebno mesto v zbirki."],
  200: ["Dvesto dni!", "Tisoč ugank. Tvoj plamen gori že več kot pol leta."],
  365: ["Celo leto!", "Vsako jutro, eno leto. Medalja Leto je najredkejša v zbirki."],
};

/** Shrani obvestilo za prikaz na naslovnici (ne prekinja igre). */
export function queueStreakMoment(d: Omit<StreakMomentData, "edition">) {
  try {
    const edition = getPuzzleDate();
    if (window.localStorage.getItem(SEEN) === edition) return;
    window.localStorage.setItem(KEY, JSON.stringify({ ...d, edition }));
    window.dispatchEvent(new Event("top5:streak-moment"));
  } catch {
    /* ignore */
  }
}

function readPending(): StreakMomentData | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as StreakMomentData;
    if (d.edition !== getPuzzleDate()) {
      window.localStorage.removeItem(KEY);
      return null;
    }
    return d;
  } catch {
    return null;
  }
}

export function StreakMoment() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [data, setData] = useState<StreakMomentData | null>(null);
  const inGame =
    path.startsWith("/igra") ||
    path.startsWith("/krizanka") ||
    path.startsWith("/kraljice") ||
    path.startsWith("/puscice") ||
    path.startsWith("/igra/") ||
    path.startsWith("/sudoku") ||
    path.startsWith("/admin");

  useEffect(() => {
    const load = () => setData(readPending());
    load();
    window.addEventListener("top5:streak-moment", load);
    return () => window.removeEventListener("top5:streak-moment", load);
  }, [path]);

  useEffect(() => {
    if (!data || inGame) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function close() {
    try {
      window.localStorage.removeItem(KEY);
      if (data) window.localStorage.setItem(SEEN, data.edition);
    } catch {
      /* ignore */
    }
    setData(null);
  }

  if (!data || inGame) return null;
  const { kind, current, longest, pauses } = data;

  let eyebrow = `DAN ${current}`;
  let title = "";
  let body = "";
  let medal: { label: string; name: string; num: string } | null = null;
  let note: string | null = null;
  let cta = "Odlično";
  let flameValue: number | string = current;

  if (kind === "first") {
    title = "Prvi plamen gori";
    body =
      "Današnje igranje šteje v tvoj niz. Jutri ob 5:00 pridejo nove uganke in plamen bo zrasel.";
    cta = "Se vidiva jutri";
  } else if (kind === "day") {
    const nm = nextMedal(current);
    title = `${dni(current)} zapored`;
    body = nm
      ? `Vsak dan malo močneje. Še ${dni(nm[0] - current)} do medalje ${nm[1]}.`
      : "Vsak dan malo močneje.";
  } else if (kind === "freeze") {
    eyebrow = "VČERAJ";
    title = "Tvoj niz je varen";
    body = `Včeraj te ni bilo, zato je zamrznitev ohranila vseh ${dni(current)}. ${pauses > 0 ? `Imaš jih še ${pauses}.` : "Zamrznitev ti trenutno ni ostalo."}`;
    note = "Novo zamrznitev dobiš po vsakih petih dneh igranja.";
    cta = "Nadaljuj";
    flameValue = "✱";
  } else if (kind === "milestone") {
    eyebrow = "MEJNIK";
    const [t, b] = MILESTONE_COPY[current] ?? [
      `${dni(current)} zapored!`,
      "Nov mejnik v tvoji zbirki.",
    ];
    title = t;
    body = b;
    const name = medalFor(current);
    if (name) medal = { label: "NOVA MEDALJA", name, num: String(current) };
  } else if (kind === "back") {
    eyebrow = "DOBRODOŠEL NAZAJ";
    title = "Lepo, da si spet tu";
    body =
      longest > 1
        ? `Danes prižgeš nov plamen. Tvoj najdaljši niz, ${dni(longest)}, ostane v zbirki.`
        : "Danes prižgeš nov plamen.";
    medal = { label: "MEDALJA ZA VRNITEV", name: "Povratnik", num: "P" };
    cta = "Začni nov niz";
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="streak-moment-title"
      className="fixed inset-0 z-[80] flex flex-col bg-background text-foreground motion-safe:animate-[t5fade_220ms_ease-out]"
      style={{
        paddingTop: "env(safe-area-inset-top, 0px)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      <div className="mx-auto flex h-full w-full max-w-md flex-col px-6">
        <div className="flex items-center justify-between pt-6">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em]">{eyebrow}</span>
          <button onClick={close} className="text-[11px] font-bold uppercase tracking-[0.12em]">
            Zapri ✕
          </button>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <StreakFlame value={flameValue} size={150} />
          <h2
            id="streak-moment-title"
            className="mt-12 font-serif text-[32px] font-black leading-tight"
          >
            {title}
          </h2>
          <p className="mt-3 max-w-[320px] text-[16px] leading-snug">{body}</p>

          {medal && (
            <div className="mt-8 flex w-full items-center gap-4 rounded-[14px] border border-border px-4 py-3.5 text-left">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-muted-foreground font-serif text-[18px] font-black text-muted-foreground">
                {medal.num}
              </span>
              <span>
                <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  {medal.label}
                </span>
                <span className="block text-[17px] font-bold">{medal.name}</span>
              </span>
            </div>
          )}
          {note && <p className="mt-6 text-[13px] text-muted-foreground">{note}</p>}
        </div>

        <div className="space-y-3 pb-6">
          <button
            onClick={close}
            className="h-[52px] w-full rounded-[12px] text-[16px] font-bold"
            style={{ background: "var(--flame-core)", color: "var(--flame-ink)" }}
          >
            {cta}
          </button>
          {(kind === "milestone" || kind === "back") && (
            <Link
              to="/niz"
              onClick={close}
              className="block text-center text-[13px] font-bold underline-offset-4 hover:underline"
            >
              Odpri moj niz ›
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
