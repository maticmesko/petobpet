import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  adminQueueApproveQuote,
  adminQueueImport,
  adminQueueScheduleSong,
  adminQueueSetReview,
  adminQueueWeek,
} from "@/lib/editorial-queue.functions";
import {
  GAME_LABEL,
  MAX_CLIP_START_MS,
  MAX_HINT_WORDS,
  SCHEDULE_GAMES,
  addDays,
  classifyTrack,
  composeQuoteText,
  countWords,
  hintProblem,
  ljubljanaToday,
  pendingForDay,
  taskKey,
  weekStart,
  type OdmevCandidate,
  type QueueDay,
  type ReviewEntry,
} from "@/lib/editorial-queue";
import { SongClipPicker } from "@/components/admin/SongClipPicker";

type Track = {
  trackId: number;
  trackName: string;
  artistName: string;
  collectionName?: string;
  releaseDate?: string;
  trackTimeMillis?: number;
  artworkUrl100?: string;
  previewUrl?: string;
};

const btn =
  "rounded-md border border-[color:var(--admin-line)] px-2.5 py-1.5 text-[12px] font-semibold hover:bg-[color:var(--admin-bg)] disabled:opacity-40";
const btnPrimary =
  "rounded-md bg-[var(--admin-accent)] px-3 py-1.5 text-[12px] font-bold text-white disabled:opacity-40";
const muted = "text-[color:var(--admin-muted)]";
const WEEKDAY = new Intl.DateTimeFormat("sl-SI", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const fmtDay = (d: string) => WEEKDAY.format(new Date(`${d}T12:00:00Z`));
const STATUS_LABEL: Record<string, string> = {
  scheduled: "razporejeno iz čakalnice",
  kept: "obstoječa obdržana",
  approved: "potrjeno",
  verified: "preverjeno",
  reviewed: "pregledano",
  skipped: "preskočeno",
};

function Badge({
  tone,
  children,
}: {
  tone: "ok" | "warn" | "bad" | "info";
  children: React.ReactNode;
}) {
  const c = {
    ok: "bg-emerald-100 text-emerald-800",
    warn: "bg-amber-100 text-amber-900",
    bad: "bg-red-100 text-red-800",
    info: "bg-slate-100 text-slate-700",
  }[tone];
  return (
    <span
      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${c}`}
    >
      {children}
    </span>
  );
}
const Done = ({ e }: { e: ReviewEntry | undefined }) =>
  e ? <Badge tone="ok">{STATUS_LABEL[e.status] ?? e.status}</Badge> : null;

/** Tedenski uvoz: predlogi iz uvoza, dejanski razpored in odprta opravila za 7 dni. */
export function EditorialQueueTab({
  onOpenDay,
  onOpenPuzzles,
}: {
  onOpenDay: (date: string) => void;
  onOpenPuzzles: () => void;
}) {
  const today = ljubljanaToday();
  const [from, setFrom] = useState(() => weekStart(addDays(today, 1)));
  const [showDone, setShowDone] = useState(false);
  const loadWeek = useServerFn(adminQueueWeek);
  const week = useQuery({
    queryKey: ["editorial-queue", from],
    queryFn: () => loadWeek({ data: { from } }),
  });
  const days = week.data ?? [];
  const open = days.reduce((n, d) => n + (d.date > today ? pendingForDay(d).length : 0), 0);

  return (
    <div className="space-y-4">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            className={btn}
            onClick={() => setFrom(addDays(from, -7))}
            aria-label="Prejšnji teden"
          >
            ‹ Prejšnji
          </button>
          <div className="text-sm font-bold">
            Teden {fmtDay(from)} – {fmtDay(addDays(from, 6))}
          </div>
          <button
            className={btn}
            onClick={() => setFrom(addDays(from, 7))}
            aria-label="Naslednji teden"
          >
            Naslednji ›
          </button>
          <button className={btn} onClick={() => setFrom(weekStart(addDays(today, 1)))}>
            Ta teden
          </button>
          <span className="ml-auto text-[12px]">
            <b>{open}</b> odprtih opravil
          </span>
          <label className="flex items-center gap-1.5 text-[12px]">
            <input
              type="checkbox"
              checked={showDone}
              onChange={(e) => setShowDone(e.target.checked)}
            />{" "}
            Pokaži tudi opravljeno
          </label>
        </div>
        <p className={`text-[12px] ${muted}`}>
          Tukaj se nič ne zamenja samodejno. Pesem in misel se vpišeta samo na prazen prihodnji dan
          in samo po tvoji potrditvi; zamenjave ostanejo v Koledarju.
        </p>
      </section>

      <ImportPanel from={from} />

      {week.isLoading && <div className={`text-sm ${muted}`}>Nalagam teden…</div>}
      {week.error && (
        <div className="text-sm text-red-700">
          Tedna ni bilo mogoče naložiti: {(week.error as Error).message}
        </div>
      )}
      {days.map((d) => (
        <DayCard
          key={d.date}
          day={d}
          from={from}
          today={today}
          showDone={showDone}
          onOpenDay={onOpenDay}
          onOpenPuzzles={onOpenPuzzles}
        />
      ))}
    </div>
  );
}

function ImportPanel({ from }: { from: string }) {
  const qc = useQueryClient();
  const run = useServerFn(adminQueueImport);
  const [json, setJson] = useState("");
  const [openPanel, setOpenPanel] = useState(false);
  const imp = useMutation({
    mutationFn: (dryRun: boolean) => run({ data: { json, dryRun } }),
    onSuccess: (r) => {
      if (r.written) qc.invalidateQueries({ queryKey: ["editorial-queue"] });
    },
  });
  const ACTION: Record<string, string> = {
    new: "nov dan",
    changed: "posodobljeni predlogi",
    unchanged: "brez sprememb",
    skipped: "preskočeno",
  };
  return (
    <section className="space-y-2">
      <button
        className="text-sm font-bold"
        onClick={() => setOpenPanel(!openPanel)}
        aria-expanded={openPanel}
      >
        {openPanel ? "▾" : "▸"} Uvoz tedna (JSON)
      </button>
      {openPanel && (
        <div className="space-y-2">
          <p className={`text-[12px] ${muted}`}>
            Prilepi JSON po pogodbi iz docs/uredniska-cakalnica.md. Ponovni uvoz zamenja samo
            predloge; tvoje odločitve ostanejo.
          </p>
          <textarea
            aria-label="JSON za uvoz"
            value={json}
            onChange={(e) => setJson(e.target.value)}
            rows={7}
            placeholder={`[{"puzzle_date":"${addDays(from, 0)}","payload":{"odmev":[…],"quote":{…}}}]`}
            className="w-full rounded border border-[color:var(--admin-line)] p-2 font-mono text-[12px]"
          />
          <div className="flex gap-2">
            <button
              className={btn}
              disabled={!json.trim() || imp.isPending}
              onClick={() => imp.mutate(true)}
            >
              Predogled (brez zapisa)
            </button>
            <button
              className={btnPrimary}
              disabled={!json.trim() || imp.isPending}
              onClick={() => imp.mutate(false)}
            >
              Uvozi v čakalnico
            </button>
          </div>
          {imp.error && (
            <div className="text-[12px] text-red-700">{(imp.error as Error).message}</div>
          )}
          {imp.data && (
            <div className="space-y-1 text-[12px]" role="status">
              <div className="font-bold">
                {imp.data.written
                  ? "Uvoženo."
                  : imp.data.errors.length
                    ? "Nič ni bilo zapisano — popravi napake."
                    : "Predogled — nič ni bilo zapisano."}
              </div>
              {imp.data.errors.map((e) => (
                <div key={e} className="text-red-700">
                  • {e}
                </div>
              ))}
              {imp.data.rows.map((r) => (
                <div key={r.date}>
                  • {r.date}: {ACTION[r.action]}
                  {r.note ? ` (${r.note})` : ""}
                  {r.decisionsKept ? ` · ohranjenih odločitev: ${r.decisionsKept}` : ""}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

type DayProps = {
  day: QueueDay;
  from: string;
  today: string;
  showDone: boolean;
  onOpenDay: (d: string) => void;
  onOpenPuzzles: () => void;
};

function useReview(day: QueueDay, from: string) {
  const qc = useQueryClient();
  const run = useServerFn(adminQueueSetReview);
  const [msg, setMsg] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: (v: {
      scope: "games" | "tasks";
      key: string;
      status: "kept" | "verified" | "reviewed" | "skipped" | null;
    }) => run({ data: { date: day.date, ...v } }),
    onSuccess: (r) => {
      setMsg(r.ok ? null : r.message);
      qc.invalidateQueries({ queryKey: ["editorial-queue", from] });
    },
    onError: (e: Error) => setMsg(e.message),
  });
  return { set: m.mutate, busy: m.isPending, msg };
}

function DayCard(props: DayProps) {
  const { day, today, showDone, onOpenDay, onOpenPuzzles, from } = props;
  const locked = day.date <= today;
  const pending = pendingForDay(day);
  const review = useReview(day, from);
  const [flash, setFlash] = useState<string | null>(null);
  const g = day.review.games ?? {};
  const missing = pending.filter((p) => p.kind === "missing");
  const has = (key: string) => pending.some((p) => p.key === key);
  const tasks = day.payload.manual_tasks
    .map((t) => ({ t, k: taskKey(t) }))
    .filter(({ k }) => showDone || !(day.review.tasks ?? {})[k]);

  return (
    <section className="space-y-3" aria-label={`Dan ${day.date}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="capitalize">{fmtDay(day.date)}</h2>
        <span className={`text-[12px] ${muted}`}>{day.date}</span>
        {locked ? (
          <Badge tone="info">že objavljeno — samo ogled</Badge>
        ) : pending.length ? (
          <Badge tone="warn">{pending.length} odprto</Badge>
        ) : (
          <Badge tone="ok">vse urejeno</Badge>
        )}
        {!day.inQueue && <Badge tone="info">ni v uvozu</Badge>}
        {day.payload.difficulty != null && (
          <span className={`text-[12px] ${muted}`}>zahtevnost dneva: {day.payload.difficulty}</span>
        )}
        <button className={`${btn} ml-auto`} onClick={() => onOpenDay(day.date)}>
          Odpri v Koledarju
        </button>
      </div>
      {missing.length > 0 && !locked && (
        <div className="rounded border border-red-200 bg-red-50 p-2 text-[12px] text-red-800">
          <b>Nerešeno:</b> {missing.map((m) => m.label).join(" · ")}
        </div>
      )}
      {day.payloadIssues.length > 0 && (
        <div className="text-[12px] text-red-700">
          Uvoz za ta dan ni veljaven: {day.payloadIssues.join("; ")}
        </div>
      )}
      {day.payload.notes && (
        <p className="text-[12px]">
          <b>Opombe:</b> {day.payload.notes}
        </p>
      )}
      {review.msg && (
        <div className="text-[12px] text-red-700" role="alert">
          {review.msg}
        </div>
      )}
      {flash && (
        <div
          className="rounded border border-emerald-200 bg-emerald-50 p-2 text-[12px] text-emerald-800"
          role="status"
        >
          {flash}
        </div>
      )}

      {(showDone || has("odmev")) && (
        <OdmevSection {...props} locked={locked} review={review} flash={setFlash} />
      )}
      {(showDone || has("quote") || (day.payload.quote && !g["quote"] && !day.schedule.quote)) &&
        day.payload.quote && (
          <QuoteSection {...props} locked={locked} review={review} flash={setFlash} />
        )}

      {SCHEDULE_GAMES.filter((game) => showDone || has(game)).map((game) => {
        const a = day.schedule.games[game];
        return (
          <div
            key={game}
            className="flex flex-wrap items-center gap-2 border-t border-[color:var(--admin-line)] pt-2 text-[13px]"
          >
            <b className="w-24">{GAME_LABEL[game]}</b>
            {a ? <span>{a.name}</span> : <Badge tone="bad">ni razporejeno</Badge>}
            <Done e={g[game]} />
            <span className="ml-auto flex gap-2">
              <button className={btn} onClick={() => onOpenDay(day.date)}>
                {a ? "Odpri urejevalnik" : "Dodeli v Koledarju"}
              </button>
              {a && !g[game] && !locked && (
                <button
                  className={btn}
                  disabled={review.busy}
                  onClick={() => review.set({ scope: "games", key: game, status: "verified" })}
                >
                  Označi kot preverjeno
                </button>
              )}
            </span>
          </div>
        );
      })}

      {tasks.length > 0 && (
        <div className="space-y-1 border-t border-[color:var(--admin-line)] pt-2">
          <h3>Ročna opravila</h3>
          {tasks.map(({ t, k }) => {
            const e = (day.review.tasks ?? {})[k];
            const inCalendar = ["odmev", "quote", ...SCHEDULE_GAMES].includes(t.game.toLowerCase());
            return (
              <div key={k} className="flex flex-wrap items-center gap-2 text-[13px]">
                <Badge tone="info">{GAME_LABEL[t.game.toLowerCase()] ?? t.game}</Badge>
                <span className="min-w-0 flex-1">{t.reason}</span>
                <Done e={e} />
                <button
                  className={btn}
                  onClick={() => (inCalendar ? onOpenDay(day.date) : onOpenPuzzles())}
                >
                  {inCalendar ? "Odpri v Koledarju" : "Odpri Uganke"}
                </button>
                <button
                  className={btn}
                  disabled={review.busy}
                  onClick={() =>
                    review.set({ scope: "tasks", key: k, status: e ? null : "reviewed" })
                  }
                >
                  {e ? "Odpri znova" : "Označi kot pregledano"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

type SectionProps = DayProps & {
  locked: boolean;
  review: ReturnType<typeof useReview>;
  flash: (text: string) => void;
};

function OdmevSection({ day, from, locked, review, onOpenDay, flash }: SectionProps) {
  const qc = useQueryClient();
  const schedule = useServerFn(adminQueueScheduleSong);
  const song = day.schedule.song;
  const entry = (day.review.games ?? {})["odmev"];
  const [search, setSearch] = useState<{ term: string; candidate: number | null } | null>(null);
  const [manual, setManual] = useState("");
  const [picked, setPicked] = useState<Track | null>(null);
  const [hint, setHint] = useState("");
  const [clipMs, setClipMs] = useState(0);
  const [heard, setHeard] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const results = useQuery({
    queryKey: ["itunes-search", search?.term],
    enabled: !!search,
    retry: false,
    staleTime: 60_000,
    queryFn: async () => {
      const r = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(search!.term)}&entity=song&limit=8`,
      );
      if (!r.ok) throw new Error(`iTunes je vrnil napako ${r.status}`);
      return ((await r.json()) as { results?: Track[] }).results ?? [];
    },
  });
  const cand: OdmevCandidate | null =
    search?.candidate != null ? (day.payload.odmev[search.candidate] ?? null) : null;

  const confirm = useMutation({
    mutationFn: () =>
      schedule({
        data: {
          date: day.date,
          itunesId: picked!.trackId,
          hint,
          clipStartMs: clipMs,
          auditioned: heard,
          candidate: search?.candidate ?? null,
        },
      }),
    onSuccess: (r) => {
      if (r.ok) {
        flash(`Razporejeno: ${r.title} — ${r.artist}${r.number ? ` (Odmev #${r.number})` : ""}.`);
        setResult(null);
        setPicked(null);
        setSearch(null);
      } else setResult({ ok: false, text: r.message });
      qc.invalidateQueries({ queryKey: ["editorial-queue", from] });
    },
    onError: (e: Error) => setResult({ ok: false, text: e.message }),
  });

  const pick = (t: Track) => {
    setPicked(t);
    setHeard(false);
    setResult(null);
    setHint(cand?.hint ?? "");
    setClipMs(Math.min(cand?.clipStartMs ?? 0, MAX_CLIP_START_MS));
  };
  const hp = picked ? hintProblem(hint, picked.trackName, picked.artistName) : null;
  const clipTooLate = clipMs > MAX_CLIP_START_MS;

  return (
    <div className="space-y-2 border-t border-[color:var(--admin-line)] pt-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3>Odmev</h3>
        <Done e={entry} />
      </div>
      {result && (
        <div
          className={`text-[12px] ${result.ok ? "text-emerald-700" : "text-red-700"}`}
          role="status"
        >
          {result.text}
        </div>
      )}

      {song ? (
        <div className="space-y-2 rounded border border-[color:var(--admin-line)] p-2 text-[13px]">
          <div className="flex items-center gap-3">
            {song.artworkUrl && (
              <img src={song.artworkUrl} alt="" className="h-12 w-12 rounded object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <div className="font-bold">{song.title}</div>
              <div className={muted}>{song.artist}</div>
              <div>
                Namig: <b>{song.category}</b> · začetek {(song.clipStartMs / 1000).toFixed(1)} s ·{" "}
                {song.archiveNumber ? (
                  `Odmev #${song.archiveNumber}`
                ) : (
                  <span className="text-red-700">brez arhivske številke</span>
                )}
              </div>
            </div>
          </div>
          <audio controls preload="none" src={song.previewUrl} className="h-8 w-full" />
          <div className="flex flex-wrap gap-2">
            {!entry && !locked && (
              <button
                className={btnPrimary}
                disabled={review.busy}
                onClick={() => review.set({ scope: "games", key: "odmev", status: "kept" })}
              >
                Obdrži to pesem
              </button>
            )}
            <button className={btn} onClick={() => onOpenDay(day.date)}>
              Zamenjaj v Koledarju
            </button>
          </div>
          {day.payload.odmev.length > 0 && (
            <p className={`text-[12px] ${muted}`}>
              Dan že ima pesem, zato {day.payload.odmev.length} predlogov iz uvoza ni uporabljenih.
            </p>
          )}
        </div>
      ) : locked ? (
        <p className={`text-[12px] ${muted}`}>Dan je že objavljen; pesem uredi v Koledarju.</p>
      ) : (
        <>
          {day.payload.odmev.length === 0 && (
            <p className={`text-[12px] ${muted}`}>V uvozu ni predlogov. Uporabi ročno iskanje.</p>
          )}
          <ol className="space-y-1">
            {day.payload.odmev.map((c, i) => (
              <li
                key={`${c.artist}-${c.title}`}
                className="rounded border border-[color:var(--admin-line)] p-2 text-[13px]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <b>
                    {i + 1}. {c.artist} — {c.title}
                  </b>
                  {c.preferred && <Badge tone="info">prva izbira uvoza</Badge>}
                  {c.difficulty != null && (
                    <span className={`text-[12px] ${muted}`}>zahtevnost {c.difficulty}</span>
                  )}
                  <button
                    className={`${btn} ml-auto`}
                    onClick={() => {
                      setSearch({ term: `${c.artist} ${c.title}`, candidate: i });
                      setPicked(null);
                      results.refetch();
                    }}
                  >
                    {search?.candidate === i ? "Poišči znova" : "Poišči v iTunes"}
                  </button>
                </div>
                <div className={`text-[12px] ${muted}`}>
                  {c.hint && (
                    <>
                      Namig: <b>{c.hint}</b> ·{" "}
                    </>
                  )}
                  {c.connection && <>Povezava: {c.connection} · </>}
                  {c.recognition && <>Prepoznavnost: {c.recognition}</>}
                  {c.source && <> · Vir: {c.source}</>}
                </div>
              </li>
            ))}
          </ol>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (manual.trim()) {
                setSearch({ term: manual.trim(), candidate: null });
                setPicked(null);
              }
            }}
          >
            <input
              aria-label="Ročno iskanje pesmi"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="Ročno iskanje (naslov ali izvajalec)…"
              className="min-w-0 flex-1 rounded border border-[color:var(--admin-line)] px-2 py-1.5 text-[13px]"
            />
            <button className={btn} type="submit">
              Išči
            </button>
          </form>

          {search && (
            <div className="space-y-1">
              <div className="text-[12px] font-bold">Zadetki za »{search.term}«</div>
              {results.isFetching && <div className={`text-[12px] ${muted}`}>Iščem…</div>}
              {results.error && (
                <div className="text-[12px] text-red-700">
                  Iskanje ni uspelo: {(results.error as Error).message}{" "}
                  <button className={btn} onClick={() => results.refetch()}>
                    Poskusi znova
                  </button>
                </div>
              )}
              {results.data && results.data.length === 0 && (
                <div className="text-[12px]">
                  Ni zadetkov. Poskusi drug predlog ali ročno iskanje.
                </div>
              )}
              <ul className="divide-y divide-[color:var(--admin-line)] rounded border border-[color:var(--admin-line)]">
                {(results.data ?? []).map((t) => {
                  const m = cand ? classifyTrack(cand, t) : null;
                  return (
                    <li
                      key={t.trackId}
                      className={`flex flex-wrap items-center gap-2 p-2 text-[12px] ${picked?.trackId === t.trackId ? "bg-[color:var(--admin-bg)]" : ""}`}
                    >
                      {t.artworkUrl100 && (
                        <img
                          src={t.artworkUrl100}
                          alt=""
                          className="h-9 w-9 rounded object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-bold">{t.trackName}</div>
                        <div className={muted}>
                          {t.artistName} · {t.collectionName ?? "—"} ·{" "}
                          {t.releaseDate?.slice(0, 4) ?? "?"} · ID {t.trackId}
                        </div>
                      </div>
                      {m?.level === "exact" && (
                        <Badge tone="ok">ujemanje naslova in izvajalca</Badge>
                      )}
                      {m?.level === "version" && (
                        <Badge tone="warn">druga različica: {m.flags.join(", ")}</Badge>
                      )}
                      {m?.level === "partial" && (
                        <Badge tone="warn">delno: {m.flags.join(", ")}</Badge>
                      )}
                      {m?.level === "other" && <Badge tone="bad">ni ujemanja</Badge>}
                      {cand?.itunesId === t.trackId && <Badge tone="info">ID iz uvoza</Badge>}
                      {t.previewUrl ? (
                        <button className={btn} onClick={() => pick(t)}>
                          Izberi
                        </button>
                      ) : (
                        <Badge tone="bad">brez predogleda</Badge>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className={`text-[12px] ${muted}`}>
                Oznaka ujemanja primerja samo zapis naslova in izvajalca. Ali je posnetek pravi,
                presodiš šele s poslušanjem.
              </p>
            </div>
          )}

          {picked?.previewUrl && (
            <div className="space-y-2 rounded border border-dashed border-[var(--admin-accent)] p-2">
              <div className="text-[13px]">
                <b>{picked.trackName}</b> — {picked.artistName}{" "}
                <span className={muted}>
                  ({picked.collectionName ?? "—"}, ID {picked.trackId})
                </span>
              </div>
              <SongClipPicker
                key={picked.previewUrl}
                previewUrl={picked.previewUrl}
                valueMs={clipMs}
                onChange={setClipMs}
              />
              {clipTooLate && (
                <div className="text-[12px] text-red-700">
                  Začetek je lahko največ pri {MAX_CLIP_START_MS / 1000} s, sicer zmanjka prostora
                  za 10-sekundni odlomek.
                </div>
              )}
              <label className="block text-[12px] font-bold">
                Namig ({countWords(hint)}/{MAX_HINT_WORDS} besed)
                <input
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                  className="mt-1 w-full rounded border border-[color:var(--admin-line)] px-2 py-1.5 text-[13px] font-normal"
                />
              </label>
              {hp && <div className="text-[12px] text-red-700">{hp}</div>}
              <label className="flex items-start gap-2 text-[12px]">
                <input
                  type="checkbox"
                  checked={heard}
                  onChange={(e) => setHeard(e.target.checked)}
                  className="mt-0.5"
                />
                Poslušal/-a sem odlomek in potrjujem, da je to pravi posnetek.
              </label>
              <button
                className={btnPrimary}
                disabled={!heard || !!hp || clipTooLate || confirm.isPending}
                onClick={() => confirm.mutate()}
              >
                {confirm.isPending ? "Preverjam in vpisujem…" : `Razporedi na ${day.date}`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function QuoteSection({ day, from, locked, flash }: SectionProps) {
  const qc = useQueryClient();
  const approve = useServerFn(adminQueueApproveQuote);
  const setReview = useServerFn(adminQueueSetReview);
  const q = day.payload.quote!;
  const entry = (day.review.games ?? {})["quote"];
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const done = (r: { ok: boolean; message?: string }, okText: string) => {
    if (r.ok) {
      flash(okText);
      setMsg(null);
    } else setMsg({ ok: false, text: r.message ?? "Ni uspelo." });
    qc.invalidateQueries({ queryKey: ["editorial-queue", from] });
  };
  const m = useMutation({
    mutationFn: () => approve({ data: { date: day.date } }),
    onSuccess: (r) => done(r, "Misel je potrjena za ta dan."),
    onError: (e: Error) => setMsg({ ok: false, text: e.message }),
  });
  const skip = useMutation({
    mutationFn: () =>
      setReview({
        data: {
          date: day.date,
          scope: "games",
          key: "quote",
          status: entry?.status === "skipped" ? null : "skipped",
        },
      }),
    onSuccess: (r) =>
      done(r, entry?.status === "skipped" ? "Misel je spet med odprtimi." : "Misel je preskočena."),
  });
  const ta = day.payload.talkabout;
  return (
    <div className="space-y-2 border-t border-[color:var(--admin-line)] pt-2 text-[13px]">
      <div className="flex flex-wrap items-center gap-2">
        <h3>Misel dneva</h3>
        <Done e={entry} />
      </div>
      {day.schedule.quote && (
        <div>
          Na sporedu: <b>{day.schedule.quote.text}</b>
        </div>
      )}
      <blockquote className="rounded border border-[color:var(--admin-line)] p-2">
        <div className="font-serif text-[15px]">{composeQuoteText(q)}</div>
        <div className={`mt-1 text-[12px] ${muted}`}>
          Vir: {q.source || "ni naveden"} · Prevod: {q.translation || "ni podatka"}
          {q.why && <> · Zakaj: {q.why}</>}
        </div>
      </blockquote>
      {ta && (ta.main || ta.reserves.length > 0) && (
        <div className="text-[12px]">
          <b>Tema za pogovor:</b> {ta.main || "—"}
          {ta.reserves.length > 0 && (
            <span className={muted}> · Rezerve: {ta.reserves.join(" | ")}</span>
          )}
        </div>
      )}
      {msg && (
        <div
          className={`text-[12px] ${msg.ok ? "text-emerald-700" : "text-red-700"}`}
          role="status"
        >
          {msg.text}
        </div>
      )}
      {!locked && !day.schedule.quote && (
        <div className="flex gap-2">
          <button
            className={btnPrimary}
            disabled={m.isPending || entry?.status === "skipped"}
            onClick={() => m.mutate()}
          >
            Potrdi misel za {day.date}
          </button>
          <button className={btn} disabled={skip.isPending} onClick={() => skip.mutate()}>
            {entry?.status === "skipped" ? "Vrni med odprte" : "Preskoči"}
          </button>
        </div>
      )}
      {day.schedule.quote && !entry && (
        <p className={`text-[12px] ${muted}`}>
          Dan že ima misel, zato predlog iz uvoza ni uporabljen.
        </p>
      )}
    </div>
  );
}
