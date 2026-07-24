import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { getGroupDashboard, regenerateInviteCode, removeMember, leaveGroup } from "@/lib/druzbe.functions";
import { getPuzzleDate, formatDateSlovenian } from "@/lib/time";
import { GAMES } from "@/lib/game-config";

export const Route = createFileRoute("/_authenticated/druzbe/$id")({
  head: () => ({
    meta: [
      { title: "Družba — Top5 ob 5" },
      { name: "description", content: "Rezultati vaše družbe pri dnevnih ugankah." },
      { property: "og:title", content: "Družba — Top5 ob 5" },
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
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["my-groups"] }); navigate({ to: "/druzbe" }); },
  });

  if (data.isLoading) return <div className="p-8 text-center text-muted-foreground">Nalagam…</div>;
  if (data.error || !data.data) return <div className="p-8 text-center">Ni dostopa.</div>;

  const g = data.data;
  const inviteUrl = typeof window !== "undefined" ? `${window.location.origin}/druzba/${g.group.invite_code}` : "";

  function share() {
    if (typeof navigator === "undefined") return;
    const nav = navigator as Navigator & { share?: (data: { title?: string; url?: string }) => Promise<void> };
    if (typeof nav.share === "function") {
      nav.share({ title: `Pridruži se družbi ${g.group.name}`, url: inviteUrl }).catch(() => {});
    } else if (nav.clipboard) {
      nav.clipboard.writeText(inviteUrl).catch(() => {});
      alert("Povezava kopirana.");
    }
  }

  return (
    <main className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-md px-5 pt-6">
        <div className="flex items-center justify-between eyebrow text-muted-foreground">
          <Link to="/druzbe" className="hover:text-foreground">← Moje družbe</Link>
          <span>{formatDateSlovenian(date)}</span>
        </div>

        <header className="mt-4 border-t border-b border-foreground py-5 text-center">
          <div className="text-4xl">{g.group.emoji ?? "👥"}</div>
          <h1 className="mt-1 font-serif text-3xl font-black tracking-tight leading-[0.95]">{g.group.name}</h1>
          <div className="mt-2 eyebrow text-muted-foreground">
            {g.totalMembers} {g.totalMembers === 1 ? "član" : "članov"} · {g.playedToday} danes igralo
          </div>
        </header>

        <section className="mt-5 rounded-2xl border border-border bg-card p-4">
          <div className="eyebrow text-muted-foreground">Koda za pridružitev</div>
          <div className="mt-1 flex items-center gap-3">
            <div className="tabular text-2xl font-black tracking-widest">{g.group.invite_code}</div>
            <button onClick={share} className="ml-auto rounded-full bg-foreground text-background px-3 py-1.5 text-xs font-bold">
              Deli
            </button>
            {g.isOwner && (
              <button onClick={() => regen.mutate()} disabled={regen.isPending}
                className="rounded-full border border-border px-3 py-1.5 text-xs font-bold disabled:opacity-40">
                {regen.isPending ? "…" : "Nova koda"}
              </button>
            )}
          </div>
        </section>

        <div className="mt-5 flex gap-1 rounded-full bg-muted p-1 text-xs font-bold">
          <button onClick={() => setTab("today")} className={`flex-1 rounded-full px-3 py-2 ${tab==="today" ? "bg-card shadow" : "text-muted-foreground"}`}>Danes</button>
          <button onClick={() => setTab("week")} className={`flex-1 rounded-full px-3 py-2 ${tab==="week" ? "bg-card shadow" : "text-muted-foreground"}`}>Ta teden</button>
        </div>

        {tab === "today" ? (
          <section className="mt-4">
            <h2 className="eyebrow border-b border-foreground pb-2 flex items-center justify-between">
              <span>Današnja lestvica</span>
              <span className="text-muted-foreground">točke</span>
            </h2>
            <ul className="divide-y divide-border">
              {[...g.today].sort((a, b) => b.total - a.total).map((m, i) => (
                <li key={m.userId} className="flex items-center gap-3 py-3">
                  <span className="w-6 text-center font-serif text-lg font-bold">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold truncate">{m.displayName}</div>
                    <div className="eyebrow text-muted-foreground">
                      {m.playedGames}/5 iger · {GAMES.map((game) => m.games[game.key] ? game.emoji : "·").join(" ")}
                    </div>
                  </div>
                  <div className="tabular font-black text-lg">{m.total}</div>
                  {g.isOwner && m.role !== "owner" && (
                    <button onClick={() => { if (confirm(`Odstranim ${m.displayName}?`)) kick.mutate(m.userId); }}
                      className="text-xs text-red-600 underline">×</button>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-3 eyebrow text-muted-foreground text-center">
              Rezultatov drugih ne vidiš, dokler danes ne odigraš vseh svojih ugank.
            </p>
          </section>
        ) : (
          <section className="mt-4">
            <h2 className="eyebrow border-b border-foreground pb-2 flex items-center justify-between">
              <span>Tedenska lestvica</span>
              <span className="text-muted-foreground">najboljših 5 od 7 dni</span>
            </h2>
            <ul className="divide-y divide-border">
              {g.weekly.map((m, i) => (
                <li key={m.userId} className="flex items-center gap-3 py-3">
                  <span className="w-6 text-center font-serif text-lg font-bold">{i + 1}</span>
                  <div className="flex-1 font-bold truncate">{m.displayName}</div>
                  <div className="tabular font-black text-lg">{m.total}</div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!g.isOwner && (
          <div className="mt-8 text-center">
            <button onClick={() => { if (confirm("Zapustim družbo?")) leave.mutate(); }}
              className="eyebrow text-red-600 hover:underline">Zapusti družbo</button>
          </div>
        )}
      </div>
    </main>
  );
}
