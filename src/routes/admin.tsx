import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { adminLogin, adminLogout, adminStatus, adminOverview, adminListCalendar } from "@/lib/admin.functions";
import { getPuzzleDate, formatDuration, formatDateSlovenian } from "@/lib/time";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — Top5 ob 5" },
      { name: "description", content: "Administracija dnevnih ugank." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const status = useQuery({ queryKey: ["admin-status"], queryFn: () => adminStatus() });
  if (status.isLoading) return <div className="p-6 text-sm text-muted-foreground">Preverjam…</div>;
  if (!status.data?.authed) return <LoginForm onLogin={() => status.refetch()} />;
  return <Dashboard onLogout={() => adminLogout().then(() => status.refetch())} />;
}

function LoginForm({ onLogin }: { onLogin: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const login = useMutation({
    mutationFn: (password: string) => adminLogin({ data: { password } }),
    onSuccess: (res) => {
      if (res.ok) onLogin();
      else setErr("Napačno geslo.");
    },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <main className="min-h-screen flex items-center justify-center bg-background p-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setErr(null);
          login.mutate(pw);
        }}
        className="w-full max-w-sm rounded-2xl bg-card border border-border p-6"
      >
        <h1 className="text-xl font-extrabold">Admin</h1>
        <p className="mt-1 text-xs text-muted-foreground">Vnesi geslo za dostop.</p>
        <input
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          className="mt-4 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          placeholder="Geslo"
          autoFocus
        />
        {err && <div className="mt-2 text-xs text-red-600">{err}</div>}
        <button
          type="submit"
          disabled={login.isPending}
          className="mt-3 w-full rounded-full bg-primary py-2.5 text-sm font-bold text-primary-foreground"
        >
          {login.isPending ? "Prijava…" : "Prijava"}
        </button>
      </form>
    </main>
  );
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const today = getPuzzleDate();
  const [date, setDate] = useState(today);
  const overview = useQuery({
    queryKey: ["admin-overview", date],
    queryFn: () => adminOverview({ data: { date } }),
  });
  const calendar = useQuery({
    queryKey: ["admin-calendar", today],
    queryFn: () => adminListCalendar({ data: { from: today, days: 14 } }),
  });

  return (
    <main className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-3xl px-4 pt-6">
        <div className="flex items-center justify-between">
          <div>
            <Link to="/" className="text-xs text-muted-foreground">← Nazaj v aplikacijo</Link>
            <h1 className="mt-1 text-2xl font-extrabold">Top5 ob 5 · Admin</h1>
          </div>
          <button onClick={onLogout} className="text-xs font-bold text-muted-foreground underline">
            Odjava
          </button>
        </div>

        <section className="mt-6 rounded-2xl bg-card border border-border p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Dnevna statistika</h2>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded border border-border bg-background px-2 py-1 text-xs"
            />
          </div>
          {overview.data && (
            <>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-muted p-3">
                  <div className="text-2xl font-extrabold">{overview.data.dailyPlayers}</div>
                  <div className="text-xs text-muted-foreground">Igralcev danes</div>
                </div>
                <div className="rounded-lg bg-muted p-3">
                  <div className="text-2xl font-extrabold">{overview.data.totalPlayers}</div>
                  <div className="text-xs text-muted-foreground">Vseh igralcev</div>
                </div>
              </div>
              <table className="mt-4 w-full text-sm">
                <thead className="text-xs text-muted-foreground text-left">
                  <tr>
                    <th className="py-2">Igra</th>
                    <th>Poskusi</th>
                    <th>Rešeno</th>
                    <th>Odnehalo</th>
                    <th>Median</th>
                    <th>~namigi</th>
                    <th>~napake</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(overview.data.perGame).map(([g, s]) => (
                    <tr key={g} className="border-t border-border">
                      <td className="py-2 font-bold capitalize">{g}</td>
                      <td>{s.total}</td>
                      <td className="text-emerald-600 font-bold">{s.solved}</td>
                      <td className="text-red-600">{s.gaveUp}</td>
                      <td className="tabular">{formatDuration(s.medianMs)}</td>
                      <td className="tabular">{s.avgHints.toFixed(2)}</td>
                      <td className="tabular">{s.avgMistakes.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>

        <section className="mt-6 rounded-2xl bg-card border border-border p-4">
          <h2 className="font-bold">Koledar prihajajočih ugank</h2>
          <div className="mt-3 space-y-1 text-sm">
            {(calendar.data ?? []).map((d) => (
              <div key={d.puzzle_date} className="flex items-center justify-between border-b border-border py-2">
                <div>
                  <div className="font-bold">{formatDateSlovenian(d.puzzle_date)}</div>
                  <div className="text-xs text-muted-foreground">{d.puzzle_date}</div>
                </div>
                <div className="text-xs text-muted-foreground">
                  {d.povezave_group_ids?.length ?? 0}× povezave · {d.timeline_item_ids?.length ?? 0}× časovnica ·
                  Vijuga {d.wend_puzzle_id ? "✓" : "×"} · FLUX {d.flux_board_id ? "✓" : "×"} · Planinka {d.zip_puzzle_id ? "✓" : "×"}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Za dodajanje ali urejanje uporabi migracijo baze; UI za polno urejanje sledi.
          </p>
        </section>
      </div>
    </main>
  );
}
