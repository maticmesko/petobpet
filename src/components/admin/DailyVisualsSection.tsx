import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminListDailyVisuals,
  adminSaveDailyVisual,
  adminDeleteDailyVisual,
} from "@/lib/admin.functions";
import { getPuzzleDate } from "@/lib/time";
import { DailyVisualPreview } from "./DailyVisualPreview";

/**
 * Slika dneva — občasno nadomesti pozitivno misel.
 * Načrtuje se po točnem datumu (YYYY-MM-DD), ne po MM-DD, ker gre za enkratne slike.
 */
export function DailyVisualsSection() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["daily-visuals"], queryFn: () => adminListDailyVisuals() });

  const [date, setDate] = useState(getPuzzleDate());
  const [occasion, setOccasion] = useState("");
  const [caption, setCaption] = useState("");
  const [alt, setAlt] = useState("");
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<{
    url: string;
    alt?: string | null;
    caption?: string | null;
    occasion?: string | null;
  } | null>(null);

  const save = useMutation({
    mutationFn: () =>
      adminSaveDailyVisual({
        data: {
          date,
          dataUrl,
          alt: alt || null,
          caption: caption || null,
          occasion: occasion || null,
        },
      }),
    onSuccess: () => {
      setDataUrl(null);
      setOccasion("");
      setCaption("");
      setAlt("");
      if (fileRef.current) fileRef.current.value = "";
      qc.invalidateQueries({ queryKey: ["daily-visuals"] });
    },
    onError: (e: Error) => setErr(e.message),
  });

  const del = useMutation({
    mutationFn: (d: string) => adminDeleteDailyVisual({ data: { date: d } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["daily-visuals"] }),
  });

  function onPick(file: File | undefined) {
    setErr(null);
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setErr("Slika je prevelika (max 6 MB).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setDataUrl(String(reader.result));
    reader.readAsDataURL(file);
  }

  const rows = list.data ?? [];

  return (
    <section className="rounded-2xl bg-card border border-border p-4 space-y-4">
      <div>
        <h2 className="font-bold">Slika dneva</h2>
        <p className="text-xs text-muted-foreground">
          Naloži sliko (JPG/PNG/WEBP) za točen datum. Tisti dan se pred uganko namesto pozitivne
          misli prikaže slika — enak počasen fade in in dotik za nadaljevanje.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-bold uppercase text-muted-foreground">
          Datum
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
          />
        </label>
        <label className="block text-xs font-bold uppercase text-muted-foreground">
          Priložnost (eyebrow, neobvezno)
          <input
            value={occasion}
            onChange={(e) => setOccasion(e.target.value)}
            placeholder="npr. DAN DRŽAVNOSTI"
            className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
          />
        </label>
        <label className="block text-xs font-bold uppercase text-muted-foreground">
          Napis pod sliko (neobvezno)
          <input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
          />
        </label>
        <label className="block text-xs font-bold uppercase text-muted-foreground">
          Alt besedilo (dostopnost)
          <input
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
            className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => onPick(e.target.files?.[0])}
          className="text-xs"
        />
        <button
          onClick={() => {
            setErr(null);
            save.mutate();
          }}
          disabled={save.isPending || !dataUrl}
          className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-40"
        >
          {save.isPending ? "Shranjujem…" : "Shrani sliko za datum"}
        </button>
        <button
          onClick={() => setPreview({ url: dataUrl!, alt, caption, occasion })}
          disabled={!dataUrl}
          className="rounded-full border border-border px-4 py-2 text-sm font-bold disabled:opacity-40"
        >
          👁 Predogled
        </button>
        {err && <span className="text-xs text-red-600">{err}</span>}
      </div>

      {dataUrl && (
        <div className="rounded-xl border border-border p-3">
          <div className="eyebrow text-[10px] text-muted-foreground">Predogled</div>
          <img src={dataUrl} alt="Predogled" className="mt-2 max-h-52 w-auto object-contain" />
        </div>
      )}

      <div>
        <div className="eyebrow text-[10px] text-muted-foreground">Načrtovane slike</div>
        {list.isLoading && <div className="mt-2 text-xs text-muted-foreground">Nalagam…</div>}
        {!list.isLoading && rows.length === 0 && (
          <div className="mt-2 text-xs text-muted-foreground">Ni naloženih slik.</div>
        )}
        <ul className="mt-2 divide-y divide-border">
          {rows.map((r) => (
            <li key={r.date} className="flex items-center gap-3 py-2">
              {r.url && (
                <img
                  src={r.url}
                  alt=""
                  className="h-12 w-16 rounded object-cover border border-border"
                />
              )}
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-mono font-bold">{r.date}</div>
                <div className="text-xs text-muted-foreground truncate">
                  {[r.occasion, r.caption].filter(Boolean).join(" · ") || "—"}
                </div>
              </div>
              {r.url && (
                <button
                  onClick={() =>
                    setPreview({
                      url: r.url!,
                      alt: r.alt,
                      caption: r.caption,
                      occasion: r.occasion,
                    })
                  }
                  className="text-xs font-bold text-primary underline"
                >
                  Predogled
                </button>
              )}
              <button
                onClick={() => {
                  if (confirm(`Izbrišem sliko za ${r.date}?`)) del.mutate(r.date);
                }}
                className="text-xs text-red-600 underline"
              >
                Izbriši
              </button>
            </li>
          ))}
        </ul>
      </div>
      {preview && <DailyVisualPreview {...preview} onClose={() => setPreview(null)} />}
    </section>
  );
}
