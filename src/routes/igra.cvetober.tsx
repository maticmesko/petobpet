import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { GameActionBar } from "@/components/GameActionBar";
import { ACTION_BTN, ACTION_BTN_OUTLINE, HintButton } from "@/components/HintButton";
import { ExtraGamePage, extraRouteOptions, type ExtraApi } from "@/components/extra/ExtraGamePage";
import { Button } from "@/components/ui/button";
import {
  enterWord,
  foundMain,
  hintCvetober,
  initialCvetober,
  isPangram,
  mainCount,
  pointsOf,
  rankOf,
  RANKS,
  toNext,
  wordsLabel,
  type CvetoberPuzzle,
  type CvetoberReply,
  type CvetoberState,
} from "@/lib/extra/cvetober";
import { buzz, tone } from "@/lib/extra/sound";
import { plural } from "@/lib/extra/text";

export const Route = createFileRoute("/igra/cvetober")({
  ...extraRouteOptions(
    "cvetober",
    "Sedem črk v satovju. Sestavi čim več slovenskih besed in pridi do Matice.",
  ),
  component: CvetoberPage,
});
/** Igra šteje za rešeno od stopnje Cvet naprej. */
const SOLVED_FROM = 5;
const SPOTS = [
  [50, 22.4],
  [26.1, 36.2],
  [73.9, 36.2],
  [26.1, 63.8],
  [73.9, 63.8],
  [50, 77.6],
];
const PLAIN: Record<string, string> = { c: "č", s: "š", z: "ž" };

const pointsLabel = (n: number) => plural(n, "točka", "točki", "točke", "točk");

function CvetoberPage() {
  return (
    <ExtraGamePage<CvetoberPuzzle, CvetoberState>
      game="cvetober"
      initial={initialCvetober}
      isValid={(s, p) =>
        Array.isArray(s.found) &&
        s.found.every((e) => !!p.words[e.i]) &&
        Array.isArray(s.order) &&
        s.order.length === 6 &&
        s.order.every((l) => p.letters.includes(l))
      }
      fact={(p) => (p ? `${wordsLabel(mainCount(p))} · ~10 min` : "7 črk · ~10 min")}
      heading={() => null}
      result={({ st }, p) => {
        const pts = pointsOf(p, st),
          r = rankOf(p, pts),
          main = foundMain(p, st),
          rare = st.found.length - main;
        return {
          headline: `${RANKS[r][1]}.`,
          shareLine: `🌼 ${RANKS[r][1]} · ${pointsLabel(pts)}`,
          metric: {
            title: String(pts),
            body: `${wordsLabel(main)} od ${mainCount(p)}${rare ? ` in še ${plural(rare, "redka", "redki", "redke", "redkih")}` : ""}. Skupaj ${pointsLabel(pts)}.`,
          },
        };
      }}
    >
      {(api) => <CvetoberBoard {...api} />}
    </ExtraGamePage>
  );
}

function CvetoberBoard({
  puzzle: p,
  st,
  done,
  set,
  finish,
}: ExtraApi<CvetoberPuzzle, CvetoberState>) {
  const [word, setWord] = useState("");
  const [msg, setMsg] = useState<CvetoberReply | null>(null);
  const [openList, setOpenList] = useState(false);
  const pts = pointsOf(p, st),
    rank = rankOf(p, pts),
    main = foundMain(p, st),
    all = main === mainCount(p);

  const end = (s: CvetoberState) =>
    finish(s, {
      solved: rankOf(p, pointsOf(p, s)) >= SOLVED_FROM,
      progress: Math.min(1, pointsOf(p, s) / p.max),
    });
  function submit() {
    if (!word || done) return;
    const r = enterWord(p, st, word);
    setWord("");
    setMsg(r.reply);
    if (!r.reply.ok) {
      tone(200, 0.14, 0.06);
      buzz(30);
      return;
    }
    if (r.reply.pangram) {
      [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.3, 0.08, i * 0.08));
      buzz([30, 40, 80]);
    } else tone(620 + Math.min(20, st.found.length) * 18, 0.14, 0.07, 0, "sine");
    if (!all && foundMain(p, r.state) === mainCount(p)) end(r.state);
    else set(r.state);
  }
  const add = (ch: string) => {
    if (!done) {
      setWord((w) => (w.length < 24 ? w + ch : w));
      setMsg(null);
    }
  };
  const erase = () => setWord((w) => w.slice(0, -1));
  function mix() {
    const order = [...st.order];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    set({ ...st, order });
  }

  const handlers = useRef({ submit, add, erase });
  handlers.current = { submit, add, erase };
  useEffect(() => {
    const chars = new Set([p.center, ...p.letters]);
    const onKey = (e: KeyboardEvent) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('[role="dialog"]:not([data-nonmodal])')
      )
        return;
      const onButton = (e.target as HTMLElement | null)?.closest?.("button");
      if (e.key === "Enter") {
        if (!onButton) {
          e.preventDefault();
          handlers.current.submit();
        }
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        handlers.current.erase();
        return;
      }
      const k = e.key.toLowerCase();
      if (chars.has(k)) handlers.current.add(k);
      else if (PLAIN[k] && chars.has(PLAIN[k])) handlers.current.add(PLAIN[k]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [p]);

  const listed = done
    ? p.words
        .map((w, i) => ({ w, e: st.found.find((x) => x.i === i) }))
        .filter(({ w, e }) => e || !w.b)
    : st.found.map((e) => ({ w: p.words[e.i], e }));
  const label = ({ w, e }: (typeof listed)[number]) => (w.b && e ? e.form : w.k);
  const sorted = [...listed].sort((a, b) => label(a).localeCompare(label(b), "sl"));
  const shown =
    done || openList
      ? sorted
      : [...st.found]
          .slice(-4)
          .reverse()
          .map((e) => ({ w: p.words[e.i], e }));

  return (
    <>
      <div className="flex items-center gap-3">
        <span className="min-w-[84px] whitespace-nowrap font-serif text-[17px] font-bold">
          {RANKS[rank][1]}
        </span>
        <span aria-hidden className="relative flex h-3 flex-1 items-center justify-between">
          <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
          {RANKS.map(([, name], i) => (
            <span
              key={name}
              className="relative rounded-full"
              style={{
                width: i === rank ? 12 : 7,
                height: i === rank ? 12 : 7,
                background: i <= rank ? "var(--cvetober)" : "var(--border)",
              }}
            />
          ))}
        </span>
        <span
          className="min-w-8 text-right font-serif text-[22px] font-black leading-none tabular-nums"
          aria-label={`${pts} točk`}
        >
          {pts}
        </span>
      </div>
      {!done && !all && rank < RANKS.length - 1 && (
        <p className="text-center text-[12px] text-muted-foreground">
          Do stopnje {RANKS[rank + 1][1]} še {toNext(p, pts)} t.
        </p>
      )}

      <section className="rounded-[12px] border border-border bg-card px-3.5 py-3">
        <button
          type="button"
          className="flex w-full items-center justify-between gap-2 text-left"
          aria-expanded={done || openList}
          disabled={done || !st.found.length}
          onClick={() => setOpenList((v) => !v)}
        >
          <span className="text-[13px] tabular-nums text-muted-foreground">
            {done ? `Najdeno ${main} od ${mainCount(p)}` : wordsLabel(st.found.length)}
            {st.found.length > main
              ? ` · ${plural(st.found.length - main, "redka", "redki", "redke", "redkih")}`
              : ""}
          </span>
          {!done && st.found.length > 0 && (
            <span className="eyebrow">{openList ? "Skrij ▴" : "Pokaži ▾"}</span>
          )}
        </button>
        {shown.length > 0 && (
          <ul
            className={`mt-2.5 flex flex-wrap gap-1.5 overflow-y-auto ${done || openList ? "max-h-[220px]" : ""}`}
          >
            {shown.map(({ w, e }) => (
              <li
                key={w.k}
                className="flex items-baseline gap-1 rounded-[6px] border px-2 py-0.5 text-[13px]"
                style={{
                  borderColor: e && isPangram(e.form) ? "var(--cvetober)" : "var(--border)",
                  background: e && isPangram(e.form) ? "var(--cvetober-soft)" : undefined,
                  fontWeight: e && isPangram(e.form) ? 700 : 400,
                  color: e ? undefined : "var(--muted-foreground)",
                }}
              >
                {label({ w, e })}
                {e && !w.b && e.form !== w.k && (
                  <span className="text-[11px] font-normal text-muted-foreground">({e.form})</span>
                )}
                {done && !e && <span className="sr-only"> (ni najdena)</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {!done && (
        <div className="flex flex-1 flex-col justify-center pb-1 pt-2">
          <div
            className="flex min-h-11 flex-wrap items-center justify-center text-[28px] font-bold uppercase tracking-[.06em]"
            aria-live="polite"
            aria-label={word ? `Vpisano: ${word}` : "Ni vpisanih črk"}
          >
            {Array.from(word).map((c, i) => (
              <span
                key={i}
                aria-hidden
                style={
                  c === p.center
                    ? {
                        textDecoration: "underline",
                        textDecorationColor: "var(--cvetober)",
                        textDecorationThickness: 4,
                        textUnderlineOffset: 7,
                      }
                    : undefined
                }
              >
                {c}
              </span>
            ))}
            <span
              aria-hidden
              className="ml-[3px] h-7 w-0.5 motion-safe:animate-pulse"
              style={{ background: "var(--cvetober)" }}
            />
          </div>
          <p
            role="status"
            className={`min-h-[18px] text-center text-[13px] ${msg ? "font-bold" : "text-muted-foreground"}`}
            style={{ color: msg && !msg.ok ? "var(--destructive)" : undefined }}
          >
            {msg?.text ?? ""}
          </p>
          <div
            className="relative mx-auto mt-1.5 aspect-square w-full"
            style={{ maxWidth: "clamp(210px, calc(100dvh - 400px), 290px)" }}
          >
            {[
              ...st.order.map((ch, i) => ({ ch, x: SPOTS[i][0], y: SPOTS[i][1], mid: false })),
              { ch: p.center, x: 50, y: 50, mid: true },
            ].map((h) => (
              <button
                key={h.ch}
                type="button"
                aria-label={h.mid ? `${h.ch}, sredinska črka` : h.ch}
                onClick={() => {
                  tone(h.mid ? 560 : 480, 0.05, 0.04);
                  add(h.ch);
                }}
                className="absolute grid h-[25.98%] w-[30%] -translate-x-1/2 -translate-y-1/2 place-items-center text-[26px] font-bold uppercase active:opacity-70"
                style={{
                  left: `${h.x}%`,
                  top: `${h.y}%`,
                  clipPath: "polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)",
                  background: h.mid ? "var(--cvetober)" : "var(--cvetober-soft)",
                  color: h.mid ? "#1A1A1A" : undefined,
                  transition: "left .25s, top .25s",
                }}
              >
                {h.ch}
              </button>
            ))}
          </div>
        </div>
      )}
      {!done && (
        <GameActionBar>
          <div className="grid gap-2">
            <div className="grid grid-cols-[1fr_52px_1fr] gap-2">
              <Button
                variant="outline"
                size="xl"
                className={ACTION_BTN_OUTLINE}
                onClick={erase}
                disabled={!word}
              >
                Zbriši
              </Button>
              <Button
                variant="outline"
                size="xl"
                className={ACTION_BTN_OUTLINE}
                onClick={mix}
                aria-label="Premešaj črke"
              >
                ↻
              </Button>
              <Button size="xl" className={ACTION_BTN} onClick={submit}>
                Vnesi
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <HintButton
                onUse={() => {
                  const h = hintCvetober(p, st);
                  if (h) {
                    set(st, { hint: true });
                    setMsg({ ok: true, text: h });
                  }
                }}
              />
              <Button
                variant="outline"
                size="xl"
                className={ACTION_BTN_OUTLINE}
                onClick={() => end(st)}
                disabled={!st.found.length}
              >
                Zaključi
              </Button>
            </div>
          </div>
        </GameActionBar>
      )}
    </>
  );
}
