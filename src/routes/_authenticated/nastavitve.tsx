/** Nastavitve e-pošte: privolitve za obvestila/opomnike in zamenjava e-naslova. */
import { createFileRoute, Link } from "@tanstack/react-router";
import { SubscriptionSettings } from "@/components/billing/SubscriptionSettings";
import { PageHeader, PageNav, PageShell } from "@/components/layout/PageShell";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  getEmailPreferences,
  requestEmailChange,
  setEmailPreferences,
} from "@/lib/account-email.functions";

export const Route = createFileRoute("/_authenticated/nastavitve")({
  head: () => ({
    meta: [
      { title: "Nastavitve e-pošte — Top5ob5" },
      {
        name: "description",
        content: "Uredi obvestila, dnevne opomnike in e-naslov svojega računa Top5ob5.",
      },
      { property: "og:title", content: "Nastavitve e-pošte — Top5ob5" },
      {
        property: "og:description",
        content: "Uredi obvestila, dnevne opomnike in e-naslov svojega računa Top5ob5.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://5ob5.si/nastavitve" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: NastavitvePage,
});

function Toggle({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={() => onChange(!checked)}
      disabled={disabled}
      className="flex w-full items-start justify-between gap-4 rounded-[var(--r-card)] border border-border bg-card px-4 py-4 text-left disabled:opacity-50"
    >
      <span>
        <span className="block text-sm font-bold">{label}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>
      </span>
      <span
        className={`mt-0.5 h-7 w-12 shrink-0 rounded-full border-[1.5px] border-foreground p-0.5 transition-colors ${checked ? "bg-foreground" : "bg-background"}`}
      >
        <span
          className={`block h-5 w-5 rounded-full transition-transform ${checked ? "translate-x-5 bg-background" : "bg-foreground"}`}
        />
      </span>
    </button>
  );
}

function NastavitvePage() {
  const qc = useQueryClient();
  const prefs = useQuery({ queryKey: ["email-prefs"], queryFn: () => getEmailPreferences() });
  const [newEmail, setNewEmail] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"idle" | "code">("idle");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (prefs.data?.email) setMsg(null);
  }, [prefs.data?.email]);

  const save = useMutation({
    mutationFn: (patch: { marketing?: boolean; reminders?: boolean }) =>
      setEmailPreferences({ data: patch }),
    onSuccess: (data) => {
      qc.setQueryData(["email-prefs"], data);
      setMsg("Shranjeno.");
    },
    onError: () => setErr("Nastavitev ni bilo mogoče shraniti."),
  });

  const change = useMutation({
    mutationFn: () => requestEmailChange({ data: { newEmail: newEmail.trim() } }),
    onSuccess: () => {
      setStage("code");
      setErr(null);
      setMsg("Kodo smo poslali na nov e-naslov.");
    },
    onError: (e: unknown) =>
      setErr(e instanceof Error ? e.message : "Zahteve ni bilo mogoče poslati."),
  });

  async function confirmChange() {
    setErr(null);
    const { error } = await supabase.auth.verifyOtp({
      email: newEmail.trim(),
      token: code.trim(),
      type: "email_change",
    });
    if (error) {
      setErr("Neveljavna ali potekla koda.");
      return;
    }
    setStage("idle");
    setCode("");
    setNewEmail("");
    setMsg("E-naslov je zamenjan.");
    qc.invalidateQueries({ queryKey: ["email-prefs"] });
  }

  return (
    <PageShell width="narrow">
      <PageNav />
      <PageHeader
        eyebrow="Račun"
        title="Nastavitve e-pošte"
        subtitle={
          <>
            Prijavljen kot <b className="text-foreground">{prefs.data?.email ?? "…"}</b>
          </>
        }
      />

      {msg && (
        <div className="mt-4 rounded-[var(--r-cell)] border border-foreground bg-muted px-4 py-3 text-sm font-bold">
          {msg}
        </div>
      )}
      {err && (
        <div className="mt-4 rounded-[var(--r-cell)] border border-destructive px-4 py-3 text-sm font-bold text-destructive">
          {err}
        </div>
      )}

      <div className="mt-5 space-y-3">
        <Toggle
          label="Opomnik po e-pošti"
          hint="Ob tvoji običajni uri, največ enkrat na dan, in samo če uganke še čakajo."
          checked={prefs.data?.reminders ?? true}
          disabled={prefs.isLoading || save.isPending}
          onChange={(v) => save.mutate({ reminders: v })}
        />
        <Toggle
          label="Obvestila in novosti"
          hint="Občasna obvestila o novih igrah in posebnih izdajah."
          checked={prefs.data?.marketing ?? true}
          disabled={prefs.isLoading || save.isPending}
          onChange={(v) => save.mutate({ marketing: v })}
        />
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Obvestila na telefonu ali računalniku (brez e-pošte) urediš na strani{" "}
        <Link to="/opomniki" className="font-bold text-foreground underline underline-offset-2">
          Opomniki
        </Link>
        .
      </p>

      <SubscriptionSettings heading />

      <section className="mt-8 rounded-[var(--r-card)] border border-border bg-card p-4">
        <h2 className="text-sm font-extrabold uppercase tracking-widest">Zamenjaj e-naslov</h2>
        {stage === "idle" ? (
          <>
            <input
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              inputMode="email"
              autoComplete="email"
              placeholder="nov@email.si"
              className="mt-3 w-full rounded-[var(--r-cell)] border border-border bg-background px-3 py-3 text-base"
            />
            <button
              onClick={() => {
                setErr(null);
                setMsg(null);
                change.mutate();
              }}
              disabled={change.isPending || !newEmail.trim()}
              className="mt-3 w-full rounded-full bg-foreground py-3 text-sm font-bold text-background disabled:opacity-40"
            >
              {change.isPending ? "Pošiljam…" : "Pošlji potrditveno kodo"}
            </button>
            <p className="mt-2 text-xs text-muted-foreground">
              Kodo pošljemo na nov naslov, na stari pa varnostno opozorilo.
            </p>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm">Vpiši kodo, ki smo jo poslali na {newEmail}.</p>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
              inputMode="numeric"
              maxLength={8}
              placeholder="12345678"
              className="mt-3 w-full rounded-[var(--r-cell)] border border-border bg-background px-3 py-3 text-center text-xl font-bold tracking-[0.25em]"
            />
            <button
              onClick={confirmChange}
              disabled={code.trim().length < 4}
              className="mt-3 w-full rounded-full bg-foreground py-3 text-sm font-bold text-background disabled:opacity-40"
            >
              Potrdi nov e-naslov
            </button>
            <button
              onClick={() => {
                setStage("idle");
                setCode("");
              }}
              className="mt-2 w-full py-2 text-xs font-bold text-muted-foreground underline"
            >
              Prekliči
            </button>
          </>
        )}
      </section>
    </PageShell>
  );
}
