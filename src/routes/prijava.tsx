import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { registerSignIn, requestAuthCode } from "@/lib/account-email.functions";

export const Route = createFileRoute("/prijava")({
  head: () => ({
    meta: [
      { title: "Prijava — Top5 ob 5" },
      { name: "description", content: "Prijava za igranje v družbi s prijatelji ali sodelavci." },
      { property: "og:title", content: "Prijava — Top5 ob 5" },
      { property: "og:description", content: "Prijava za igranje v družbi s prijatelji ali sodelavci." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://petobpet.lovable.app/prijava" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => ({ next: typeof s.next === "string" ? s.next : undefined }),
  component: PrijavaPage,
});

function safeNext(v: string | undefined): string {
  if (!v || !v.startsWith("/")) return "/";
  if (v.startsWith("//")) return "/";
  return v;
}

function PrijavaPage() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [method, setMethod] = useState<"google" | "email">("google");
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const cdTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (!cancelled && data.session) navigate({ to: safeNext(next), replace: true });
    });
    const sub = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if (event === "SIGNED_IN" && session) {
        // Zabeleži napravo; ob neznani napravi pošlje varnostno opozorilo (Resend).
        void registerSignIn().catch(() => {});
        navigate({ to: safeNext(next), replace: true });
      }
    });
    return () => { cancelled = true; sub.data.subscription.unsubscribe(); };
  }, [navigate, next]);

  function startCooldown(seconds: number) {
    setCooldown(seconds);
    if (cdTimer.current) clearInterval(cdTimer.current);
    cdTimer.current = setInterval(() => {
      setCooldown((v) => {
        if (v <= 1) { if (cdTimer.current) clearInterval(cdTimer.current); return 0; }
        return v - 1;
      });
    }, 1000);
  }

  useEffect(() => () => { if (cdTimer.current) clearInterval(cdTimer.current); }, []);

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
      if (result.redirected) return;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Napaka pri prijavi.");
      setBusy(false);
    }
  }

  async function sendCode() {
    if (!email.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      // Kodo pošljemo sami prek Resenda (branded potrditev registracije / prijava).
      await requestAuthCode({ data: { email: email.trim() } });
      setStep("code");
      startCooldown(60);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Ne morem poslati kode.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode() {
    if (!code.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: "email",
      });
      if (error) throw error;
      // onAuthStateChange handles navigation
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Neveljavna koda.");
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-md sm:max-w-xl md:max-w-xl lg:max-w-2xl px-5 md:px-8 pt-8">
        <Link to="/" className="eyebrow text-muted-foreground hover:text-foreground">← Domov</Link>
        <header className="mt-6 border-t border-b border-foreground py-6 text-center">
          <div className="eyebrow text-muted-foreground">Prijava</div>
          <h1 className="mt-1 font-serif text-4xl md:text-5xl lg:text-6xl font-black tracking-tight leading-[0.95]">
            Tekmuj s svojimi
          </h1>
          <p className="mt-3 text-sm md:text-base text-muted-foreground">
            Prijava odklene <b>Družbe</b> — zasebno tekmovanje s prijatelji, družino ali sodelavci.
          </p>
        </header>

        {/* Method switch */}
        <div className="mt-6 flex gap-1 rounded-full bg-muted p-1 text-xs md:text-sm font-bold">
          <button onClick={() => { setMethod("google"); setErr(null); }}
            className={`flex-1 rounded-full px-3 py-2 md:py-2.5 ${method === "google" ? "bg-card shadow" : "text-muted-foreground"}`}>
            Google
          </button>
          <button onClick={() => { setMethod("email"); setErr(null); }}
            className={`flex-1 rounded-full px-3 py-2 md:py-2.5 ${method === "email" ? "bg-card shadow" : "text-muted-foreground"}`}>
            E-pošta
          </button>
        </div>

        {method === "google" ? (
          <div className="mt-6 space-y-3">
            <button
              onClick={signInGoogle}
              disabled={busy}
              className="w-full h-14 md:h-16 rounded-2xl border-[1.5px] border-foreground bg-card text-base md:text-lg font-bold active:bg-muted transition-colors disabled:opacity-50 flex items-center justify-center gap-3"
            >
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
              </svg>
              {busy ? "Prijavljam…" : "Nadaljuj z Googlom"}
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {step === "email" ? (
              <>
                <label className="block">
                  <span className="eyebrow text-muted-foreground">E-poštni naslov</span>
                  <input
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ime@primer.si"
                    className="mt-1 w-full rounded-xl border border-border bg-background px-4 py-4 md:py-5 text-base md:text-lg"
                  />
                </label>
                <button
                  onClick={sendCode}
                  disabled={busy || !email.trim()}
                  className="w-full h-14 md:h-16 rounded-2xl bg-foreground text-background text-base md:text-lg font-bold disabled:opacity-50 disabled:bg-muted disabled:text-foreground/60"
                >
                  {busy ? "Pošiljam…" : "Pošlji enkratno kodo"}
                </button>
                <p className="text-center text-xs md:text-sm text-muted-foreground">
                  Poslali ti bomo enkratno kodo. Brez gesla.
                </p>
              </>
            ) : (
              <>
                <div className="text-sm md:text-base text-center text-muted-foreground">
                  Koda je poslana na <b className="text-foreground">{email}</b>.
                </div>
                <label className="block">
                  <span className="eyebrow text-muted-foreground">Enkratna koda</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                    placeholder="12345678"
                    maxLength={8}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-4 py-4 md:py-5 text-center tabular tracking-[0.35em] text-2xl md:text-3xl font-bold"
                  />
                </label>
                <button
                  onClick={verifyCode}
                  disabled={busy || code.length < 6}
                  className="w-full h-14 md:h-16 rounded-2xl bg-foreground text-background text-base md:text-lg font-bold disabled:opacity-50 disabled:bg-muted disabled:text-foreground/60"
                >
                  {busy ? "Preverjam…" : "Potrdi kodo"}
                </button>
                <div className="flex items-center justify-between text-xs md:text-sm">
                  <button
                    onClick={() => { setStep("email"); setCode(""); setErr(null); }}
                    className="eyebrow text-muted-foreground hover:text-foreground"
                  >
                    ← Drug e-mail
                  </button>
                  <button
                    onClick={sendCode}
                    disabled={busy || cooldown > 0}
                    className="eyebrow text-muted-foreground hover:text-foreground disabled:opacity-40"
                  >
                    {cooldown > 0 ? `Pošlji znova (${cooldown}s)` : "Pošlji znova"}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {err && <div className="mt-4 text-center text-xs md:text-sm text-red-600">{err}</div>}

        <p className="mt-10 text-center eyebrow text-muted-foreground">
          Solo igranje ostane brez prijave.
        </p>
      </div>
    </main>
  );
}
