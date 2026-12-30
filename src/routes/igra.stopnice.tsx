import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { GameActionBar } from "@/components/GameActionBar";
import { ACTION_BTN_OUTLINE, HintButton } from "@/components/HintButton";
import { ExtraGamePage, extraRouteOptions, type ExtraApi } from "@/components/extra/ExtraGamePage";
import { Button } from "@/components/ui/button";
import { buzz, tone } from "@/lib/extra/sound";
import {
  allSolved,
  backspace,
  clearWord,
  differsByOne,
  fullOrder,
  hintStopnice,
  initialStopnice,
  letters,
  moveWord,
  solveWord,
  typeLetter,
  type StopnicePuzzle,
  type StopniceState,
} from "@/lib/extra/stopnice";

export const Route = createFileRoute("/igra/stopnice")({
  ...extraRouteOptions(
    "stopnice",
    "Od vrha do dna v petih korakih. Vsaka beseda spremeni natanko eno črko.",
  ),
  component: StopnicePage,
});
const ROWS = [
  ["E", "R", "T", "Z", "U", "I", "O", "P", "Š"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L", "Č"],
  ["Ž", "C", "V", "B", "N", "M", "⌫"],
];
const ABC = new Set(ROWS.flat().filter((k) => k !== "⌫"));

function StopnicePage() {
  return (
    <ExtraGamePage<StopnicePuzzle, StopniceState>
      game="stopnice"
      initial={(p) => initialStopnice(p)}
      isValid={(s, p) =>
        Array.isArray(s.order) && s.order.length === 5 && s.order.every((w) => p.chain.includes(w))
      }
      fact={() => "5 stopnic · ~3 min"}
      heading={() => null}
      result={({ st, hints }, p) => ({
        mistakes: st.reveals,
        metric: {
          title: String(st.reveals),
          body: `Od ${p.chain[0]} do ${p.chain[6]} v petih stopnicah${hints || st.reveals ? "." : ", brez pomoči."}`,
        },
      })}
    >
      {(api) => <StopniceBoard {...api} />}
    </ExtraGamePage>
  );
}

function StopniceBoard({
  puzzle: p,
  st,
  done,
  set,
  finish,
  restart,
}: ExtraApi<StopnicePuzzle, StopniceState>) {
  const [msg, setMsg] = useState<string | null>(null);
  const [shake, setShake] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const ordering = allSolved(p, st),
    seq = fullOrder(p, st);

  function apply(next: StopniceState, hint = false) {
    if (next.won) {
      [523, 659, 784, 1046.5].forEach((f, i) => tone(f, 0.4, 0.09, i * 0.09));
      finish(next, { hint });
    } else set(next, { hint });
  }
  function type(ch: string) {
    if (done || ordering || shake) return;
    const before = Object.keys(st.solved).length;
    const r = typeLetter(p, st, ch);
    if (r.wrong) {
      set(r.state);
      setShake(st.sel);
      setMsg("Ni prava beseda. Poskusi znova.");
      tone(200, 0.16, 0.07);
      buzz(40);
      timer.current = setTimeout(() => {
        setShake(null);
        set(clearWord(r.state));
      }, 450);
      return;
    }
    if (Object.keys(r.state.solved).length > before) {
      tone(620 + before * 60, 0.16, 0.08, 0, "sine");
      setMsg(null);
    } else tone(420, 0.04, 0.03);
    apply(r.state);
  }
  function erase() {
    if (!done && !ordering && !shake) set(backspace(st));
  }

  const handlers = useRef({ type, erase });
  handlers.current = { type, erase };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('[role="dialog"]:not([data-nonmodal])')
      )
        return;
      const k = e.key.toUpperCase();
      if (k === "BACKSPACE") {
        e.preventDefault();
        handlers.current.erase();
      } else if (ABC.has(k)) handlers.current.type(k);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const selIndex = seq.indexOf(st.sel);
  return (
    <>
      <p aria-live="polite" className="min-h-[1.5em] text-center text-[15px] leading-[1.4]">
        {done
          ? "Lestev drži."
          : (msg ??
            (ordering
              ? "Razvrsti besede: sosednji se razlikujeta v eni črki."
              : "Tapni stopnico in vpiši besedo iz namiga."))}
      </p>
      <ol className="flex flex-col gap-1.5">
        {seq.map((w, i) => {
          const anchor = i === 0 || i === seq.length - 1,
            how = st.solved[w],
            known = anchor || !!how;
          const selected = !anchor && !ordering && st.sel === w,
            link = i > 0 && differsByOne(seq[i - 1], w);
          const chars = known ? letters(w) : st.guess[w],
            cursor = selected && !how ? chars.findIndex((c) => !c) : -1;
          const label = anchor
            ? `${i === 0 ? "Vrh" : "Dno"}: ${w}`
            : how
              ? `${i}. stopnica, rešena: ${w}`
              : `${i}. stopnica. Namig: ${p.clues[w]}`;
          return (
            <li
              key={w}
              className={`relative ${shake === w ? "motion-safe:animate-[shk_0.4s_ease-in-out]" : ""}`}
            >
              {ordering && i > 0 && (
                <span
                  className="absolute -top-[5px] left-1/2 z-[1] h-1 w-7 -translate-x-1/2 rounded-sm"
                  style={{ background: link ? "var(--planinka)" : "var(--destructive)" }}
                >
                  <span className="sr-only">{link ? "Povezava drži" : "Povezava ne drži"}</span>
                </span>
              )}
              <div
                className="grid h-[52px] grid-cols-[30px_minmax(0,1fr)_64px] items-center gap-2 rounded-[14px] border px-2.5"
                style={{
                  borderColor: selected
                    ? "var(--foreground)"
                    : anchor || done
                      ? "var(--stopnice)"
                      : "var(--border)",
                  background:
                    anchor || done
                      ? "var(--stopnice-soft)"
                      : how && !ordering
                        ? "var(--muted)"
                        : "var(--card)",
                }}
              >
                <span
                  aria-hidden
                  className="grid size-[30px] place-items-center rounded-[10px] text-[11px] font-extrabold"
                  style={{
                    background:
                      anchor || how
                        ? how === "razkrito"
                          ? "var(--muted-foreground)"
                          : "var(--stopnice)"
                        : "var(--muted)",
                    color: anchor || how ? "var(--background)" : undefined,
                  }}
                >
                  {anchor ? (i === 0 ? "VRH" : "DNO") : how ? "✓" : i}
                </span>
                <button
                  type="button"
                  disabled={known || done}
                  aria-label={label}
                  aria-pressed={selected}
                  onClick={() => {
                    set({ ...st, sel: w });
                    setMsg(null);
                  }}
                  className="flex h-full items-center justify-center gap-1.5 disabled:cursor-default"
                >
                  {chars.map((ch, k) => {
                    const changed = ordering && link && letters(seq[i - 1])[k] !== ch;
                    return (
                      <span
                        key={k}
                        aria-hidden
                        className="grid size-[38px] place-items-center rounded-[6px] font-serif text-[22px] font-bold"
                        style={{
                          background: changed
                            ? "var(--stopnice)"
                            : anchor
                              ? "var(--card)"
                              : "var(--muted)",
                          color: changed ? "var(--background)" : undefined,
                          boxShadow: k === cursor ? "inset 0 0 0 2px var(--foreground)" : undefined,
                        }}
                      >
                        {ch}
                      </span>
                    );
                  })}
                </button>
                {ordering && !anchor && !done ? (
                  <span className="grid grid-cols-2">
                    <button
                      type="button"
                      aria-label={`Premakni ${w} navzgor`}
                      disabled={i === 1}
                      onClick={() => {
                        tone(500, 0.05, 0.04);
                        apply(moveWord(p, st, w, -1));
                      }}
                      className="h-[44px] text-[15px] disabled:opacity-25"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      aria-label={`Premakni ${w} navzdol`}
                      disabled={i === seq.length - 2}
                      onClick={() => {
                        tone(440, 0.05, 0.04);
                        apply(moveWord(p, st, w, 1));
                      }}
                      className="h-[44px] text-[15px] disabled:opacity-25"
                    >
                      ▼
                    </button>
                  </span>
                ) : (
                  <span />
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="text-pretty rounded-[10px] px-3 py-2 text-center text-[13px] leading-[1.4] text-muted-foreground">
        <b className="text-foreground">Vrh + dno:</b> {p.combo}
      </p>
      {!done && (
        <GameActionBar>
          {!ordering && (
            <div
              className="-mx-1 mb-2.5 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 rounded-[10px] px-3.5 py-2.5"
              style={{ background: "var(--stopnice-soft)" }}
            >
              <span className="text-[15px] font-extrabold">{selIndex}</span>
              <span className="text-pretty text-[15px] leading-[1.3]">{p.clues[st.sel]}</span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <HintButton
              disabled={!!shake}
              onUse={() => {
                setMsg(null);
                tone(560, 0.1, 0.06, 0, "sine");
                apply(hintStopnice(p, st), true);
              }}
            />
            {ordering ? (
              <Button variant="outline" size="xl" className={ACTION_BTN_OUTLINE} onClick={restart}>
                Znova
              </Button>
            ) : (
              <Button
                variant="outline"
                size="xl"
                className={ACTION_BTN_OUTLINE}
                disabled={!!shake}
                onClick={() => {
                  setMsg(null);
                  apply({ ...solveWord(p, st, st.sel, "razkrito"), reveals: st.reveals + 1 }, true);
                }}
              >
                Razkrij
              </Button>
            )}
          </div>
          {!ordering && (
            <div
              className="-mx-3 mt-2.5 flex flex-col gap-1.5"
              role="group"
              aria-label="Tipkovnica"
            >
              {ROWS.map((row) => (
                <div key={row[0]} className="flex justify-center gap-1">
                  {row.map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-label={k === "⌫" ? "Zbriši črko" : k}
                      onClick={() => (k === "⌫" ? erase() : type(k))}
                      className="h-11 max-w-[44px] flex-1 rounded-[6px] border border-border bg-card text-[15px] font-bold active:opacity-60"
                    >
                      {k}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </GameActionBar>
      )}
    </>
  );
}
