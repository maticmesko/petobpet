import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Izbira začetka odlomka (clip start) za pesem dneva.
 * Admin lahko posluša 0,1 s / 1 s / 5 s odlomek točno tako, kot ga bo slišal igralec.
 */
export function SongClipPicker({
  previewUrl,
  valueMs,
  onChange,
}: {
  previewUrl: string;
  valueMs: number;
  onChange: (ms: number) => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const [duration, setDuration] = useState(30);
  const [playing, setPlaying] = useState<number | null>(null);

  useEffect(() => {
    const a = new Audio();
    a.preload = "auto";
    a.src = previewUrl;
    a.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(a.duration) && a.duration > 0) setDuration(a.duration);
    });
    a.load();
    audioRef.current = a;
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      a.pause();
      a.src = "";
      audioRef.current = null;
    };
  }, [previewUrl]);

  const stop = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    const a = audioRef.current;
    if (a) a.pause();
    setPlaying(null);
  }, []);

  const playClip = useCallback(
    (seconds: number) => {
      stop();
      const a = audioRef.current;
      if (!a) return;
      const start = Math.min(valueMs / 1000, Math.max(0, duration - 0.3));
      try {
        a.currentTime = start;
      } catch {
        /* ignore */
      }
      setPlaying(seconds);
      a.play()
        .then(() => {
          timerRef.current = window.setTimeout(() => {
            a.pause();
            setPlaying(null);
          }, seconds * 1000);
        })
        .catch(() => setPlaying(null));
    },
    [stop, valueMs, duration],
  );

  const maxMs = Math.max(0, Math.round((duration - 0.5) * 1000));
  const sec = (valueMs / 1000).toFixed(1).replace(".", ",");

  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-2">
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          Začetek odlomka
        </span>
        <span className="font-serif text-sm font-bold tabular-nums">{sec} s</span>
      </div>
      <input
        type="range"
        min={0}
        max={maxMs}
        step={100}
        value={Math.min(valueMs, maxMs)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary"
      />
      <div className="flex items-center gap-1.5">
        {[0.1, 1, 5].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => (playing === s ? stop() : playClip(s))}
            className={`rounded border px-2 py-1 text-[11px] font-bold ${
              playing === s
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:bg-muted"
            }`}
          >
            {playing === s ? "■" : "▶"} {s.toString().replace(".", ",")} s
          </button>
        ))}
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChange(Math.max(0, valueMs - 500))}
            className="rounded border border-border px-2 py-1 text-[11px] hover:bg-muted"
          >
            −0,5 s
          </button>
          <button
            type="button"
            onClick={() => onChange(Math.min(maxMs, valueMs + 500))}
            className="rounded border border-border px-2 py-1 text-[11px] hover:bg-muted"
          >
            +0,5 s
          </button>
        </div>
      </div>
      <p className="text-[10px] leading-snug text-muted-foreground">
        Igralec sliši odlomek od te točke naprej (0,1 s → 10 s). Posnetek je dolg{" "}
        {duration.toFixed(0)} s.
      </p>
    </div>
  );
}
