import { useEffect, useState } from "react";
import { getStreakState } from "@/lib/streak.functions";
import { readStreakMirror, writeStreakMirror } from "@/lib/streak-client";

function dniLabel(n: number) {
  return n === 1 ? "1 DAN" : `${n} DNI`;
}

interface State {
  current: number;
  longest: number;
  pauses: number;
  totalActiveDays: number;
}

/** Diskreten napis "NIZ · X DNI" + minimalističen bottom sheet s podrobnostmi. */
export function StreakLabel({ playerId }: { playerId: string }) {
  const [s, setS] = useState<State | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const m = readStreakMirror();
    if (m) setS({ current: m.current, longest: m.longest, pauses: m.pauses, totalActiveDays: m.totalActiveDays });
    function onState(e: Event) {
      const d = (e as CustomEvent).detail as State;
      setS({ current: d.current, longest: d.longest, pauses: d.pauses, totalActiveDays: d.totalActiveDays });
    }
    window.addEventListener("top5:streak-state", onState as EventListener);
    return () => window.removeEventListener("top5:streak-state", onState as EventListener);
  }, []);

  useEffect(() => {
    if (!playerId) return;
    getStreakState({ data: { playerId } })
      .then((r) => {
        setS({ current: r.current, longest: r.longest, pauses: r.pauses, totalActiveDays: r.totalActiveDays });
        writeStreakMirror({
          current: r.current,
          longest: r.longest,
          pauses: r.pauses,
          totalActiveDays: r.totalActiveDays,
          edition: r.lastEdition,
        });
      })
      .catch(() => {});
  }, [playerId]);

  const show = !!s && s.current > 0;

  return (
    <>
      {/* Fiksna višina prepreči premik postavitve, tudi ko niza še ni. */}
      <div className="flex h-[17px] items-center justify-end">
        {show && (
          <button
            onClick={() => setOpen(true)}
            className="flex items-baseline gap-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground hover:text-foreground"
          >
            <span>Niz</span>
            <span className="font-serif text-[17px] font-black normal-case tracking-normal text-foreground">{s?.current}</span>
          </button>
        )}
      </div>

      {open && s && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-foreground/20"
          onClick={() => setOpen(false)}>
          <div
            className="w-full max-w-md border-t border-foreground bg-background p-6 motion-safe:animate-[t5up_200ms_ease-out]"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 24px)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="eyebrow text-muted-foreground">TVOJ NIZ</div>
            <div className="mt-4 grid grid-cols-2 gap-y-5">
              <Stat value={dniLabel(s.current)} label="Trenutni niz" />
              <Stat value={dniLabel(s.longest)} label="Najdaljši niz" />
              <Stat value={`${s.pauses} / 2`} label="Premora" />
              <Stat value={String(s.totalActiveDays)} label="Aktivnih dni" />
            </div>
            <p className="mt-5 font-serif text-sm text-muted-foreground">
              Za nadaljevanje niza je dovolj, da se vsak dan vrneš in dejansko poskusiš eno od
              petih dnevnih iger.
            </p>
            <button
              onClick={() => setOpen(false)}
              className="mt-5 w-full border border-foreground py-2.5 eyebrow"
            >
              Zapri
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="font-serif text-2xl font-black tabular-nums leading-none">{value}</div>
      <div className="mt-1 text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}
