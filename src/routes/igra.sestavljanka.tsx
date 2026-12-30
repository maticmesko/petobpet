import { createFileRoute } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import bled from "@/assets/sestavljanka/bled.svg?url";
import kozolec from "@/assets/sestavljanka/kozolec.svg?url";
import piran from "@/assets/sestavljanka/piran.svg?url";
import { GameActionBar } from "@/components/GameActionBar";
import { ACTION_BTN_OUTLINE, HintButton } from "@/components/HintButton";
import { ExtraGamePage, extraRouteOptions, type ExtraApi } from "@/components/extra/ExtraGamePage";
import { Button } from "@/components/ui/button";
import {
  biggest,
  centered,
  drop,
  FIELD_H,
  FIELD_W,
  findJoin,
  generateJigsaw,
  groupsOf,
  hintJigsaw,
  initialJigsaw,
  isComplete,
  isJigsawState,
  limitMove,
  moveGroup,
  PICTURE,
  scatter,
  sizeOf,
  type JigsawPuzzle,
  type JigsawState,
} from "@/lib/extra/sestavljanka";
import { buzz, tone } from "@/lib/extra/sound";

export const Route = createFileRoute("/igra/sestavljanka")({
  ...extraRouteOptions(
    "sestavljanka",
    "Sestavi današnjo sliko iz nepravilnih kosov. Brez okvirja in brez predloge.",
  ),
  component: JigsawPage,
});
const HANDMADE = [
  { src: bled, title: "Blejsko jezero ob sončnem vzhodu" },
  { src: piran, title: "Piran v večerni zarji" },
  { src: kozolec, title: "Kozolec pod Julijci" },
];
const generate = (date: string) => generateJigsaw(date, HANDMADE);

function JigsawPage() {
  return (
    <ExtraGamePage<JigsawPuzzle, JigsawState>
      game="sestavljanka"
      generate={generate}
      initial={initialJigsaw}
      isValid={isJigsawState}
      fact={(p) => `${p?.pieces.length ?? 15} kosov · ~4 min`}
      heading={() => null}
      result={({ hints }, p) => ({
        metric: {
          title: `${p.pieces.length}`,
          body: `${p.title}. ${p.pieces.length} kosov${hints ? "." : ", brez namiga."}`,
        },
      })}
    >
      {(api) => <JigsawBoard {...api} />}
    </ExtraGamePage>
  );
}

const SLIDE = "transform .28s cubic-bezier(.2,.8,.2,1)";
function JigsawBoard({
  puzzle: p,
  st,
  done,
  set,
  finish,
  restart,
}: ExtraApi<JigsawPuzzle, JigsawState>) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.36);
  const [sel, setSel] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ g: number; dx: number; dy: number } | null>(null);
  const [msg, setMsg] = useState("Povleci kos k sosedu. Pravi se zaskočita.");
  const [rings, setRings] = useState<{ id: number; x: number; y: number }[]>([]);
  const [whole, setWhole] = useState(done);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const history = useRef<JigsawState[]>([]);
  const top = useRef(new Map<number, number>());
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setK(el.clientWidth / FIELD_W);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [hintAt, setHintAt] = useState(0);
  const complete = isComplete(p, st);
  const ending = useRef(false);
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      ending.current = false;
    },
    [],
  );
  const latest = useRef({ st, finish });
  latest.current = { st, finish };
  const end = useCallback(
    (s: JigsawState) => {
      if (ending.current) return;
      ending.current = true;
      later(() => {
        setWhole(true);
        [523, 659, 784, 1046.5].forEach((f, i) => tone(f, 0.5, 0.09, i * 0.085, "sine"));
        buzz([30, 40, 120]);
      }, 520);
      later(() => latest.current.finish({ ...s, pos: centered(p), ghost: null }), 1700);
    },
    [p, later],
  );
  // Igra, zaprta med zaključno animacijo, se ob vrnitvi zaključi.
  useEffect(() => {
    if (complete && !done) end(latest.current.st);
  }, [complete, done, end]);

  const raise = (g: number) => top.current.set(g, Math.max(0, ...top.current.values()) + 1);
  const remember = () => {
    history.current = [...history.current.slice(-39), st];
  };
  function settle(before: JigsawState, g: number) {
    const r = drop(p, before, g);
    set(r.state);
    if (!r.joins.length) return;
    tone(480, 0.08, 0.12);
    buzz(12);
    const id = Date.now();
    setRings((l) => [...l, ...r.joins.map(([x, y], i) => ({ id: id + i, x, y }))]);
    later(() => setRings((l) => l.filter((x) => x.id < id || x.id >= id + r.joins.length)), 650);
    setMsg(
      r.complete
        ? "Sestavljeno."
        : r.released
          ? r.state.next >= p.pieces.length
            ? "Zadnji kosi so na plošči."
            : "Novi kosi so na plošči."
          : "Zaskočilo se je.",
    );
  }

  function down(e: PointerEvent<HTMLElement>, g: number) {
    if (done || complete || start.current || e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    raise(g);
    setSel(g);
    setDrag({ g, dx: 0, dy: 0 });
  }
  function move(e: PointerEvent<HTMLElement>) {
    const s = start.current;
    if (!s || !drag || e.pointerId !== s.id) return;
    const [dx, dy] = limitMove(p, st, drag.g, (e.clientX - s.x) / k, (e.clientY - s.y) / k);
    setDrag({ g: drag.g, dx, dy });
  }
  function up(e: PointerEvent<HTMLElement>) {
    if (!start.current || !drag || e.pointerId !== start.current.id) return;
    start.current = null;
    setDrag(null);
    if (Math.hypot(drag.dx, drag.dy) < 6) return;
    remember();
    settle(moveGroup(p, st, drag.g, drag.dx, drag.dy), drag.g);
  }
  function key(e: KeyboardEvent<HTMLElement>, g: number) {
    const step = e.shiftKey ? 120 : 30,
      d = (
        {
          ArrowLeft: [-step, 0],
          ArrowRight: [step, 0],
          ArrowUp: [0, -step],
          ArrowDown: [0, step],
        } as Record<string, [number, number]>
      )[e.key];
    if (done || complete) return;
    if (d) {
      e.preventDefault();
      raise(g);
      setSel(g);
      remember();
      set(moveGroup(p, st, g, d[0], d[1]));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      settle(st, g);
    }
  }
  function hint() {
    const h = hintJigsaw(p, st, sel);
    if (!h) return;
    remember();
    setSel(h.sel);
    raise(h.sel);
    if (h.moved === null) {
      setHintAt(Date.now());
      set(h.state, { hint: true });
      setMsg("Obris kaže, kam spada. Še en Namig ga premakne.");
      tone(660, 0.15, 0.08, 0, "sine");
      return;
    }
    set(h.state);
    tone(520, 0.2, 0.08, 0, "sine");
    const g = h.moved;
    later(() => settle(latest.current.st, g), 320);
  }
  function undo() {
    const last = history.current.pop();
    if (!last) return;
    set(last);
    setSel(null);
    setMsg("Zadnja poteza je razveljavljena.");
    tone(330, 0.1, 0.06, 0, "sine");
  }

  // Med vlečenjem magnet kos že nakaže v pravo smer.
  const shown = drag ? moveGroup(p, st, drag.g, drag.dx, drag.dy) : st;
  const pull = drag ? findJoin(p, shown, drag.g) : null,
    kPull = pull ? 0.6 * (1 - pull.d / p.cell) : 0;
  const pos = complete && !drag ? centered(p) : shown.pos;
  const big = biggest(st),
    joined = done || complete ? p.pieces.length : sizeOf(st, big) > 1 ? sizeOf(st, big) : 0;
  const ghostG = st.ghost ? st.grp[st.ghost[0]] : null;
  const px = (n: number) => `${(n * k).toFixed(2)}px`;
  const face = (i: number): CSSProperties => {
    const q = p.pieces[i];
    return {
      clipPath: `polygon(${q.poly.map(([x, y]) => `${px(x)} ${px(y)}`).join(",")})`,
      backgroundImage: `url("${p.image}")`,
      backgroundSize: `${px(PICTURE)} ${px(PICTURE)}`,
      backgroundPosition: `${px(-q.x0)} ${px(-q.y0)}`,
    };
  };
  const place = (i: number, x: number, y: number): CSSProperties => {
    const q = p.pieces[i];
    return {
      width: px(q.w),
      height: px(q.h),
      transform: `translate(${px(x - q.hx + q.x0)},${px(y - q.hy + q.y0)})`,
    };
  };
  const at = (FIELD_W - PICTURE) / 2,
    atY = (FIELD_H - PICTURE) / 2;

  return (
    <>
      <div className="flex items-baseline justify-between gap-3 px-1">
        <p aria-live="polite" className="min-h-[1.4em] text-pretty text-[14px] leading-[1.4]">
          {done ? p.title : msg}
        </p>
        <p className="shrink-0 text-[13px] tabular-nums text-muted-foreground">
          Povezanih:{" "}
          <b className="text-foreground">
            {joined}/{p.pieces.length}
          </b>
        </p>
      </div>
      <div
        ref={box}
        className="relative mx-auto w-full select-none overflow-hidden rounded-[10px] border border-border bg-card"
        style={{
          aspectRatio: `${FIELD_W}/${FIELD_H}`,
          maxWidth: "max(260px, calc((100dvh - 300px) * 0.8))",
          touchAction: "none",
          isolation: "isolate",
        }}
      >
        {ghostG !== null &&
          st.ghost &&
          !complete &&
          (() => {
            const [a, b] = st.ghost,
              dx = st.pos[b][0] + p.pieces[a].hx - p.pieces[b].hx - st.pos[a][0],
              dy = st.pos[b][1] + p.pieces[a].hy - p.pieces[b].hy - st.pos[a][1];
            return st.grp.map(
              (g, i) =>
                g === ghostG && (
                  <div
                    key={`g${i}`}
                    aria-hidden
                    className="pointer-events-none absolute left-0 top-0 motion-safe:animate-pulse"
                    style={{
                      ...place(i, st.pos[i][0] + dx, st.pos[i][1] + dy),
                      zIndex: 1,
                      filter: "drop-shadow(0 0 5px var(--sestavljanka))",
                    }}
                  >
                    <div className="size-full opacity-50" style={face(i)} />
                  </div>
                ),
            );
          })()}
        {!whole &&
          p.pieces.map((q, i) => {
            const g = st.grp[i];
            if (g < 0) return null;
            const held = drag?.g === g,
              x = pos[i][0] + (held && pull ? pull.dx * kPull : 0),
              y = pos[i][1] + (held && pull ? pull.dy * kPull : 0);
            const size = sizeOf(st, g),
              lead = st.grp.indexOf(g) === i;
            return (
              <div
                key={i}
                className="pointer-events-none absolute left-0 top-0"
                style={{
                  ...place(i, x, y),
                  zIndex: held ? 800 : 10 + (top.current.get(g) ?? 0),
                  transition: held ? "none" : SLIDE,
                  filter: held
                    ? "drop-shadow(0 8px 10px rgba(0,0,0,.28))"
                    : sel === g && !complete
                      ? "drop-shadow(0 0 1.5px var(--card)) drop-shadow(0 0 2.5px var(--foreground))"
                      : "drop-shadow(0 1px 2px rgba(0,0,0,.25))",
                }}
              >
                <div
                  role="button"
                  tabIndex={lead && !done ? 0 : -1}
                  aria-hidden={!lead}
                  aria-label={
                    size > 1
                      ? `Skupina ${size} povezanih kosov. Premikaj s puščicami, zaskoči z Enter.`
                      : "Kos. Premikaj s puščicami, zaskoči z Enter."
                  }
                  onPointerDown={(e) => down(e, g)}
                  onPointerMove={move}
                  onPointerUp={up}
                  onPointerCancel={up}
                  onFocus={() => {
                    if (!start.current) setSel(g);
                  }}
                  onKeyDown={(e) => key(e, g)}
                  className="pointer-events-auto size-full cursor-grab outline-none active:cursor-grabbing"
                  style={{ ...face(i), touchAction: "none" }}
                />
              </div>
            );
          })}
        {rings.map((r) => (
          <span
            key={r.id}
            aria-hidden
            className="pointer-events-none absolute size-11 rounded-full border-[3px] motion-safe:animate-ping"
            style={{
              left: px(r.x),
              top: px(r.y),
              margin: "-22px 0 0 -22px",
              borderColor: "var(--sestavljanka)",
              zIndex: 900,
              animationDuration: ".6s",
              animationIterationCount: 1,
            }}
          />
        ))}
        {whole && (
          <img
            src={p.image}
            alt={p.title}
            className="absolute rounded-[4px] motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500"
            style={{
              left: px(at),
              top: px(atY),
              width: px(PICTURE),
              height: px(PICTURE),
              boxShadow: "0 6px 24px rgba(0,0,0,.18)",
            }}
            draggable={false}
          />
        )}
      </div>
      {!done && (
        <GameActionBar>
          <div className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-4">
            <HintButton
              label={st.ghost ? "Premakni" : undefined}
              since={st.ghost ? 0 : hintAt}
              disabled={groupsOf(st).length < 2}
              onUse={hint}
            />
            <Button
              type="button"
              variant="outline"
              size="xl"
              className={`${ACTION_BTN_OUTLINE} px-1`}
              disabled={!history.current.length}
              onClick={undo}
            >
              Razveljavi
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xl"
              className={`${ACTION_BTN_OUTLINE} px-1`}
              disabled={groupsOf(st).length < 2}
              onClick={() => {
                remember();
                set(scatter(p, st));
                setMsg("Kosi so razmetani.");
                tone(260, 0.14, 0.06);
              }}
            >
              Razmeči
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xl"
              className={`${ACTION_BTN_OUTLINE} px-1`}
              onClick={() => {
                history.current = [];
                setSel(null);
                restart();
                setMsg("Znova. Kosi so premešani.");
              }}
            >
              Znova
            </Button>
          </div>
        </GameActionBar>
      )}
    </>
  );
}
