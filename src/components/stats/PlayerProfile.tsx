import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { plural } from "@/lib/extra/text";
import { shareResult } from "@/lib/share";
import { gameColor, gameHref, gameName } from "@/lib/stats/games";
import {
  buildProfile,
  MIN_PLAYS,
  TRAIT_META,
  TRAITS,
  type GameLine,
  type Play,
  type TraitValues,
} from "@/lib/stats/profile";

const C = 150,
  R = 100;
const point = (i: number, r: number) => {
  const a = ((-90 + i * 60) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
};
const polygon = (v: TraitValues) =>
  TRAITS.map((t, i) =>
    point(i, (R * Math.max(4, v[t])) / 100)
      .map((n) => n.toFixed(1))
      .join(","),
  ).join(" ");
const ring = (r: number) =>
  `${TRAITS.map(
    (_, i) =>
      `${i ? "L" : "M"}${point(i, r)
        .map((n) => n.toFixed(1))
        .join(",")}`,
  ).join("")}Z`;
const GRID =
  [25, 50, 75, 100].map(ring).join("") +
  TRAITS.map(
    (_, i) =>
      `M${C},${C}L${point(i, R)
        .map((n) => n.toFixed(1))
        .join(",")}`,
  ).join("");
const head = "flex items-baseline justify-between gap-3 border-b border-foreground pb-2";

export function PlayerProfile({
  plays,
  today,
  suggestions,
}: {
  plays: Play[];
  today: string;
  suggestions: { game: string; meta: string }[];
}) {
  const p = useMemo(() => buildProfile(plays, today, gameName), [plays, today]);
  const [shared, setShared] = useState("");
  if ("missing" in p) {
    const n = MIN_PLAYS - p.missing;
    return (
      <section className="mt-10">
        <div className={head}>
          <h2 className="eyebrow">Tvoj tip igralca</h2>
        </div>
        <p className="mt-4 text-pretty text-[15px] leading-[1.45]">
          Do tvojega tipa{" "}
          {p.missing === 1
            ? "manjka"
            : p.missing === 2
              ? "manjkata"
              : p.missing < 5
                ? "manjkajo"
                : "manjka"}{" "}
          še <b>{plural(p.missing, "uganka", "uganki", "uganke", "ugank")}</b>. Štejejo vse igre
          zadnjih štirih tednov.
        </p>
        <div
          className="mt-3 h-2.5 overflow-hidden rounded-[2px] bg-muted"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={MIN_PLAYS}
          aria-valuenow={n}
          aria-label="Napredek do tipa igralca"
        >
          <div
            className="h-full rounded-[2px] bg-foreground"
            style={{ width: `${(n / MIN_PLAYS) * 100}%` }}
          />
        </div>
      </section>
    );
  }
  async function share() {
    if ("missing" in p) return;
    try {
      await shareResult(
        `Moj tip igralca na Top5ob5: ${p.type.name}. Kateri tip si ti?\nhttps://5ob5.si/statistika`,
      );
      setShared("Pripravljeno za deljenje.");
    } catch {
      setShared("Deljenje ni uspelo.");
    }
  }
  const { challenge: ch } = p;
  return (
    <section className="mt-10">
      <div className={head}>
        <h2 className="eyebrow">Tvoj tip igralca</h2>
        <span className="text-[13px] text-muted-foreground">zadnjih 28 dni</span>
      </div>
      <div className="flex flex-col items-center gap-2.5 pb-1 pt-5 text-center">
        <p className="font-serif text-[40px] font-black leading-none tracking-[-0.02em]">
          {p.type.name}
        </p>
        <p className="max-w-[340px] text-pretty text-[15px] leading-[1.5]">{p.type.lead}</p>
      </div>
      <div className="relative mx-auto mt-5 aspect-square w-full max-w-[270px]" aria-hidden>
        <svg viewBox="0 0 300 300" className="absolute inset-0 size-full overflow-visible">
          <path d={GRID} fill="none" stroke="var(--border)" />
          {p.previous && (
            <polygon
              points={polygon(p.previous)}
              fill="none"
              stroke="var(--muted-foreground)"
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
          )}
          <polygon
            points={polygon(p.values)}
            fill="color-mix(in oklch, var(--foreground) 12%, transparent)"
            stroke="var(--foreground)"
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </svg>
        {TRAITS.map((t, i) => {
          const [x, y] = point(i, R + 26);
          return (
            <span
              key={t}
              className="absolute whitespace-nowrap text-[10px] font-bold uppercase tracking-[.08em]"
              style={{
                left: `${x / 3}%`,
                top: `${y / 3}%`,
                transform: `translate(${i % 3 === 0 ? -50 : i < 3 ? -25 : -75}%, -50%)`,
              }}
            >
              {TRAIT_META[t].name}
            </span>
          );
        })}
      </div>
      {p.previous && (
        <div className="mt-5 flex justify-center gap-4 text-[12px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-foreground" />
            Zdaj
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-muted-foreground" />
            Prejšnjih 28 dni
          </span>
        </div>
      )}
      <table className="mt-5 w-full text-left">
        <thead>
          <tr className="text-[11px] font-bold uppercase tracking-[.12em] text-muted-foreground">
            <th className="pb-1.5 font-bold">Lastnost</th>
            <th className="w-14 pb-1.5 text-right font-bold">Točke</th>
            {p.previous && <th className="w-20 pb-1.5 text-right font-bold">Razlika</th>}
          </tr>
        </thead>
        <tbody>
          {TRAITS.map((t) => {
            const d = p.previous ? p.values[t] - p.previous[t] : 0;
            return (
              <tr key={t} className="border-t border-border">
                <th scope="row" className="py-2.5 font-normal">
                  <span className="block text-[15px] font-bold">{TRAIT_META[t].name}</span>
                  <span className="mt-0.5 block text-[12px] text-muted-foreground">
                    {TRAIT_META[t].how}
                  </span>
                </th>
                <td className="text-right font-serif text-[22px] font-black tabular-nums">
                  {p.values[t]}
                </td>
                {p.previous && (
                  <td
                    className="text-right text-[14px] font-bold tabular-nums"
                    style={{ color: d > 0 ? "var(--planinka)" : "var(--muted-foreground)" }}
                  >
                    {d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "0"}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className={`${head} mt-8`}>
        <h3 className="eyebrow">Tvoji tipi</h3>
        <span className="text-[13px] text-muted-foreground">zadnjih 6 tednov</span>
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {p.weeks.map((w) => (
          <li
            key={w.label}
            className="rounded-[10px] border p-2.5"
            style={{
              borderColor: w.current ? "var(--foreground)" : "var(--border)",
              background: w.current ? "var(--muted)" : undefined,
            }}
          >
            <span className="block text-[11px] tabular-nums text-muted-foreground">{w.label}</span>
            <span
              className={`mt-0.5 block text-[14px] leading-tight ${w.current ? "font-bold" : ""}`}
            >
              {w.type ?? <span className="text-muted-foreground">premalo iger</span>}
            </span>
          </li>
        ))}
      </ul>

      {p.report.lines.length > 0 && (
        <>
          <div className={`${head} mt-8`}>
            <h3 className="eyebrow">Mesečno poročilo</h3>
            <span className="text-[13px] text-muted-foreground">{p.report.title}</span>
          </div>
          <div className="mt-3.5 flex flex-col gap-3">
            {p.report.lines.map((l) => (
              <p key={l} className="text-pretty font-serif text-[17px] leading-[1.5]">
                {l}
              </p>
            ))}
          </div>
        </>
      )}

      {p.strong.length > 0 && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <GameList title="Najmočnejše igre" items={p.strong} />
          <GameList title="Za vajo" items={p.weak} />
        </div>
      )}

      <div className="mt-8 flex flex-col gap-2.5 rounded-[14px] border border-foreground p-[18px]">
        <div className="flex justify-between gap-3">
          <h3 className="eyebrow">Izziv tedna</h3>
          <span className="eyebrow text-muted-foreground">
            še {plural(ch.daysLeft, "dan", "dneva", "dnevi", "dni")}
          </span>
        </div>
        <p className="font-serif text-[22px] font-black leading-[1.15]">
          {gameName(ch.game)} trikrat brez namiga
        </p>
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              aria-hidden
              className="size-2.5 rounded-full border-[1.5px] border-foreground"
              style={{ background: i < ch.done ? "var(--foreground)" : undefined }}
            />
          ))}
          <span className="ml-1 text-[12px] text-muted-foreground">
            {ch.done} od 3 {ch.done === 3 ? "· opravljeno" : ""}
          </span>
        </div>
        {ch.done < 3 && (
          <a
            href={gameHref(ch.game)}
            className="mt-1 rounded-[10px] bg-foreground p-[13px] text-center text-[15px] font-bold leading-tight text-background"
          >
            Igraj {gameName(ch.game)}
          </a>
        )}
      </div>

      {suggestions.length > 0 && (
        <>
          <div className={`${head} mt-8`}>
            <h3 className="eyebrow">Še nepreizkušeno</h3>
          </div>
          <ul>
            {suggestions.map((g) => (
              <li key={g.game}>
                <Link
                  to={gameHref(g.game) as "/igra/sudoku"}
                  className="grid grid-cols-[3px_minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-3"
                >
                  <span
                    className="h-[34px] rounded-[2px]"
                    style={{ background: gameColor(g.game) }}
                  />
                  <span className="min-w-0">
                    <b className="block font-serif text-[17px]">{gameName(g.game)}</b>
                    <span className="mt-0.5 block text-[12px] leading-[1.4] text-muted-foreground">
                      {g.meta}
                    </span>
                  </span>
                  <span className="text-[13px] font-bold">Igraj →</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <button
        type="button"
        onClick={() => void share()}
        className="mt-5 w-full rounded-[10px] border border-foreground p-[13px] text-[15px] font-bold leading-tight"
      >
        Deli svoj tip
      </button>
      <p role="status" className="sr-only">
        {shared}
      </p>
    </section>
  );
}

function GameList({ title, items }: { title: string; items: GameLine[] }) {
  return (
    <div>
      <h3 className="eyebrow border-b border-foreground pb-2">{title}</h3>
      <ul>
        {items.map((g) => (
          <li
            key={g.game}
            className="grid grid-cols-[3px_minmax(0,1fr)] gap-2.5 border-b border-border py-3"
          >
            <span className="rounded-[2px]" style={{ background: gameColor(g.game) }} />
            <span>
              <b className="block font-serif text-[17px]">{gameName(g.game)}</b>
              <span className="mt-0.5 block text-[12px] leading-[1.4] text-muted-foreground">
                {g.note}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
