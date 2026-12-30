import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { getStreakState } from "@/lib/streak.functions";
import { readStreakMirror, writeStreakMirror } from "@/lib/streak-client";
import { Flame } from "lucide-react";

export function dniLabel(n: number) {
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

  useEffect(() => {
    const m = readStreakMirror();
    if (m)
      setS({
        current: m.current,
        longest: m.longest,
        pauses: m.pauses,
        totalActiveDays: m.totalActiveDays,
      });
    function onState(e: Event) {
      const d = (e as CustomEvent).detail as State;
      setS({
        current: d.current,
        longest: d.longest,
        pauses: d.pauses,
        totalActiveDays: d.totalActiveDays,
      });
    }
    window.addEventListener("top5:streak-state", onState as EventListener);
    return () => window.removeEventListener("top5:streak-state", onState as EventListener);
  }, []);

  useEffect(() => {
    if (!playerId) return;
    getStreakState({ data: { playerId } })
      .then((r) => {
        setS({
          current: r.current,
          longest: r.longest,
          pauses: r.pauses,
          totalActiveDays: r.totalActiveDays,
        });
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

  return (
    <>
      {/* Fiksna višina prepreči premik postavitve, tudi ko niza še ni. */}
      <div className="flex h-[17px] items-center justify-end">
        <Link
          to="/niz"
          aria-label="Moj niz"
          className="flex items-center gap-1 text-[11px] font-bold uppercase text-muted-foreground hover:text-foreground"
        >
          <Flame aria-hidden className="size-3 fill-[var(--flame)] stroke-[var(--flame)]" />
          <span>Niz</span>
          <span className="font-serif text-[17px] font-black normal-case tracking-normal text-foreground">
            {s?.current ?? 0}
          </span>
        </Link>
      </div>
    </>
  );
}
