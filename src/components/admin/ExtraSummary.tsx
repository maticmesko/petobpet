import { useQuery } from "@tanstack/react-query";
import { EXTRA_GAMES, isExtraKey } from "@/lib/extra/games";
import { adminExtraSummary } from "@/lib/extra/results.functions";
import { gameName } from "@/lib/stats/games";
import { formatDuration } from "@/lib/time";

const name = (k: string) =>
  k === "sudoku6"
    ? "Sudoku 6 × 6"
    : k === "sudoku9"
      ? "Sudoku 9 × 9"
      : isExtraKey(k)
        ? EXTRA_GAMES[k].name
        : gameName(k);
/** Igranost dodatnih iger in križank v zadnjih 28 dneh. */
export function ExtraSummary() {
  const q = useQuery({ queryKey: ["admin-extra-summary"], queryFn: () => adminExtraSummary() });
  return (
    <section>
      <h2 className="font-bold">Dodatne igre in križanke</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Končane igre v zadnjih 28 dneh. Beleženje se začne z objavo te različice.
      </p>
      {q.isLoading ? (
        <p className="mt-2 text-sm text-muted-foreground">Nalagam …</p>
      ) : q.isError ? (
        <p className="mt-2 text-sm text-destructive">{q.error.message}</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-1">Igra</th>
                <th className="text-right">Igralci</th>
                <th className="text-right">Končane</th>
                <th className="text-right">Rešene</th>
                <th className="text-right">Srednji čas</th>
              </tr>
            </thead>
            <tbody>
              {[...(q.data ?? [])]
                .sort((a, b) => b.finished - a.finished)
                .map((r) => (
                  <tr key={r.game} className="border-t">
                    <td className="py-1.5 font-bold">{name(r.game)}</td>
                    <td className="text-right">{r.players}</td>
                    <td className="text-right">{r.finished}</td>
                    <td className="text-right">{r.finished ? `${r.solvedPct} %` : "—"}</td>
                    <td className="text-right">
                      {r.medianMs === null ? "—" : formatDuration(r.medianMs)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
