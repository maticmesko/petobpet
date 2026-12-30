import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { useCompletion } from "@/components/completion/GameCompletion";
import type { ResultInfo } from "@/components/ResultModal";
import { GameShell } from "@/components/GameShell";
import { useSolutionView } from "@/lib/solution-view";
import { useActiveClock, useOnceGuard } from "@/lib/game-session";
import { useGameProgress, useProgressAutosave } from "@/lib/game-progress";
import { markStreakAction } from "@/lib/streak-client";

/** Odlomki po poskusih — vsak naslednji je daljši. */
const STAGES = [0.1, 0.5, 1, 2, 5, 10] as const;
const MAX_TRIES = STAGES.length;

interface ITunesResult {
  trackId: number;
  trackName: string;
  artistName: string;
  artworkUrl100: string;
  previewUrl?: string;
}

interface Song {
  title: string;
  artist: string;
  previewUrl: string;
  artworkUrl: string | null;
  itunesId: number | null;
  category: string;
  clipStartMs?: number | null;
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** "0,1 s" ali "2 s" — slovenska decimalna vejica. */
function formatSec(n: number): string {
  return `${n.toString().replace(".", ",")} s`;
}

function matches(
  guess: { title: string; artist: string },
  truth: { title: string; artist: string },
): boolean {
  return (
    normalize(guess.title) === normalize(truth.title) &&
    normalize(guess.artist) === normalize(truth.artist)
  );
}

export function OdmevGame({
  game,
  song,
  onSubmit,
}: {
  game: GameMeta;
  song: Song;
  onSubmit: (r: {
    solved: boolean;
    mistakes: number;
    hintsUsed: number;
    gaveUp: boolean;
    durationMs: number;
  }) => Promise<ResultInfo>;
}) {
  interface Saved {
    stage: number;
    longerUsed?: number;
    guesses: Array<{ song: ITunesResult; correct: boolean }>;
    elapsedMs?: number;
  }
  const progress = useGameProgress<Saved>();
  const saved = progress.initial;

  const clock = useActiveClock(saved?.elapsedMs ?? 0);
  const once = useOnceGuard();
  const [stage, setStage] = useState(saved?.stage ?? 0);
  /** Vsak klik na daljši odlomek šteje kot namig (največ 5 — 6 dolžin istega posnetka). */
  const [longerUsed, setLongerUsed] = useState(saved?.longerUsed ?? 0);
  const [guesses, setGuesses] = useState<Array<{ song: ITunesResult; correct: boolean }>>(
    saved?.guesses ?? [],
  );
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ITunesResult[]>([]);
  const [selected, setSelected] = useState<ITunesResult | null>(null);
  const [searching, setSearching] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [done, setDone] = useState(false);
  const completion = useCompletion(game);

  useProgressAutosave<Omit<Saved, "elapsedMs">>(
    progress,
    done ? null : { stage, longerUsed, guesses },
    clock.elapsed,
  );

  // Zvok: <audio> je vedno na voljo (zanesljivo na iOS), WebAudio le kot izboljšava.
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const bufferRef = useRef<AudioBuffer | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const stopTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const a = new Audio();
    a.crossOrigin = "anonymous";
    a.preload = "auto";
    a.src = song.previewUrl;
    a.load();
    a.addEventListener("error", () => setAudioError(true));
    audioElRef.current = a;

    let cancelled = false;
    (async () => {
      try {
        const resp = await fetch(song.previewUrl);
        if (!resp.ok) return;
        const arr = await resp.arrayBuffer();
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        const buf = await ctx.decodeAudioData(arr);
        if (cancelled) {
          ctx.close().catch(() => {});
          return;
        }
        ctxRef.current = ctx;
        bufferRef.current = buf;
      } catch {
        // Ostane <audio> fallback.
      }
    })();

    return () => {
      cancelled = true;
      if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current);
      try {
        sourceRef.current?.stop();
      } catch {
        /* ignore */
      }
      sourceRef.current = null;
      ctxRef.current?.close().catch(() => {});
      ctxRef.current = null;
      bufferRef.current = null;
      a.pause();
      a.src = "";
      audioElRef.current = null;
    };
  }, [song.previewUrl]);

  const stopAll = useCallback(() => {
    if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current);
    stopTimerRef.current = null;
    if (sourceRef.current) {
      try {
        sourceRef.current.stop();
      } catch {
        /* ignore */
      }
      sourceRef.current = null;
    }
    const a = audioElRef.current;
    if (a) {
      a.pause();
      try {
        a.currentTime = 0;
      } catch {
        /* ignore */
      }
    }
    setPlaying(false);
  }, []);

  const clipStart = Math.max(0, (song.clipStartMs ?? 0) / 1000);

  const play = useCallback(
    (seconds: number) => {
      stopAll();
      setAudioError(false);
      setPlaying(true);

      const buf = bufferRef.current;
      const ctx = ctxRef.current;
      if (buf && ctx) {
        ctx.resume().catch(() => {});
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        const offset = Math.min(clipStart, Math.max(0, buf.duration - 0.5));
        const dur = Math.min(seconds, Math.max(0.1, buf.duration - offset));
        sourceRef.current = src;
        src.onended = () => setPlaying(false);
        try {
          src.start(0, offset, dur);
        } catch {
          setAudioError(true);
          setPlaying(false);
          return;
        }
        stopTimerRef.current = window.setTimeout(
          () => {
            try {
              src.stop();
            } catch {
              /* ignore */
            }
            setPlaying(false);
          },
          dur * 1000 + 40,
        );
        return;
      }

      const a = audioElRef.current;
      if (!a) {
        setPlaying(false);
        setAudioError(true);
        return;
      }
      try {
        a.currentTime = clipStart;
      } catch {
        /* ignore */
      }
      a.play()
        .then(() => {
          try {
            if (Math.abs(a.currentTime - clipStart) > 0.3) a.currentTime = clipStart;
          } catch {
            /* ignore */
          }
          stopTimerRef.current = window.setTimeout(() => {
            a.pause();
            setPlaying(false);
          }, seconds * 1000);
        })
        .catch(() => {
          setPlaying(false);
          setAudioError(true);
        });
    },
    [stopAll, clipStart],
  );

  // Iskanje po iTunes z zamikom.
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const t = window.setTimeout(async () => {
      try {
        const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=8`;
        const resp = await fetch(url);
        const j = (await resp.json()) as { results: ITunesResult[] };
        setResults((j.results ?? []).filter((r) => r.previewUrl));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => window.clearTimeout(t);
  }, [query]);

  const songFacts = useMemo(
    () => [{ icon: "🎵", title: `${song.title}`, body: `${song.artist} · ${song.category}` }],
    [song],
  );

  async function finish(solved: boolean, gaveUp: boolean, mistakes: number) {
    stopAll();
    setDone(true);
    progress.clear();
    const durationMs = clock.freeze();
    const snippet = STAGES[Math.min(stage, MAX_TRIES - 1)];
    const attempt = Math.min(stage + 1, MAX_TRIES);
    if (!once()) return;
    const r = await onSubmit({ solved, mistakes, hintsUsed: longerUsed, gaveUp, durationMs });
    completion.finish({
      ...r,
      extraFacts: songFacts,
      metric: {
        title: `${formatSec(snippet)} · ${attempt}. poskus`,
        body: "Krajši odlomek pomeni boljši rezultat.",
      },
      hideTimeFacts: true,
    });
  }

  async function submitGuess(pick?: ITunesResult) {
    const guess = pick ?? selected;
    if (!guess || done) return;
    markStreakAction("odmev");
    const correct = matches(
      { title: guess.trackName, artist: guess.artistName },
      { title: song.title, artist: song.artist },
    );
    const newGuesses = [...guesses, { song: guess, correct }];

    setGuesses(newGuesses);
    setSelected(null);
    setQuery("");
    setResults([]);
    if (correct) {
      await finish(true, false, newGuesses.filter((g) => !g.correct).length);
    } else if (stage + 1 < MAX_TRIES) {
      setStage(stage + 1);
    }
    // Ko so vsi odlomki odprti, igra ostane odprta — rešitve ne razkrijemo.
  }

  /** Odpre daljši odlomek — poskus se porabi, a ni "izpuščen". */
  async function longerSnippet() {
    if (done) return;
    markStreakAction("odmev");
    if (stage + 1 >= MAX_TRIES) {
      // Zadnja stopnja: samo ponovno predvajanje, brez razkritja in brez novega namiga.
      play(STAGES[MAX_TRIES - 1]);
      return;
    }
    const next = stage + 1;
    setStage(next);
    setLongerUsed((h) => h + 1);
    play(STAGES[next]);
  }

  const solutionView = useSolutionView();
  useEffect(() => {
    if (solutionView) setDone(true);
  }, [solutionView]);

  async function reveal() {
    if (done) return;
    await finish(false, true, guesses.length);
  }

  const color = `var(--${game.color})`;
  const currentSec = STAGES[stage];
  const nextSec = stage + 1 < MAX_TRIES ? STAGES[stage + 1] : null;

  const progressCells = useMemo(() => {
    return Array.from({ length: MAX_TRIES }, (_, i) => {
      if (i < stage) return guesses[i]?.correct ? "correct" : "used";
      if (i === stage && !done) return "current";
      if (done && guesses[i]?.correct) return "correct";
      return "empty";
    });
  }, [guesses, stage, done]);

  return (
    <>
      <GameShell
        game={game}
        startedAt={clock.startedAt}
        penaltyMs={longerUsed * 30_000}
        hintsUsed={longerUsed}
        mistakes={guesses.filter((g) => !g.correct).length}
        onGiveUp={reveal}
        puzzleTitle={song.category}
      >
        <div className="border border-border bg-card p-4" style={{ borderRadius: "var(--r-card)" }}>
          <div className="flex items-center justify-between game-status text-muted-foreground">
            <span>
              Poskus {Math.min(stage + 1, MAX_TRIES)} od {MAX_TRIES}
            </span>
            <span className="tabular-nums">{formatSec(currentSec)}</span>
          </div>
          <div className="mt-3 flex items-center justify-center gap-[3px] h-12" aria-hidden>
            {Array.from({ length: 40 }).map((_, i) => {
              const seed = (song.previewUrl.length * 7 + i * 13) % 100;
              const base =
                6 + (Math.abs(Math.sin(seed * 0.31)) + Math.abs(Math.cos(seed * 0.53))) * 12;
              return (
                <span
                  key={i}
                  className="block rounded-full transition-[height,opacity] duration-150"
                  style={{
                    width: 2,
                    height: `${base + (playing ? 10 : 0)}px`,
                    backgroundColor: color,
                    opacity: playing ? 0.95 : 0.4,
                  }}
                />
              );
            })}
          </div>
          <button
            onClick={() => play(done ? 30 : currentSec)}
            className="mt-3 mx-auto flex items-center justify-center gap-2 h-14 md:h-16 px-6 rounded-[var(--r-btn)] text-[15px] md:text-base font-bold text-white"
            style={{ backgroundColor: color }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M8 5v14l11-7z" />
            </svg>
            {playing ? "Predvajam…" : done ? "Poslušaj 30 s" : `Predvajaj ${formatSec(currentSec)}`}
          </button>
          {audioError && (
            <p className="mt-3 text-center text-xs text-muted-foreground" role="status">
              Zvoka ni bilo mogoče predvajati. Tapni gumb še enkrat.
            </p>
          )}
          {!done && (
            <div className="mt-4 border-t border-dashed border-border pt-3">
              <p className="text-center text-[13px] sm:text-[15px] font-bold">
                Ne prepoznaš pesmi?
              </p>
              <button
                onClick={longerSnippet}
                className="mt-2 w-full h-12 md:h-14 rounded-[var(--r-btn)] border-2 border-foreground bg-transparent text-[15px] md:text-base font-bold text-foreground flex items-center justify-center gap-2"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M13 5v14l9-7z" />
                  <path d="M2 5v14l9-7z" />
                </svg>
                {nextSec
                  ? `Poslušaj daljši odlomek · ${formatSec(nextSec)}`
                  : `Poslušaj še enkrat · ${formatSec(STAGES[MAX_TRIES - 1])}`}
              </button>
              <p className="mt-2 text-center text-[11px] text-muted-foreground">
                {nextSec
                  ? "Daljši odlomek porabi en poskus in šteje kot namig (+30 s)."
                  : "To je najdaljši odlomek. Ugibaš lahko, dokler velja današnja izdaja."}
              </p>
            </div>
          )}
        </div>

        <div className="flex justify-center gap-2">
          {progressCells.map((s, i) => (
            <span
              key={i}
              className="grid place-items-center h-7 w-7 rounded-full text-[11px] font-bold tabular-nums"
              style={{
                backgroundColor:
                  s === "correct"
                    ? color
                    : s === "used"
                      ? "var(--muted)"
                      : s === "current"
                        ? "var(--foreground)"
                        : "transparent",
                color: s === "correct" || s === "current" ? "white" : "var(--muted-foreground)",
                border: s === "empty" ? "1.5px solid var(--border)" : "none",
              }}
            >
              {i + 1}
            </span>
          ))}
        </div>

        {!done && (
          <div className="space-y-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Naslov ali izvajalec pesmi"
              className="w-full border border-border bg-background px-4 py-3 text-[15px] sm:text-[17px]"
              style={{ borderRadius: "var(--r-input)" }}
            />
            {searching && <div className="text-xs text-muted-foreground">Iščem…</div>}
            {results.length > 0 && (
              <ul
                className="max-h-64 overflow-y-auto border border-border divide-y divide-border"
                style={{ borderRadius: "var(--r-input)" }}
              >
                {results.map((r) => (
                  <li key={r.trackId}>
                    <button
                      onClick={() => {
                        setSelected(r);
                        void submitGuess(r);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-muted ${selected?.trackId === r.trackId ? "bg-muted" : ""}`}
                    >
                      {r.artworkUrl100 && (
                        <img
                          src={r.artworkUrl100}
                          alt=""
                          className="h-10 w-10 rounded object-cover"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="truncate text-sm sm:text-base font-bold">{r.trackName}</div>
                        <div className="truncate text-xs text-muted-foreground">{r.artistName}</div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="pt-1 text-center text-[12px] text-muted-foreground">
              Tapni pesem na seznamu in ugibanje se takoj potrdi.
            </p>
          </div>
        )}

        {done && (
          <div
            className="border border-border bg-card p-4 text-center"
            style={{ borderRadius: "var(--r-card)" }}
          >
            <div className="eyebrow text-muted-foreground">Pesem dneva</div>
            {song.artworkUrl && (
              <img
                src={song.artworkUrl}
                alt=""
                className="mx-auto mt-2 h-32 w-32 rounded object-cover"
              />
            )}
            <div className="mt-2 font-serif text-xl font-bold">{song.title}</div>
            <div className="text-sm text-muted-foreground">{song.artist}</div>
          </div>
        )}

        {guesses.length > 0 && (
          <ul className="space-y-1 text-xs">
            {guesses.map((g, i) => (
              <li key={i} className="flex items-center gap-2">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: g.correct ? color : "var(--muted-foreground)" }}
                />
                <span className={`truncate ${g.correct ? "font-bold" : "text-muted-foreground"}`}>
                  {g.song.trackName} — {g.song.artistName}
                </span>
              </li>
            ))}
          </ul>
        )}
      </GameShell>
      {completion.node}
    </>
  );
}
