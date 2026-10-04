import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { BrandBars } from "@/components/BrandBars";
import { formatDuration } from "@/lib/time";

export function ShareSheet({
  gameName,
  number,
  score,
  totalMs,
  imprintCount,
  color,
  text,
  onClose,
}: {
  gameName?: string;
  number?: number;
  score?: number;
  totalMs?: number;
  imprintCount?: number;
  color?: string;
  text: string;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setMessage("Kopiranje ni uspelo");
    }
  }

  async function share() {
    try {
      if (navigator.share) await navigator.share({ text });
      else await copy();
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") setMessage("Deljenje ni uspelo");
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-dim md:items-center md:p-6" onMouseDown={onClose}>
      <div ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Deli rezultat" onMouseDown={(event) => event.stopPropagation()} className="w-full rounded-t-[14px] border-t border-border bg-background px-5 pb-[max(2.125rem,env(safe-area-inset-bottom))] pt-3 md:max-w-[500px] md:rounded-[18px] md:border">
        <div className="mx-auto h-1 w-9 rounded-sm bg-border" aria-hidden />
        <h2 className="mt-4 border-b border-foreground pb-2 eyebrow">Deli rezultat</h2>
        <div className="mt-4 rounded-[10px] border border-border bg-card p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
            <p className="truncate font-serif text-xl font-black">Top5<span className="font-normal italic">ob</span>5{number ? ` · Št. ${number}` : ""}</p>
            <span className="shrink-0 text-xs text-muted-foreground">5ob5.si</span>
          </div>
          {color && <BrandBars variant="single" active={color as never} size="share" className="mt-2.5" />}
          {gameName && typeof score === "number" && typeof totalMs === "number" && <p className="mt-2.5 text-[15px]">{gameName} · {score} točk · {formatDuration(totalMs)}</p>}
          {color && typeof imprintCount === "number" && <div className="mt-2.5 grid w-fit grid-cols-4 gap-[3px]" aria-label="Odtis rezultata">
            {Array.from({ length: imprintCount }).map((_, index) => <span key={index} className="size-[18px] rounded-[2px]" style={{ backgroundColor: `var(--${color})` }} />)}
          </div>}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button size="lg" variant="outline" onClick={copy}>{copied ? "Kopirano" : "Kopiraj"}</Button>
          <Button size="lg" onClick={share}>Deli …</Button>
        </div>
        {message && <p className="mt-3 text-center text-xs text-muted-foreground" role="status">{message}</p>}
      </div>
    </div>
  );
}