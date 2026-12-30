import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  getGroupDashboard,
  regenerateInviteCode,
  removeMember,
  leaveGroup,
  deleteGroup,
  syncTodayFromPlays,
} from "@/lib/druzbe.functions";
import { getPuzzleDate, formatDateGenitive, formatDuration } from "@/lib/time";
import { dailyGames } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";
import { PageHeader, PageNav, PageShell } from "@/components/layout/PageShell";
import { getOrCreatePlayer } from "@/lib/player";

export const Route = createFileRoute("/_authenticated/druzbe/$id")({
  head: () => ({
    meta: [
      { title: "Družba — Top5ob5" },
      { name: "description", content: "Rezultati vaše družbe pri dnevnih ugankah." },
      { property: "og:title", content: "Družba — Top5ob5" },
      { property: "og:description", content: "Rezultati vaše družbe pri dnevnih ugankah." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: GroupDashboard,
});

function GroupDashboard() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const date = getPuzzleDate();
  const [tab, setTab] = useState<"today" | "week">("today");

  const data = useQuery({
    queryKey: ["group-dash", id, date],
    queryFn: () => getGroupDashboard({ data: { groupId: id, date } }),
  });

  // Backfill today's group results from the anonymous plays table on mount.
  useEffect(() => {
    const rec = getOrCreatePlayer();
    syncTodayFromPlays({ data: { playerId: rec.id, date } })
      .then((res) => {
        if (res?.inserted) qc.invalidateQueries({ queryKey: ["group-dash", id, date] });
      })
      .catch(() => {});
  }, [id, date, qc]);

  const regen = useMutation({
    mutationFn: () => regenerateInviteCode({ data: { groupId: id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["group-dash", id] }),
  });
  const kick = useMutation({
    mutationFn: (userId: string) => removeMember({ data: { groupId: id, userId } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["group-dash", id] }),
  });
  const leave = useMutation({
    mutationFn: () => leaveGroup({ data: { groupId: id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-groups"] });
      navigate({ to: "/druzbe" });
    },
  });
  const del = useMutation({
    mutationFn: () => deleteGroup({ data: { groupId: id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-groups"] });
      navigate({ to: "/druzbe" });
    },
  });

  if (data.isLoading) return <div className="p-8 text-center text-muted-foreground">Nalagam…</div>;
  if (data.error || !data.data) return <div className="p-8 text-center">Ni dostopa.</div>;

  const g = data.data;
  const inviteUrl =
    typeof window !== "undefined" ? `${window.location.origin}/druzba/${g.group.invite_code}` : "";
  const games = dailyGames();
  const sortedToday = [...g.today].sort((a, b) => b.total - a.total);

  function share() {
    if (typeof navigator === "undefined") return;
    const nav = navigator as Navigator & {
      share?: (data: { title?: string; url?: string }) => Promise<void>;
    };
    if (typeof nav.share === "function") {
      nav.share({ title: `Pridruži se družbi ${g.group.name}`, url: inviteUrl }).catch(() => {});
    } else if (nav.clipboard) {
      nav.clipboard.writeText(inviteUrl).catch(() => {});
      alert("Povezava kopirana.");
    }
  }

  return (
    <PageShell width="wide">
      <PageNav to="/druzbe" label="← Moje družbe" right={<span>{formatDateGenitive(date)}</span>} />
      <PageHeader
        center
        title={g.group.name}
        subtitle={
          <span className="eyebrow">
            {g.totalMembers} {g.totalMembers === 1 ? "član" : "članov"} · {g.playedToday} danes
            igralo
          </span>
        }
      >
        <div className="text-4xl md:text-5xl">{g.group.emoji ?? "👥"}</div>
      </PageHeader>

      <section className="mt-5 rounded-[var(--r-card)] border border-border bg-card p-4 md:p-5">
        <div className="eyebrow text-muted-foreground">Koda za pridružitev</div>
        <div className="mt-1 flex items-center gap-3">
          <div className="tabular text-2xl md:text-3xl font-black tracking-widest">
            {g.group.invite_code}
          </div>
          <button
            onClick={share}
            className="ml-auto rounded-full bg-foreground text-background px-4 py-2 text-xs md:text-sm font-bold"
          >
            Deli
          </button>
          {g.isOwner && (
            <button
              onClick={() => regen.mutate()}
              disabled={regen.isPending}
              className="rounded-full border border-border px-4 py-2 text-xs md:text-sm font-bold disabled:opacity-40"
            >
              {regen.isPending ? "…" : "Nova koda"}
            </button>
          )}
        </div>
        {g.isOwner && (
          <button
            onClick={() => {
              if (confirm("Izbrišem družbo? Tega ni mogoče razveljaviti.")) del.mutate();
            }}
            disabled={del.isPending}
            className="mt-3 eyebrow text-red-600 hover:underline disabled:opacity-40"
          >
            {del.isPending ? "Brišem…" : "Izbriši družbo"}
          </button>
        )}
      </section>

      <div className="mt-5 flex gap-1 rounded-full bg-muted p-1 text-xs md:text-sm font-bold">
        <button
          onClick={() => setTab("today")}
          className={`flex-1 rounded-full px-3 py-2 md:py-2.5 ${tab === "today" ? "bg-card shadow" : "text-muted-foreground"}`}
        >
          Danes
        </button>
        <button
          onClick={() => setTab("week")}
          className={`flex-1 rounded-full px-3 py-2 md:py-2.5 ${tab === "week" ? "bg-card shadow" : "text-muted-foreground"}`}
        >
          Ta teden
        </button>
      </div>

      {tab === "today" ? (
        <>
          {/* Skupno danes */}
          <section className="mt-6">
            <h2 className="eyebrow border-b border-foreground pb-2 flex items-center justify-between">
              <span>Skupno danes</span>
              <span className="text-muted-foreground">točke · čas</span>
            </h2>
            <ul className="divide-y divide-border">
              {sortedToday.map((m, i) => (
                <li key={m.userId} className="flex items-center gap-3 py-3 md:py-4">
                  <span className="w-6 md:w-8 text-center font-serif text-lg md:text-xl font-bold">
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold truncate text-base md:text-lg">{m.displayName}</div>
                    <div className="eyebrow text-muted-foreground">{m.playedGames}/5 iger</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="tabular font-black text-lg md:text-xl">{m.total}</div>
                    <div className="tabular eyebrow text-muted-foreground">
                      {m.totalTimeMs > 0 ? formatDuration(m.totalTimeMs) : "—"}
                    </div>
                  </div>
                  {g.isOwner && m.role !== "owner" && (
                    <button
                      onClick={() => {
                        if (confirm(`Odstranim ${m.displayName}?`)) kick.mutate(m.userId);
                      }}
                      className="text-xs text-red-600 underline shrink-0"
                    >
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {/* Po igrah */}
          <section className="mt-8">
            <h2 className="eyebrow border-b border-foreground pb-2">Po igrah</h2>
            <div className="mt-3 space-y-5">
              {games.map((game) => {
                const rows = g.today
                  .map((m) => {
                    const e = (
                      m.games as Record<
                        string,
                        { score: number; timeMs: number; solved: boolean } | undefined
                      >
                    )[game.key];
                    return e
                      ? {
                          userId: m.userId,
                          displayName: m.displayName,
                          score: e.score,
                          timeMs: e.timeMs,
                          solved: e.solved,
                        }
                      : null;
                  })
                  .filter((v): v is NonNullable<typeof v> => !!v)
                  .sort((a, b) => b.score - a.score);
                return (
                  <div key={game.key}>
                    <div
                      className="flex items-center gap-2 pb-1.5 border-b border-border"
                      style={{ color: `var(--${game.color})` }}
                    >
                      <GameIcon game={game.key} size={20} className="text-foreground" />
                      <span className="eyebrow">{game.name}</span>
                    </div>
                    {rows.length === 0 ? (
                      <div className="py-2 text-sm md:text-base text-muted-foreground">
                        Nihče še ni odigral.
                      </div>
                    ) : (
                      <ul className="divide-y divide-border">
                        {rows.map((r, i) => (
                          <li key={r.userId} className="flex items-center gap-3 py-2 md:py-2.5">
                            <span className="w-5 md:w-6 text-center text-sm md:text-base font-serif font-bold">
                              {i + 1}
                            </span>
                            <span className="flex-1 min-w-0 truncate text-sm md:text-base">
                              {r.displayName}
                            </span>
                            <span className="tabular text-sm md:text-base text-muted-foreground shrink-0">
                              {formatDuration(r.timeMs)}
                            </span>
                            <span className="tabular font-bold text-base md:text-lg shrink-0 w-14 text-right">
                              {r.score}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      ) : (
        <>
          {/* Skupno ta teden */}
          <section className="mt-6">
            <h2 className="eyebrow border-b border-foreground pb-2 flex items-center justify-between">
              <span>Skupno ta teden</span>
              <span className="text-muted-foreground">najboljših 5 od 7 dni · čas</span>
            </h2>
            <ul className="divide-y divide-border">
              {g.weekly.map((m, i) => (
                <li key={m.userId} className="flex items-center gap-3 py-3 md:py-4">
                  <span className="w-6 md:w-8 text-center font-serif text-lg md:text-xl font-bold">
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold truncate text-base md:text-lg">{m.displayName}</div>
                    <div className="eyebrow text-muted-foreground">{m.playedGames}/6 iger</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="tabular font-black text-lg md:text-xl">{m.total}</div>
                    <div className="tabular eyebrow text-muted-foreground">
                      {m.totalTimeMs > 0 ? formatDuration(m.totalTimeMs) : "—"}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Po igrah — teden */}
          <section className="mt-8">
            <h2 className="eyebrow border-b border-foreground pb-2">Po igrah</h2>
            <div className="mt-3 space-y-5">
              {games.map((game) => {
                const rows = g.weekly
                  .map((m) => {
                    const e = (
                      m.games as Record<
                        string,
                        { score: number; timeMs: number; solved: boolean } | undefined
                      >
                    )[game.key];
                    return e && e.score > 0
                      ? {
                          userId: m.userId,
                          displayName: m.displayName,
                          score: e.score,
                          timeMs: e.timeMs,
                          solved: e.solved,
                        }
                      : null;
                  })
                  .filter((v): v is NonNullable<typeof v> => !!v)
                  .sort((a, b) => b.score - a.score);
                return (
                  <div key={game.key}>
                    <div
                      className="flex items-center gap-2 pb-1.5 border-b border-border"
                      style={{ color: `var(--${game.color})` }}
                    >
                      <GameIcon game={game.key} size={20} className="text-foreground" />
                      <span className="eyebrow">{game.name}</span>
                    </div>
                    {rows.length === 0 ? (
                      <div className="py-2 text-sm md:text-base text-muted-foreground">
                        Nihče še ni odigral.
                      </div>
                    ) : (
                      <ul className="divide-y divide-border">
                        {rows.map((r, i) => (
                          <li key={r.userId} className="flex items-center gap-3 py-2 md:py-2.5">
                            <span className="w-5 md:w-6 text-center text-sm md:text-base font-serif font-bold">
                              {i + 1}
                            </span>
                            <span className="flex-1 min-w-0 truncate text-sm md:text-base">
                              {r.displayName}
                            </span>
                            <span className="tabular text-sm md:text-base text-muted-foreground shrink-0">
                              {formatDuration(r.timeMs)}
                            </span>
                            <span className="tabular font-bold text-base md:text-lg shrink-0 w-14 text-right">
                              {r.score}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {!g.isOwner && (
        <div className="mt-8 text-center">
          <button
            onClick={() => {
              if (confirm("Zapustim družbo?")) leave.mutate();
            }}
            className="eyebrow text-red-600 hover:underline"
          >
            Zapusti družbo
          </button>
        </div>
      )}
    </PageShell>
  );
}
