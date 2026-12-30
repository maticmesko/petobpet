import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { GameActionBar } from "@/components/GameActionBar";
import { ACTION_BTN, ACTION_BTN_OUTLINE, HintButton } from "@/components/HintButton";
import { ExtraGamePage, extraRouteOptions, type ExtraApi } from "@/components/extra/ExtraGamePage";
import { Lives } from "@/components/extra/Lives";
import { Button } from "@/components/ui/button";
import {
  guessNit,
  hintNit,
  initialNit,
  NIT_LIVES,
  type NitPuzzle,
  type NitState,
} from "@/lib/extra/nit";
import { buzz, tone } from "@/lib/extra/sound";

export const Route = createFileRoute("/igra/nit")({
  ...extraRouteOptions(
    "nit",
    "Pet besed, ena skupna nit. Ugani, kaj jih povezuje, preden se odkrijejo vse.",
  ),
  component: NitPage,
});

const PRAISE = ["Na prvo žogo.", "Ostro.", "Ujeto.", "Za las.", "V zadnjem hipu."];

function NitPage() {
  return (
    <ExtraGamePage<NitPuzzle, NitState>
      game="nit"
      initial={initialNit}
      isValid={(s) => Array.isArray(s.guesses) && s.open >= 1}
      fact={() => "5 besed · ~2 min"}
      heading={() => null}
      result={({ st }, p) => ({
        mistakes: st.miss,
        shareLine: `${"🟥".repeat(st.won ? st.open - 1 : 5)}${st.won ? "🧵" : ""} ${st.won ? st.open : "X"}/5`,
        metric: {
          title: st.won ? `${st.open}/5` : "X/5",
          body: st.won ? `${PRAISE[st.open - 1]} ${p.answer}.` : `Skupna nit: ${p.answer}.`,
        },
      })}
    >
      {(api) => <NitBoard {...api} />}
    </ExtraGamePage>
  );
}

function NitBoard({ puzzle: p, st, done, set, finish }: ExtraApi<NitPuzzle, NitState>) {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<{ t: string; near?: boolean } | null>(null);
  const shown = done ? p.words.length : st.open;

  function guess() {
    const r = guessNit(p, st, text);
    if (!r) return;
    setText("");
    if (r.kind === "won") {
      tone(740, 0.18, 0.11, 0, "sine");
      tone(988, 0.22, 0.09, 0.08, "sine");
      buzz([30, 40, 120]);
      setMsg(null);
      finish(r.state);
      return;
    }
    if (r.kind !== "repeat") {
      tone(220, 0.14, 0.07);
      buzz(40);
    }
    setMsg({ t: r.reply, near: r.kind === "near" });
    if (r.over) finish(r.state, { solved: false });
    else set(r.state);
  }
  function hint() {
    const next = hintNit(p, st);
    if (!next) {
      setMsg({
        t:
          st.open >= p.words.length
            ? "Vse besede so že odkrite."
            : "Ostal ti je zadnji poskus, namig ni več mogoč.",
      });
      return;
    }
    tone(660, 0.12, 0.08, 0, "sine");
    set(next, { hint: true });
    setMsg({ t: "Nova beseda. Porabil si en poskus.", near: true });
  }

  return (
    <>
      <h2 className="border-b border-foreground pb-3 text-center font-serif text-[26px] font-black leading-[1.05]">
        Kaj jih povezuje?
      </h2>
      <ol className="overflow-hidden rounded-[14px] border border-border bg-card">
        {p.words.map((w, i) => {
          const open = i < shown,
            late = done && i >= st.open;
          return (
            <li
              key={w}
              className="grid min-h-[54px] grid-cols-[44px_minmax(0,1fr)_44px] items-center border-border motion-safe:transition-colors"
              style={{
                borderTopWidth: i ? 1 : 0,
                background: open ? "var(--card)" : "var(--muted)",
              }}
            >
              <Thread
                up={open && i > 0}
                down={open && (i < shown - 1 || done)}
                dot={open ? (late ? "var(--muted-foreground)" : "var(--nit)") : "var(--border)"}
              />
              {open ? (
                <span
                  className={`truncate text-center font-serif text-[20px] font-bold ${late ? "text-muted-foreground" : ""}`}
                >
                  {w}
                </span>
              ) : (
                <span className="eyebrow text-center text-muted-foreground">Beseda {i + 1}</span>
              )}
            </li>
          );
        })}
        <li
          className="grid min-h-[62px] grid-cols-[44px_minmax(0,1fr)_44px] items-center border-t border-border"
          style={{ background: "var(--nit-soft)" }}
        >
          <Thread up={done} down={false} dot={done ? "var(--nit)" : "var(--border)"} />
          <div className="py-2 text-center">
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-muted-foreground">
              Rdeča nit
            </p>
            <p className="mt-0.5 text-balance font-serif text-[19px] font-black leading-tight">
              {done ? p.answer : "?"}
            </p>
          </div>
        </li>
      </ol>
      <p
        aria-live="polite"
        className="min-h-[2.6em] rounded-[10px] px-3 py-2 text-center text-[14px] leading-[1.4]"
        style={{
          background: msg && !done ? (msg.near ? "var(--nit-soft)" : "var(--muted)") : undefined,
        }}
      >
        {done ? (st.won ? PRAISE[st.open - 1] : "Tokrat ne. Jutri nova nit.") : msg?.t}
      </p>
      {st.guesses.length > 0 && (
        <ul className="flex flex-wrap justify-center gap-1.5" aria-label="Tvoji poskusi">
          {st.guesses
            .filter((_, i) => !(st.won && i === st.guesses.length - 1))
            .map((g) => (
              <li
                key={g}
                className="rounded-full border border-border px-3 py-1 text-[13px] text-muted-foreground line-through"
              >
                {g}
              </li>
            ))}
        </ul>
      )}
      {!done && (
        <GameActionBar hint={<Lives left={NIT_LIVES - st.miss} total={NIT_LIVES} />}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              guess();
            }}
          >
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-label="Kaj jih povezuje"
                placeholder="Kaj jih povezuje …"
                autoComplete="off"
                spellCheck={false}
                maxLength={60}
                className="h-12 min-w-0 rounded-[var(--r-btn)] border border-foreground bg-card px-3.5 text-[16px]"
              />
              <Button type="submit" size="xl" className={`${ACTION_BTN} px-5`}>
                Ugani
              </Button>
            </div>
          </form>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <HintButton onUse={hint} />
            <Button
              type="button"
              variant="outline"
              size="xl"
              className={ACTION_BTN_OUTLINE}
              onClick={() => finish(st, { solved: false })}
            >
              Predaj se
            </Button>
          </div>
        </GameActionBar>
      )}
    </>
  );
}

function Thread({ up, down, dot }: { up: boolean; down: boolean; dot: string }) {
  const line =
    "absolute left-1/2 w-[2.5px] -translate-x-1/2 h-1/2 motion-safe:transition-opacity duration-300";
  return (
    <span aria-hidden className="relative h-full self-stretch">
      <span className={`${line} top-0`} style={{ background: "var(--nit)", opacity: up ? 1 : 0 }} />
      <span
        className={`${line} bottom-0`}
        style={{ background: "var(--nit)", opacity: down ? 1 : 0 }}
      />
      <span
        className="absolute left-1/2 top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: dot }}
      />
    </span>
  );
}
