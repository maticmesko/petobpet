import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { GameActionBar } from "@/components/GameActionBar";
import { ACTION_BTN, ACTION_BTN_OUTLINE, HintButton } from "@/components/HintButton";
import { ExtraGamePage, extraRouteOptions, type ExtraApi } from "@/components/extra/ExtraGamePage";
import { Lives } from "@/components/extra/Lives";
import { Button } from "@/components/ui/button";
import {
  guessLestvica,
  hintLestvica,
  initialLestvica,
  LESTVICA_LIVES,
  mask,
  type LestvicaPuzzle,
  type LestvicaReply,
  type LestvicaState,
} from "@/lib/extra/lestvica";
import { buzz, tone } from "@/lib/extra/sound";

export const Route = createFileRoute("/igra/lestvica")({
  ...extraRouteOptions(
    "lestvica",
    "Ena lestvica in pet mest. Ugani, kdo ali kaj je med prvimi petimi.",
  ),
  component: LestvicaPage,
});
const count = (s: LestvicaState) => s.found.filter(Boolean).length;

function LestvicaPage() {
  return (
    <ExtraGamePage<LestvicaPuzzle, LestvicaState>
      game="lestvica"
      initial={initialLestvica}
      isValid={(s) => Array.isArray(s.found) && s.found.length === 5}
      fact={() => "5 mest · ~3 min"}
      heading={() => null}
      result={({ st }) => {
        const n = count(st);
        return {
          mistakes: LESTVICA_LIVES - st.lives,
          shareLine: `${st.found.map((f) => (f ? "🟩" : "⬜")).join("")} ${n}/5`,
          metric: {
            title: `${n}/5`,
            body: `${n === 5 ? "Cela lestvica, brez luknje." : `Najdenih ${n} od 5.`}${st.near ? ` Tik ob peterici: ${st.near}.` : ""}`,
          },
        };
      }}
    >
      {(api) => <LestvicaBoard {...api} />}
    </ExtraGamePage>
  );
}

function LestvicaBoard({
  puzzle: p,
  st,
  done,
  set,
  finish,
}: ExtraApi<LestvicaPuzzle, LestvicaState>) {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<LestvicaReply | null>(null);

  function guess() {
    const r = guessLestvica(p, st, text);
    if (!r) return;
    setText("");
    setMsg(r.reply);
    if (r.reply.kind === "good") {
      tone(660, 0.16, 0.08, 0, "sine");
      tone(880, 0.2, 0.07, 0.08, "sine");
    } else if (r.reply.kind === "bad") {
      tone(210, 0.15, 0.07);
      buzz(40);
    } else tone(440, 0.14, 0.06);
    if (r.over) finish(r.state, { solved: count(r.state) === 5, progress: count(r.state) / 5 });
    else set(r.state);
  }
  function hint() {
    const h = hintLestvica(st);
    if (!h) {
      setMsg({ kind: "bad", text: "Vsi namigi so že porabljeni." });
      return;
    }
    set(h.state, { hint: true });
    setMsg({ kind: "near", text: h.text });
  }

  return (
    <>
      <header className="border-b border-foreground pb-3 text-center">
        <h2 className="font-serif text-[26px] font-black leading-[1.05]">{p.headline}</h2>
        <p className="mt-1.5 text-pretty text-[15px] leading-[1.4]">{p.question}</p>
        <p className="mt-2 text-[11px] font-bold uppercase tracking-[.1em] text-muted-foreground">
          {p.source}
        </p>
      </header>
      <ol className="overflow-hidden rounded-[14px] border border-border bg-card">
        {p.top.map((r, i) => {
          const found = st.found[i],
            open = found || done;
          return (
            <li
              key={r.name}
              className="grid min-h-[50px] grid-cols-[24px_minmax(0,1fr)] items-center gap-3 border-border px-3.5 motion-safe:transition-colors"
              style={{
                borderTopWidth: i ? 1 : 0,
                background: found ? "var(--lestvica-soft)" : undefined,
              }}
            >
              <span
                aria-hidden
                className="text-center font-serif text-[22px] font-black leading-none tabular-nums"
                style={{ color: found ? "var(--lestvica)" : "var(--muted-foreground)" }}
              >
                {i + 1}
              </span>
              {open ? (
                <span
                  className={`truncate font-serif text-[17px] ${found ? "font-bold" : "text-muted-foreground"}`}
                >
                  {r.name}
                </span>
              ) : (
                <span
                  className="truncate text-[13px] tracking-[.18em] text-muted-foreground"
                  aria-label={`${i + 1}. mesto${
                    st.hint[i]
                      ? `, ${mask(r.name, st.hint[i])
                          .split(" ")
                          .map(
                            (w) =>
                              (st.hint[i] === 2 ? `${w[0]}, ` : "") + `${Array.from(w).length} črk`,
                          )
                          .join("; ")}`
                      : ", še skrito"
                  }`}
                >
                  {mask(r.name, st.hint[i])}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p
        aria-live="polite"
        className="min-h-[2.6em] rounded-[10px] px-3 py-2 text-center text-[14px] leading-[1.4]"
        style={{
          background:
            msg && !done
              ? msg.kind === "bad"
                ? "var(--muted)"
                : "var(--lestvica-soft)"
              : undefined,
        }}
      >
        {done ? (count(st) === 5 ? "Vseh pet." : `Našel si ${count(st)} od 5.`) : msg?.text}
      </p>
      {done && p.near.length > 0 && (
        <section>
          <h3 className="eyebrow border-b border-foreground pb-1.5 text-muted-foreground">
            Blizu peterice
          </h3>
          <ul>
            {p.near.slice(0, 5).map((r) => (
              <li
                key={r.name}
                className="grid grid-cols-[36px_1fr] gap-2 border-b border-border py-1.5 text-[13px]"
              >
                <span className="tabular-nums text-muted-foreground">
                  {r.rank ? `${r.rank}.` : "–"}
                </span>
                {r.name}
              </li>
            ))}
          </ul>
        </section>
      )}
      {!done && (
        <GameActionBar hint={<Lives left={st.lives} total={LESTVICA_LIVES} />}>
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
                aria-label="Tvoj odgovor"
                placeholder="Vpiši odgovor …"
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
              onClick={() => finish(st, { solved: false, progress: count(st) / 5 })}
            >
              Predaj se
            </Button>
          </div>
        </GameActionBar>
      )}
    </>
  );
}
