import { useEffect, useMemo, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { StreakFlame } from "@/components/StreakFlame";
import { getPuzzleDate } from "@/lib/time";
import { celebrationBusy, notifyMoments, onMoments } from "@/lib/moments";
import { playAwardCue, type AwardTier } from "@/lib/celebrationAudio";

/** Pojavna obvestila niza (prototip v4, zasloni 51-*). */
export type MomentKind = "first" | "day" | "freeze" | "milestone" | "back";
export interface StreakMomentData {
  kind: MomentKind;
  current: number;
  longest: number;
  pauses: number;
  /** Ob tem dnevu je igralec prislužil novo zamrznitev. */
  freezeAwarded?: boolean;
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

/* ------------------------------------------------------------------ */
/* Nagrade: vsaka svoj zaslon, od največje do najmanjše.                  */
/* ------------------------------------------------------------------ */

interface Award {
  tier: AwardTier;
  eyebrow: string;
  title: string;
  body: string;
  note?: string;
  medal?: { num: string; name: string; label: string };
  flame?: { from: number; to: number } | "ice";
  link?: boolean;
}

export function buildAwards(d: StreakMomentData): Award[] {
  const { kind, current, longest, pauses } = d;
  const out: Award[] = [];
  const nm = nextMedal(current);
  const towardMedal = nm ? `Še ${dni(nm[0] - current)} do medalje ${nm[1]}.` : "";

  // 1) Medalja — največja nagrada.
  if (kind === "milestone") {
    const name = medalFor(current);
    const [t, b] = MILESTONE_COPY[current] ?? [
      `${dni(current)} zapored!`,
      "Nov mejnik v tvoji zbirki.",
    ];
    if (name)
      out.push({
        tier: "medal",
        eyebrow: "Nova medalja",
        title: t,
        body: b,
        medal: { num: String(current), name, label: "Medalja" },
        link: true,
      });
  } else if (kind === "back") {
    out.push({
      tier: "medal",
      eyebrow: "Medalja za vrnitev",
      title: "Lepo, da si spet tu",
      body:
        longest > 1
          ? `Tvoj najdaljši niz, ${dni(longest)}, ostane v zbirki. Danes se začne nov.`
          : "Danes se začne nov niz.",
      medal: { num: "P", name: "Povratnik", label: "Medalja" },
      link: true,
    });
  }

  // 2) Niz — dnevna nagrada.
  if (kind === "freeze") {
    out.push({
      tier: "freeze",
      eyebrow: "Včeraj",
      title: "Tvoj niz je varen",
      body: `Zamrznitev je ohranila vseh ${dni(current)}. ${pauses > 0 ? `Imaš jih še ${pauses}.` : "Zamrznitev ti trenutno ni ostalo."}`,
      note: "Novo zamrznitev dobiš po vsakih petih dneh igranja.",
      flame: "ice",
    });
  } else if (current <= 1 || kind === "first" || kind === "back") {
    out.push({
      tier: "streak",
      eyebrow: "Dan 1",
      title: "Prvi plamen gori",
      body: "Današnje igranje šteje v tvoj niz. Jutri ob 5.00 pridejo nove uganke in plamen zraste.",
      flame: { from: 0, to: Math.max(1, current) },
    });
  } else {
    out.push({
      tier: "streak",
      eyebrow: `Dan ${current}`,
      title: `${dni(current)} zapored`,
      body: towardMedal || "Vsak dan malo močneje.",
      flame: { from: current - 1, to: current },
    });
  }

  // 3) Nova zamrznitev — najmanjša nagrada.
  if (d.freezeAwarded && kind !== "freeze") {
    out.push({
      tier: "freeze",
      eyebrow: "Nova zamrznitev",
      title: "Zamrznitev je shranjena",
      body: "Tvoj niz zdaj prenese en prost dan. Shraniš lahko dve.",
      flame: "ice",
    });
  }
  return out;
}

const HAPTIC: Record<AwardTier, number[]> = {
  medal: [40, 60, 40, 60, 160],
  streak: [30, 40, 60],
  freeze: [20],
};

function buzz(pattern: number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ni podprto */
  }
}

/** Število, ki se zavrti od prejšnjega na novo. */
function RollingNumber({ from, to }: { from: number; to: number }) {
  const [v, setV] = useState(from);
  useEffect(() => {
    setV(from);
    const t = setTimeout(() => setV(to), 650);
    return () => clearTimeout(t);
  }, [from, to]);
  return (
    <span key={v} className="t5-award-roll inline-block">
      {v}
    </span>
  );
}

const CONFETTI = ["povezave", "casovnica", "vijuga", "odmev", "planinka"];

function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        color: CONFETTI[i % CONFETTI.length],
        x: (((i * 37) % 100) - 50) * 3.2,
        y: -140 - ((i * 53) % 160),
        r: (i * 47) % 360,
        d: 60 + ((i * 29) % 420),
        w: i % 3 === 0 ? 10 : 7,
      })),
    [],
  );
  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2">
      {bits.map((b, i) => (
        <span
          key={i}
          className="t5-award-confetti absolute block rounded-[2px]"
          style={
            {
              width: b.w,
              height: b.w * 0.45,
              background: `var(--${b.color})`,
              "--tx": `${b.x}px`,
              "--ty": `${b.y}px`,
              "--rot": `${b.r + 540}deg`,
              animationDelay: `${b.d}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

function AwardVisual({ award }: { award: Award }) {
  if (award.tier === "medal" && award.medal) {
    return (
      <div className="relative grid h-[220px] w-full place-items-center">
        <span aria-hidden className="t5-award-rays absolute size-[260px] rounded-full" />
        <Confetti />
        <div className="t5-award-medal relative grid size-[148px] place-items-center rounded-full">
          <span
            aria-hidden
            className="absolute inset-0 rounded-full"
            style={{
              background:
                "radial-gradient(circle at 35% 30%, #ffe08a, var(--flame-core) 55%, #e8a520)",
              boxShadow: "0 0 0 6px var(--flame), 0 14px 30px rgba(232,96,28,.35)",
            }}
          />
          <span
            aria-hidden
            className="absolute inset-[12px] rounded-full border-2 border-dashed"
            style={{ borderColor: "rgba(42,20,8,.35)" }}
          />
          <span
            aria-hidden
            className="t5-award-shine absolute inset-0 overflow-hidden rounded-full"
          />
          <span
            className="relative font-serif text-[52px] font-black leading-none"
            style={{ color: "var(--flame-ink)" }}
          >
            {award.medal.num}
          </span>
        </div>
      </div>
    );
  }
  if (award.flame === "ice") {
    return (
      <div className="relative grid h-[180px] w-full place-items-center">
        <span
          className="t5-award-ice grid size-[120px] place-items-center rounded-full font-serif text-[64px] font-black leading-none"
          style={{ background: "#e3f1fb", color: "#2b6a99", boxShadow: "0 0 0 5px #b9dcf2" }}
        >
          ✱
        </span>
      </div>
    );
  }
  const f = award.flame as { from: number; to: number };
  return (
    <div className="relative grid h-[200px] w-full place-items-center">
      <span aria-hidden className="t5-award-glow absolute size-[180px] rounded-full" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          aria-hidden
          className="t5-award-spark absolute size-1.5 rounded-full"
          style={
            {
              background: i % 2 ? "var(--flame)" : "var(--flame-core)",
              "--sx": `${(i - 2.5) * 22}px`,
              animationDelay: `${450 + i * 70}ms`,
            } as React.CSSProperties
          }
        />
      ))}
      <div className="t5-award-flame relative">
        <StreakFlame value="" size={140} />
        <span
          className="absolute inset-x-0 bottom-[30px] text-center font-serif text-[38px] font-black leading-none"
          style={{ color: "var(--flame-ink)" }}
        >
          <RollingNumber from={f.from} to={f.to} />
        </span>
      </div>
    </div>
  );
}

export function StreakMoment() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [data, setData] = useState<StreakMomentData | null>(null);
  const [step, setStep] = useState(0);
  const [held, setHeld] = useState(true);
  const inGame = path.startsWith("/igra") || path.startsWith("/admin");

  useEffect(() => {
    const load = () => {
      setData(readPending());
      // Nagrade vedno počakajo na 5/5.
      setHeld(celebrationBusy());
    };
    load();
    window.addEventListener("top5:streak-moment", load);
    const off = onMoments(load);
    return () => {
      window.removeEventListener("top5:streak-moment", load);
      off();
    };
  }, [path]);

  const awards = useMemo(() => (data ? buildAwards(data) : []), [data]);
  const visible = !!data && !inGame && !held && awards.length > 0;
  const award = visible ? awards[Math.min(step, awards.length - 1)] : null;

  useEffect(() => {
    if (!award) return;
    const t = setTimeout(
      () => {
        playAwardCue(award.tier);
        buzz(HAPTIC[award.tier]);
      },
      award.tier === "medal" ? 420 : 260,
    );
    return () => clearTimeout(t);
  }, [award]);

  useEffect(() => {
    if (!visible) return;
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
    setStep(0);
    requestAnimationFrame(notifyMoments);
  }

  if (!award) return null;
  const last = step >= awards.length - 1;
  const cta = last
    ? award.tier === "streak" && data?.current === 1
      ? "Se vidiva jutri"
      : "Odlično"
    : "Naprej";

  return (
    <div
      data-award
      role="dialog"
      aria-modal="true"
      aria-labelledby="award-title"
      className={`fixed inset-0 z-[80] flex flex-col text-foreground motion-safe:animate-[t5fade_220ms_ease-out] ${award.tier === "medal" ? "t5-award-bg-medal" : "bg-background"}`}
      style={{
        paddingTop: "env(safe-area-inset-top, 0px)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      <div key={step} className="mx-auto flex h-full w-full max-w-md flex-col px-6">
        <div className="flex items-center justify-between pt-6">
          <span className="eyebrow">{award.eyebrow}</span>
          <div className="flex items-center gap-4">
            {awards.length > 1 && (
              <span className="flex gap-1.5" aria-label={`Nagrada ${step + 1} od ${awards.length}`}>
                {awards.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all ${i === step ? "w-5 bg-foreground" : "w-1.5 bg-foreground/25"}`}
                  />
                ))}
              </span>
            )}
            <button onClick={close} className="eyebrow" aria-label="Zapri nagrade">
              Zapri ✕
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <AwardVisual award={award} />
          {award.medal && (
            <p
              className="t5-award-rise mt-3 font-serif text-[22px] font-black"
              style={{ animationDelay: "650ms" }}
            >
              {award.medal.name}
            </p>
          )}
          <h2
            id="award-title"
            className={`t5-award-rise font-serif font-black leading-tight ${award.tier === "medal" ? "mt-6 text-[34px]" : award.tier === "streak" ? "mt-8 text-[32px]" : "mt-6 text-[26px]"}`}
            style={{ animationDelay: award.tier === "medal" ? "780ms" : "380ms" }}
          >
            {award.title}
          </h2>
          <p
            className="t5-award-rise mt-3 max-w-[320px] text-[16px] leading-snug"
            style={{ animationDelay: award.tier === "medal" ? "880ms" : "460ms" }}
          >
            {award.body}
          </p>
          {award.note && <p className="mt-5 text-[13px] text-muted-foreground">{award.note}</p>}
        </div>

        <div className="space-y-3 pb-6">
          <button
            onClick={() => (last ? close() : setStep((s) => s + 1))}
            className="h-12 w-full rounded-[var(--r-btn)] bg-foreground text-[16px] font-bold text-background"
          >
            {cta}
          </button>
          {award.link && (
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
