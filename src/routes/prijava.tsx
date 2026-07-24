import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/prijava")({
  head: () => ({
    meta: [
      { title: "Prijava — Top5 ob 5" },
      { name: "description", content: "Prijava za igranje v družbi s prijatelji ali sodelavci." },
      { property: "og:title", content: "Prijava — Top5 ob 5" },
      { property: "og:description", content: "Prijava za igranje v družbi s prijatelji ali sodelavci." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => ({ next: typeof s.next === "string" ? s.next : undefined }),
  component: PrijavaPage,
});

function safeNext(v: string | undefined): string {
  if (!v || !v.startsWith("/")) return "/";
  // reject open-redirects
  if (v.startsWith("//")) return "/";
  return v;
}

function PrijavaPage() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (!cancelled && data.session) navigate({ to: safeNext(next), replace: true });
    });
    const sub = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if (event === "SIGNED_IN" && session) navigate({ to: safeNext(next), replace: true });
    });
    return () => { cancelled = true; sub.data.subscription.unsubscribe(); };
  }, [navigate, next]);

  async function signInGoogle() {
    setBusy(true);
    setErr(null);
    try {
      const returnPath = safeNext(next);
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/prijava?next=${encodeURIComponent(returnPath)}`,
      });
      if (result.error) {
        setErr("Prijava ni uspela. Poskusi znova.");
        setBusy(false);
        return;
      }
      if (result.redirected) return; // full-page redirect flow
      // Popup flow: session set; the auth listener above will navigate.
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Napaka pri prijavi.");
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-md px-5 pt-8">
        <Link to="/" className="eyebrow text-muted-foreground hover:text-foreground">← Domov</Link>
        <header className="mt-6 border-t border-b border-foreground py-6 text-center">
          <div className="eyebrow text-muted-foreground">Prijava</div>
          <h1 className="mt-1 font-serif text-4xl font-black tracking-tight leading-[0.95]">
            Tekmuj s svojimi
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Prijava odklene <b>Družbe</b> — zasebno tekmovanje s prijatelji, družino ali sodelavci.
          </p>
        </header>

        <div className="mt-8 space-y-3">
          <button
            onClick={signInGoogle}
            disabled={busy}
            className="w-full rounded-full border border-foreground bg-card px-5 py-3.5 text-sm font-bold hover:bg-accent transition-colors disabled:opacity-50 flex items-center justify-center gap-3"
          >
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            </svg>
            {busy ? "Prijavljam…" : "Nadaljuj z Googlom"}
          </button>
          {err && <div className="text-center text-xs text-red-600">{err}</div>}
        </div>

        <p className="mt-10 text-center eyebrow text-muted-foreground">
          Solo igranje ostane brez prijave.
        </p>
      </div>
    </main>
  );
}
