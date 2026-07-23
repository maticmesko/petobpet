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
    <main className="min-h-screen flex items-center justify-center bg-background p-6">
      <form onSubmit={(e) => { e.preventDefault(); setErr(null); login.mutate(pw); }}
        className="w-full max-w-sm rounded-2xl bg-card border border-border p-6">
        <h1 className="text-xl font-extrabold">Admin</h1>
        <p className="mt-1 text-xs text-muted-foreground">Vnesi geslo za dostop.</p>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)}
          className="mt-4 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          placeholder="Geslo" autoFocus />
        {err && <div className="mt-2 text-xs text-red-600">{err}</div>}
        <button type="submit" disabled={login.isPending}
          className="mt-3 w-full rounded-full bg-primary py-2.5 text-sm font-bold text-primary-foreground">
          {login.isPending ? "Prijava…" : "Prijava"}
        </button>
      </form>
    </main>
  );
}
