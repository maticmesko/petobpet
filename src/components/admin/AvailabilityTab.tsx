import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  adminAvailability,
  adminSetGameSwitch,
  adminSetDayDisabled,
} from "@/lib/availability.functions";
import { getPuzzleDate } from "@/lib/time";
import { ArchiveSection } from "@/components/admin/OptionalGamesTab";

const DAILY = ["povezave", "casovnica", "vijuga", "odmev", "planinka"] as const;
const OPTIONAL = ["flux", "mini", "midi", "skandi"] as const;
type Key = (typeof DAILY)[number] | (typeof OPTIONAL)[number];

const LABEL: Record<Key, string> = {
  povezave: "Povezave",
  casovnica: "Časovnica",
  vijuga: "Vijuga",
  odmev: "Odmev",
  planinka: "Planinka",
  flux: "Preklop",
  mini: "Mini križanka",
  midi: "Midi križanka",
  skandi: "Vikend skandinavka",
};

/** Vidnost iger: trajno stikalo na igro + izklop uganke posameznega dneva. */
export function AvailabilityTab() {
  const qc = useQueryClient();
  const today = getPuzzleDate();
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState("");

  const q = useQuery({
    queryKey: ["availability", date],
    queryFn: () => adminAvailability({ data: { from: date, to: date } }),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["availability"] });
    qc.invalidateQueries({ queryKey: ["optional-settings"] });
    qc.invalidateQueries({ queryKey: ["disabled-games"] });
  };

  const toggleSwitch = useMutation({
    mutationFn: (v: { gameKey: Key; isVisible: boolean }) => adminSetGameSwitch({ data: v }),
    onSuccess: invalidate,
    onError: (e: Error) => alert(e.message),
  });

  const toggleDay = useMutation({
    mutationFn: (v: { gameKey: Key; disabled: boolean }) =>
      adminSetDayDisabled({
        data: { gameKey: v.gameKey, date, disabled: v.disabled, reason: reason || undefined },
      }),
    onSuccess: invalidate,
    onError: (e: Error) => alert(e.message),
  });

  const switches = q.data?.switches ?? [];
  const isOn = (k: Key) => switches.find((s) => s.game_key === k)?.is_visible ?? true;
  const dayOff = (k: Key) => (q.data?.days ?? []).some((d) => d.game_key === k);

  return (
    <div className="space-y-8">
      <ArchiveSection />

      <section>
        <h2 className="font-bold">Izklop uganke za posamezen dan</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Uporabi ob napaki v uganki. Kartica igre se tisti dan skrije z naslovnice (peterček
          postane 4/4) in igre ni mogoče odpreti — tudi tistim, ki jo že rešujejo.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value || today)}
            className="rounded border px-2 py-1 text-sm"
          />
          {date === today && (
            <span className="rounded-full border px-2 py-0.5 text-[11px] uppercase">Danes</span>
          )}
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Razlog (neobvezno)"
            className="min-w-[200px] flex-1 rounded border px-2 py-1 text-sm"
          />
        </div>
        <div className="mt-3 divide-y rounded-lg border bg-card">
          {[...DAILY, ...OPTIONAL].map((k) => {
            const off = dayOff(k);
            const note = (q.data?.days ?? []).find((d) => d.game_key === k)?.reason;
            return (
              <div key={k} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                <span className="font-medium">{LABEL[k]}</span>
                {!isOn(k) && (
                  <span className="text-[11px] text-muted-foreground">
                    (igra je trajno izklopljena)
                  </span>
                )}
                {off && note && (
                  <span className="text-[11px] text-muted-foreground">· {note}</span>
                )}
                <span className={`ml-auto text-xs ${off ? "text-destructive" : "text-muted-foreground"}`}>
                  {off ? "Izklopljena" : "Na voljo"}
                </span>
                <button
                  disabled={toggleDay.isPending}
                  onClick={() => toggleDay.mutate({ gameKey: k, disabled: !off })}
                  className={`rounded-full px-3 py-1 text-xs font-bold disabled:opacity-40 ${
                    off
                      ? "border border-foreground"
                      : "bg-foreground text-background"
                  }`}
                >
                  {off ? "Vklopi" : "Izklopi ta dan"}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="font-bold">Trajni izklop igre</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Igra je skrita povsod, dokler je ne vklopiš nazaj. Uporabi za igre pred lansiranjem.
        </p>
        <div className="mt-3 divide-y rounded-lg border bg-card">
          {[...DAILY, ...OPTIONAL].map((k) => (
            <div key={k} className="flex items-center gap-3 p-3 text-sm">
              <span className="font-medium">{LABEL[k]}</span>
              <span className="ml-auto text-xs text-muted-foreground">
                {isOn(k) ? "Vklopljena" : "Izklopljena"}
              </span>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={isOn(k)}
                  disabled={toggleSwitch.isPending}
                  onChange={(e) => toggleSwitch.mutate({ gameKey: k, isVisible: e.target.checked })}
                />
                vidna
              </label>
            </div>
          ))}
          {q.isLoading && <div className="p-3 text-sm text-muted-foreground">Nalagam…</div>}
        </div>
      </section>
    </div>
  );
}

export default AvailabilityTab;
