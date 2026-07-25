import { useEffect, useMemo, useRef, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import { GameShell } from "@/components/GameShell";
import { GameActionBar } from "@/components/GameActionBar";
import { ResultModal, type ResultInfo } from "@/components/ResultModal";

const STAGES = [0.1, 0.5, 2, 4, 8, 15] as const;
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
  const s = n.toString().replace(".", ",");
  return `${s} s`;
}

function matches(guess: { title: string; artist: string }, truth: { title: string; artist: string }): boolean {
  return normalize(guess.title) === normalize(truth.title) && normalize(guess.artist) === normalize(truth.artist);
}

export function OdmevGame({
  game,
  song,
  onSubmit,
}: {
  game: GameMeta;
  song: Song;
  onSubmit: (r: { solved: boolean; mistakes: number; hintsUsed: number; gaveUp: boolean }) => Promise<ResultInfo>;
}) {
  const [startedAt] = useState(() => Date.now());
  const [stage, setStage] = useState(0);
  const [guesses, setGuesses] = useState<Array<{ song: ITunesResult; correct: boolean }>>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ITunesResult[]>([]);
  const [selected, setSelected] = useState<ITunesResult | null>(null);
  const [searching, setSearching] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState(false);
  const [result, setResult] = useState<ResultInfo | null>(null);

  // Audio infrastructure — decode once, slice per stage.
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const fallbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const stopTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AC();
        const resp = await fetch(song.previewUrl);
        const arr = await resp.arrayBuffer();
        const buf = await ctx.decodeAudioData(arr);
        if (cancelled) return;
        audioCtxRef.current = ctx;
        audioBufferRef.current = buf;
      } catch {
        // Fallback: plain <audio>
        if (cancelled) return;
        const a = new Audio(song.previewUrl);
        a.crossOrigin = "anonymous";
        a.preload = "auto";
        fallbackAudioRef.current = a;
      }
    })();
    return () => {
      cancelled = true;
      if (stopTimeoutRef.current) window.clearTimeout(stopTimeoutRef.current);
      activeSourceRef.current?.stop();
      audioCtxRef.current?.close().catch(() => {});
      fallbackAudioRef.current?.pause();
    };
  }, [song.previewUrl]);

  function play(seconds: number) {
    // Stop anything currently playing
    if (stopTimeoutRef.current) window.clearTimeout(stopTimeoutRef.current);
    if (activeSourceRef.current) {
      try { activeSourceRef.current.stop(); } catch { /* empty */ }
      activeSourceRef.current = null;
    }
    if (fallbackAudioRef.current) {
      fallbackAudioRef.current.pause();
      fallbackAudioRef.current.currentTime = 0;
    }
    setPlaying(true);

    const buf = audioBufferRef.current;
    const ctx = audioCtxRef.current;
    if (buf && ctx) {
      ctx.resume().catch(() => {});
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      const dur = Math.min(seconds, buf.duration);
      src.start(0, 0, dur);
      activeSourceRef.current = src;
      src.onended = () => setPlaying(false);
      stopTimeoutRef.current = window.setTimeout(() => {
        try { src.stop(); } catch { /* empty */ }
        setPlaying(false);
      }, dur * 1000 + 30);
    } else if (fallbackAudioRef.current) {
      const a = fallbackAudioRef.current;
      a.currentTime = 0;
      a.play().catch(() => {});
      stopTimeoutRef.current = window.setTimeout(() => {
        a.pause();
        setPlaying(false);
      }, seconds * 1000);
    } else {
      setPlaying(false);
    }
  }

  // iTunes debounced search
  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    setSearching(true);
    const t = window.setTimeout(async () => {
      try {
        const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=8`;
        const resp = await fetch(url);
        const j = await resp.json() as { results: ITunesResult[] };
        setResults((j.results ?? []).filter((r) => r.previewUrl));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => window.clearTimeout(t);
  }, [query]);

  async function submitGuess() {
    if (!selected || done) return;
    const correct = matches(
      { title: selected.trackName, artist: selected.artistName },
      { title: song.title, artist: song.artist },
    );
    const newGuesses = [...guesses, { song: selected, correct }];
    setGuesses(newGuesses);
    setSelected(null);
    setQuery("");
    setResults([]);
    if (correct) {
      setDone(true);
      const r = await onSubmit({ solved: true, mistakes: newGuesses.filter((g) => !g.correct).length, hintsUsed: stage, gaveUp: false });
      setTimeout(() => setResult(r), 1200);
    } else {
      if (stage + 1 >= MAX_TRIES) {
        // Out of tries
        setDone(true);
        const r = await onSubmit({ solved: false, mistakes: newGuesses.length, hintsUsed: stage, gaveUp: false });
        setTimeout(() => setResult(r), 800);
      } else {
        setStage(stage + 1);
      }
    }
  }

  function skip() {
    if (done) return;
    if (stage + 1 >= MAX_TRIES) {
      setDone(true);
      void (async () => {
        const r = await onSubmit({ solved: false, mistakes: guesses.length, hintsUsed: stage, gaveUp: false });
        setTimeout(() => setResult(r), 800);
      })();
    } else {
      setGuesses([...guesses, { song: { trackId: -1, trackName: "(izpuščeno)", artistName: "", artworkUrl100: "" }, correct: false }]);
      setStage(stage + 1);
    }
  }

  async function reveal() {
    if (done) return;
    setDone(true);
    const r = await onSubmit({ solved: false, mistakes: guesses.length, hintsUsed: stage, gaveUp: true });
    setResult(r);
  }

  const color = `var(--${game.color})`;
  const currentSec = STAGES[stage];

  const progressCells = useMemo(() => {
    return Array.from({ length: MAX_TRIES }, (_, i) => {
      if (i < guesses.length) return guesses[i].correct ? "correct" : "wrong";
      if (i === guesses.length && !done) return "current";
      return "empty";
    });
  }, [guesses, done]);

  return (
    <>
      <GameShell
        game={game}
        startedAt={startedAt}
        penaltyMs={0}
        hintsUsed={0}
        onGiveUp={reveal}
        puzzleTitle={song.category}
      >
        {/* Waveform / play area — kompaktnejša kartica */}
        <div className="border border-border bg-card p-4" style={{ borderRadius: "var(--r-card)" }}>
          <div className="flex items-center justify-between game-status text-muted-foreground">
            <span>Poskus {Math.min(stage + 1, MAX_TRIES)} od {MAX_TRIES}</span>
            <span className="tabular-nums">{formatSec(currentSec)}</span>
          </div>
          <div className="mt-3 flex items-center justify-center gap-[3px] h-12" aria-hidden>
            {Array.from({ length: 40 }).map((_, i) => {
              // Deterministična psevdo-valovna oblika iz preview URL, tako je stabilna.
              const seed = (song.previewUrl.length * 7 + i * 13) % 100;
              const base = 6 + (Math.abs(Math.sin(seed * 0.31)) + Math.abs(Math.cos(seed * 0.53))) * 12;
              return (
                <span
                  key={i}
                  className="block rounded-full transition-[height,opacity] duration-150"
                  style={{
                    width: 2,
                    height: playing ? `${base + Math.abs(Math.sin((i + Date.now() / 60) * 0.6)) * 24}px` : `${base}px`,
                    backgroundColor: color,
                    opacity: playing ? 0.95 : 0.4,
                  }}
                />
              );
            })}
          </div>
          <button
            onClick={() => play(currentSec)}
            disabled={done}
            className="mt-3 mx-auto flex items-center justify-center gap-2 h-14 md:h-16 px-6 rounded-2xl text-[15px] md:text-base font-bold text-white disabled:opacity-40 disabled:bg-muted disabled:text-foreground/60"
            style={{ backgroundColor: done ? undefined : color }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M8 5v14l11-7z"/>
            </svg>
            {playing ? "Predvajam…" : `Predvajaj ${formatSec(currentSec)} odlomek`}
          </button>
        </div>

        {/* Attempt indicator — 1 2 3 4 5 6 s stanji */}
        <div className="flex justify-center gap-2">
          {progressCells.map((s, i) => (
            <span
              key={i}
              className="grid place-items-center h-7 w-7 rounded-full text-[11px] font-bold tabular-nums"
              style={{
                backgroundColor:
                  s === "correct" ? color
                  : s === "wrong" ? "var(--muted)"
                  : s === "current" ? "var(--foreground)"
                  : "transparent",
                color: s === "correct" || s === "current" ? "white" : s === "wrong" ? "var(--muted-foreground)" : "var(--muted-foreground)",
                border: s === "empty" ? "1.5px solid var(--border)" : "none",
              }}
            >
              {i + 1}
            </span>
          ))}
        </div>

        {/* Guess input */}
        {!done && (
          <div className="space-y-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Naslov ali izvajalec pesmi"
              className="w-full border border-border bg-background px-4 py-3 text-[15px]"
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
                      onClick={() => setSelected(r)}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-muted ${selected?.trackId === r.trackId ? "bg-muted" : ""}`}
                    >
                      {r.artworkUrl100 && <img src={r.artworkUrl100} alt="" className="h-10 w-10 rounded object-cover" />}
                      <div className="flex-1 min-w-0">
                        <div className="truncate text-sm font-bold">{r.trackName}</div>
                        <div className="truncate text-xs text-muted-foreground">{r.artistName}</div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <GameActionBar>
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <button
                  onClick={submitGuess}
                  disabled={!selected}
                  className="h-14 md:h-16 rounded-2xl text-[16px] md:text-lg font-bold text-white disabled:opacity-50 disabled:bg-muted disabled:text-foreground/60"
                  style={{ backgroundColor: selected ? color : undefined }}
                >
                  Ugani
                </button>
                <button
                  onClick={skip}
                  className="h-14 md:h-16 rounded-2xl border-[1.5px] border-foreground bg-card px-4 text-[13px] md:text-sm font-bold whitespace-nowrap"
                >
                  PRESKOČI POSKUS →
                </button>
              </div>
            </GameActionBar>
          </div>
        )}

        {done && (
          <div className="border border-border bg-card p-4 text-center" style={{ borderRadius: "var(--r-card)" }}>
            <div className="eyebrow text-muted-foreground">Pesem dneva</div>
            {song.artworkUrl && <img src={song.artworkUrl} alt="" className="mx-auto mt-2 h-32 w-32 rounded object-cover" />}
            <div className="mt-2 font-serif text-xl font-bold">{song.title}</div>
            <div className="text-sm text-muted-foreground">{song.artist}</div>
            <button
              onClick={() => play(30)}
              className="mt-3 rounded-2xl border-[1.5px] border-foreground bg-card px-4 py-2 text-xs font-bold"
            >
              Poslušaj 30s odlomek
            </button>
          </div>
        )}

        {/* Previous guesses */}
        {guesses.length > 0 && (
          <ul className="space-y-1 text-xs">
            {guesses.map((g, i) => (
              <li key={i} className="flex items-center gap-2">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: g.correct ? color : "var(--muted-foreground)" }}
                />
                <span className={`truncate ${g.correct ? "font-bold" : "text-muted-foreground"}`}>
                  {g.song.trackName === "(izpuščeno)" ? "Izpuščeno" : `${g.song.trackName} — ${g.song.artistName}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </GameShell>
      {result && <ResultModal game={game} result={result} onClose={() => setResult(null)} />}
    </>
  );
}
