import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { createGroup, joinGroupByCode, listMyGroups } from "@/lib/druzbe.functions";

export const Route = createFileRoute("/_authenticated/druzbe/")({
  head: () => ({
    meta: [
      { title: "Moje družbe — Top5 ob 5" },
      { name: "description", content: "Zasebne družbe za tekmovanje s prijatelji in sodelavci." },
      { property: "og:title", content: "Moje družbe — Top5 ob 5" },
      { property: "og:description", content: "Zasebne družbe za tekmovanje s prijatelji in sodelavci." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DruzbePage,
});

function DruzbePage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const groups = useQuery({ queryKey: ["my-groups"], queryFn: () => listMyGroups() });

  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("👥");
  const [joinCode, setJoinCode] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () => createGroup({ data: { name, emoji } }),
    onSuccess: (row) => {
      qc.invalidateQueries({ queryKey: ["my-groups"] });
      navigate({ to: "/druzbe/$id", params: { id: (row as unknown as { id: string }).id } });
    },
    onError: (e: Error) => setErr(e.message),
  });
  const join = useMutation({
    mutationFn: () => joinGroupByCode({ data: { code: joinCode.trim() } }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["my-groups"] }); navigate({ to: "/druzbe/$id", params: { id: r.groupId } }); },
    onError: (e: Error) => setErr(e.message),
  });

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/", replace: true });
  }

  return (
    <main className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-md sm:max-w-xl px-5 sm:px-8 pt-6">
        <div className="flex items-center justify-between eyebrow text-muted-foreground">
          <Link to="/" className="hover:text-foreground">← Domov</Link>
          <button onClick={signOut} className="hover:text-foreground">Odjava</button>
        </div>

        <header className="mt-6 border-t border-b border-foreground py-5 text-center">
          <div className="eyebrow text-muted-foreground">Družbe</div>
          <h1 className="mt-1 font-serif text-4xl font-black tracking-tight leading-[0.95]">
            Tekmuj <span className="italic font-normal">s</span> svojimi
          </h1>
        </header>

        <section className="mt-6">
          <h2 className="eyebrow border-b border-foreground pb-2">Moje družbe</h2>
          <ul className="divide-y divide-border">
            {(groups.data ?? []).map((g) => (
              <li key={g.id}>
                <Link to="/druzbe/$id" params={{ id: g.id }} className="flex items-center gap-3 py-3 hover:bg-accent/50 -mx-2 px-2 rounded-lg">
                  <span className="text-2xl">{g.emoji ?? "👥"}</span>
                  <div className="flex-1">
                    <div className="font-bold">{g.name}</div>
                    <div className="eyebrow text-muted-foreground">Koda {g.invite_code} · {g.role === "owner" ? "Lastnik" : "Član"}</div>
                  </div>
                  <span className="text-muted-foreground">›</span>
                </Link>
              </li>
            ))}
            {groups.data && groups.data.length === 0 && (
              <li className="py-6 text-center text-sm text-muted-foreground">Še nisi v nobeni družbi.</li>
            )}
          </ul>
        </section>

        <section className="mt-8">
          <h2 className="eyebrow border-b border-foreground pb-2">Ustvari družbo</h2>
          <div className="mt-3 flex gap-2">
            <input value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={4}
              className="w-14 rounded-lg border border-border bg-background px-2 py-3 text-center text-xl" />
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="npr. Sobotna druščina"
              className="flex-1 rounded-lg border border-border bg-background px-3 py-3 text-sm" />
          </div>
          <button onClick={() => { setErr(null); create.mutate(); }} disabled={!name.trim() || create.isPending}
            className="mt-2 w-full rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground disabled:opacity-40">
            {create.isPending ? "Ustvarjam…" : "Ustvari"}
          </button>
        </section>

        <section className="mt-8">
          <h2 className="eyebrow border-b border-foreground pb-2">Pridruži se s kodo</h2>
          <div className="mt-3 flex gap-2">
            <input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="npr. 7K2M9X"
              className="flex-1 rounded-lg border border-border bg-background px-3 py-3 text-sm tabular tracking-widest text-center font-bold" />
            <button onClick={() => { setErr(null); join.mutate(); }} disabled={!joinCode.trim() || join.isPending}
              className="rounded-full bg-foreground text-background px-5 py-3 text-sm font-bold disabled:opacity-40">
              {join.isPending ? "…" : "Pridruži"}
            </button>
          </div>
        </section>

        {err && <div className="mt-4 text-center text-xs text-red-600">{err}</div>}
      </div>
    </main>
  );
}
