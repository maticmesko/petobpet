import { AlertTriangle, Check, MinusCircle, Sparkles } from "lucide-react";
import { GAME_COLOR, GAME_LABEL } from "@/lib/social/spec";

type PerGame = {
  game: string;
  attempts: number;
  solveRate: number;
  medianMs: number;
  deltaPp: number;
  reach: number;
  enough: boolean;
};

export type InsightsData = {
  date: string;
  players: number;
  attempts: number;
  fiveOfFive: number;
  perGame: PerGame[];
  insights: Array<{ id: string; gameKey: string | null; title: string; line: string }>;
  recommendations: Array<{ action: "feature" | "stat" | "skip"; gameKey: string; reason: string }>;
  slovenia: string[];
  worthPosting: boolean;
};

const ACTION: Record<string, { label: string; icon: typeof Check }> = {
  feature: { label: "IZPOSTAVI", icon: Check },
  stat: { label: "PODATEK", icon: Sparkles },
  skip: { label: "PRESKOČI", icon: MinusCircle },
};

function pct(x: number) {
  return `${Math.round(x * 100)} %`;
}

/** Priporočila za današnjo objavo + samodejno najdene anomalije. */
export function InsightsPanel({
  data,
  loading,
  onSelectSpec,
  onFeature,
}: {
  data: InsightsData | null | undefined;
  loading: boolean;
  onSelectSpec: (id: string) => void;
  onFeature: (gameKey: string) => void;
}) {
  if (loading) return <div className="admin-card p-4 text-[12px]">Računam današnje podatke…</div>;
  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="admin-card p-4">
        <div className="admin-eyebrow mb-2">Priporočeno za social danes</div>
        {!data.worthPosting && (
          <div className="mb-3 flex items-start gap-2 rounded-lg border border-[color:var(--admin-line)] p-2.5 text-[12px]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Danes ni dovolj signala za podatkovno objavo. <strong>Brez priporočene objave</strong>{" "}
              — objavi raje napovednik ali misel dneva.
            </span>
          </div>
        )}
        <ul className="space-y-2">
          {data.recommendations.slice(0, 5).map((r, i) => {
            const A = ACTION[r.action]!;
            const name = GAME_LABEL[r.gameKey] ?? r.gameKey;
            return (
              <li
                key={`${r.action}-${r.gameKey}-${i}`}
                className="flex items-start gap-2 text-[12px]"
              >
                <span
                  className="mt-0.5 rounded-sm px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide text-white"
                  style={{
                    background:
                      r.action === "skip" ? "#8A8A8A" : (GAME_COLOR[r.gameKey] ?? "#141414"),
                  }}
                >
                  {A.label}
                </span>
                <span>
                  <strong>{name}</strong> — {r.reason}{" "}
                  {r.action !== "skip" && (
                    <button
                      className="bg-transparent font-semibold underline"
                      onClick={() => onFeature(r.gameKey)}
                    >
                      pripravi vizuale
                    </button>
                  )}
                </span>
              </li>
            );
          })}
          {data.recommendations.length === 0 && (
            <li className="text-[12px] text-[color:var(--admin-muted)]">
              Ni priporočil za ta dan.
            </li>
          )}
        </ul>
      </div>

      {data.slovenia.length > 0 && (
        <div className="admin-card p-4">
          <div className="admin-eyebrow mb-2">Kako je danes igrala Slovenija</div>
          <ul className="space-y-1 text-[13px]">
            {data.slovenia.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
          <button
            className="mt-3 flex items-center gap-1.5 border px-3 py-1.5 text-[12px] font-semibold"
            onClick={() => onSelectSpec("slovenia")}
          >
            <Sparkles className="h-3.5 w-3.5" /> Odpri vizual
          </button>
        </div>
      )}

      <div className="admin-card p-4">
        <div className="admin-eyebrow mb-2">Zanimive anomalije</div>
        {data.insights.length === 0 && (
          <div className="text-[12px] text-[color:var(--admin-muted)]">
            Danes ni izstopajočih odstopanj.
          </div>
        )}
        <ul className="space-y-2">
          {data.insights.map((i) => (
            <li key={i.id} className="rounded-lg border border-[color:var(--admin-line)] p-2.5">
              <div className="text-[12px] font-bold">{i.title}</div>
              <div className="text-[12px] text-[color:var(--admin-muted)]">{i.line}</div>
              <button
                className="mt-1.5 bg-transparent text-[11px] font-semibold underline"
                onClick={() => onSelectSpec(`insight-${i.id}`)}
              >
                Ustvari objavo →
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="admin-card p-4">
        <div className="admin-eyebrow mb-2">Danes v številkah</div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="text-[11px] text-[color:var(--admin-muted)]">
              <tr>
                <th className="text-left font-semibold">Igra</th>
                <th className="text-right font-semibold">Poskusi</th>
                <th className="text-right font-semibold">Rešeno</th>
                <th className="text-right font-semibold">vs 30 dni</th>
              </tr>
            </thead>
            <tbody>
              {data.perGame
                .filter((g) => g.attempts > 0)
                .map((g) => (
                  <tr key={g.game} className="border-t border-[color:var(--admin-line)]">
                    <td className="py-1 font-semibold">{GAME_LABEL[g.game] ?? g.game}</td>
                    <td className="py-1 text-right">{g.attempts}</td>
                    <td className="py-1 text-right">{g.enough ? pct(g.solveRate) : "—"}</td>
                    <td className="py-1 text-right">
                      {g.enough && g.deltaPp !== 0
                        ? `${g.deltaPp > 0 ? "+" : ""}${g.deltaPp} o. t.`
                        : "—"}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <div className="mt-2 text-[11px] text-[color:var(--admin-muted)]">
          Prikazani so le podatki z vsaj 25 poskusi. Danes: {data.players} igralcev ·{" "}
          {data.fiveOfFive}× 5/5.
        </div>
      </div>
    </div>
  );
}
