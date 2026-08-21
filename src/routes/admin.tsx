import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { adminLogin, adminStatus } from "@/lib/admin.functions";
import { ADMIN_TOKEN_STORAGE_KEY } from "@/lib/admin-token-middleware";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — Top5 ob 5" },
      { name: "description", content: "Administracija dnevnih ugank." },
      { property: "og:title", content: "Admin — Top5 ob 5" },
      { property: "og:description", content: "Administracija dnevnih ugank." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const status = useQuery({ queryKey: ["admin-status"], queryFn: () => adminStatus() });
  if (status.isLoading) return <div className="p-6 text-sm text-muted-foreground">Preverjam…</div>;
  if (!status.data?.authed) return <LoginForm onLogin={() => status.refetch()} />;
  return <Outlet />;
}

function LoginForm({ onLogin }: { onLogin: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const login = useMutation({
    mutationFn: (password: string) => adminLogin({ data: { password } }),
    onSuccess: (res) => {
      if (res.ok) {
        window.localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, res.token);
        onLogin();
      } else {
        setErr("Napačno geslo.");
      }
    },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <main className="admin-ui min-h-screen flex items-center justify-center p-6">
      <form onSubmit={(e) => { e.preventDefault(); setErr(null); login.mutate(pw); }}
        className="admin-card w-full max-w-sm p-6">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-md bg-foreground font-serif text-base font-black text-background">5</div>
          <div>
            <h1 className="text-[15px] font-bold leading-tight">Top5 ob 5 · Admin</h1>
            <p className="text-[11px] uppercase tracking-widest text-[color:var(--admin-muted)]">Nadzorna plošča</p>
          </div>
        </div>
        <p className="mt-4 text-[13px] text-[color:var(--admin-muted)]">Vnesi geslo za dostop.</p>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)}
          className="mt-2 w-full" placeholder="Geslo" autoFocus />
        {err && <div className="mt-2 text-[12px] font-semibold text-red-600">{err}</div>}
        <button type="submit" disabled={login.isPending}
          className="mt-4 w-full bg-[color:var(--admin-accent)] py-2.5 text-[13px] text-white disabled:opacity-50">
          {login.isPending ? "Prijava…" : "Prijava"}
        </button>
      </form>
    </main>
  );

}
