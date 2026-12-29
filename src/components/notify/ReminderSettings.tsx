/**
 * Nastavitve opomnikov za to napravo (potisna obvestila) + e-pošta za prijavljene.
 * Brez računa: naprava se predstavi s svojo naročnino.
 */
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Share, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getEmailPreferences, setEmailPreferences } from "@/lib/account-email.functions";
import { getPushSettings, sendTestPush } from "@/lib/notify/notify.functions";
import {
  currentSubscription,
  disablePush,
  enablePush,
  pushSupport,
  savePrefs,
  type PushSupport,
} from "@/lib/notify/push-client";
import { DEFAULT_PREFS, EARLIEST, LATEST, type NotifyPrefs } from "@/lib/notify/schedule";
import { track } from "@/lib/analytics/client";

export function formatMinute(m: number): string {
  const mm = ((m % 1440) + 1440) % 1440;
  return `${Math.floor(mm / 60)}.${String(mm % 60).padStart(2, "0")}`;
}

const TIME_OPTIONS: number[] = [];
for (let m = EARLIEST; m <= LATEST; m += 30) TIME_OPTIONS.push(m);

export function Toggle({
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
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      disabled={disabled}
      className="flex w-full items-start justify-between gap-4 rounded-[var(--r-card)] border border-border bg-card px-4 py-4 text-left disabled:opacity-50"
    >
      <span>
        <span className="block text-sm font-bold">{label}</span>
        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{hint}</span>
      </span>
      <span
        aria-hidden
        className={`mt-0.5 h-7 w-12 shrink-0 rounded-full border-[1.5px] border-foreground p-0.5 transition-colors ${checked ? "bg-foreground" : "bg-background"}`}
      >
        <span
          className={`block h-5 w-5 rounded-full transition-transform ${checked ? "translate-x-5 bg-background" : "bg-foreground"}`}
        />
      </span>
    </button>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="eyebrow border-b border-foreground pb-2.5 text-foreground">{children}</h2>;
}

export function ReminderSettings() {
  const qc = useQueryClient();
  const [support, setSupport] = useState<PushSupport>("unsupported");
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    setSupport(pushSupport());
    currentSubscription().then((s) => {
      setEndpoint(s?.endpoint ?? null);
      setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);

  const settings = useQuery({
    queryKey: ["push-settings", endpoint],
    queryFn: () => getPushSettings({ data: { endpoint: endpoint as string } }),
    enabled: !!endpoint,
  });
  const emailPrefs = useQuery({
    queryKey: ["email-prefs"],
    queryFn: () => getEmailPreferences(),
    enabled: signedIn,
  });
  const saveEmail = useMutation({
    mutationFn: (reminders: boolean) => setEmailPreferences({ data: { reminders } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["email-prefs"] }),
  });

  const prefs: NotifyPrefs = settings.data?.found ? settings.data.prefs : DEFAULT_PREFS;
  const [draft, setDraft] = useState<NotifyPrefs | null>(null);
  const current = draft ?? prefs;

  async function update(patch: Partial<NotifyPrefs>) {
    if (!endpoint) return;
    const next = { ...current, ...patch };
    setDraft(next);
    try {
      await savePrefs(endpoint, next);
      qc.invalidateQueries({ queryKey: ["push-settings", endpoint] });
    } catch {
      setNote("Nastavitev ni bilo mogoče shraniti. Poskusi znova.");
    }
  }

  async function turnOn() {
    setBusy(true);
    setNote(null);
    const res = await enablePush();
    setBusy(false);
    if (res.ok) {
      track("reminder_enabled", { channel: "push", source: "settings" });
      const s = await currentSubscription();
      setEndpoint(s?.endpoint ?? null);
      setNote("Vklopljeno. Prvi opomnik pride okoli ure, ko običajno igraš.");
    } else if (res.reason === "denied") {
      setSupport("denied");
    } else if (res.reason === "dismissed") {
      setNote("Brskalnik ni dobil odgovora. Lahko poskusiš znova.");
    } else {
      setNote("Obvestil ni bilo mogoče vklopiti. Poskusi znova čez trenutek.");
    }
  }

  async function turnOff() {
    setBusy(true);
    await disablePush();
    setBusy(false);
    setEndpoint(null);
    setDraft(null);
    track("reminder_disabled", { channel: "push" });
    setNote("Obvestila na tej napravi so izklopljena.");
  }

  const test = useMutation({
    mutationFn: () => sendTestPush({ data: { endpoint: endpoint as string } }),
    onSuccess: () => setNote("Poslano. Obvestilo bi se moralo prikazati v nekaj sekundah."),
    onError: (e) => setNote(e instanceof Error ? e.message : "Poskus ni uspel."),
  });

  const enabled = !!endpoint;
  const learned = settings.data?.found ? settings.data.learnedMinute : null;
  const learnedDays = settings.data?.found ? settings.data.learnedDays : 0;

  return (
    <div className="mt-6 flex flex-col gap-8">
      {note && (
        <div
          role="status"
          className="rounded-[var(--r-cell)] border border-foreground bg-muted px-4 py-3 text-sm font-bold"
        >
          {note}
        </div>
      )}

      <section className="flex flex-col gap-3">
        <SectionTitle>Obvestila na tej napravi</SectionTitle>
        {!ready ? (
          <div className="h-[76px] animate-pulse rounded-[var(--r-card)] bg-muted" />
        ) : support === "needs-install" ? (
          <div className="rounded-[var(--r-card)] border border-border bg-card p-4 text-sm">
            <p className="font-bold">Na iPhonu obvestila delujejo z začetnega zaslona.</p>
            <p className="mt-3 flex items-center gap-2">
              <Share className="h-4 w-4" aria-hidden /> 1. V Safariju tapni <strong>Deli</strong>
            </p>
            <p className="mt-1.5 flex items-center gap-2">
              <Plus className="h-4 w-4" aria-hidden /> 2. Izberi <strong>Na začetni zaslon</strong>
            </p>
            <p className="mt-1.5">3. Odpri Top5ob5 z ikone in se vrni sem.</p>
          </div>
        ) : support === "denied" ? (
          <div className="rounded-[var(--r-card)] border border-border bg-card p-4 text-sm">
            <p className="font-bold">Obvestila so v brskalniku blokirana.</p>
            <p className="mt-1 text-muted-foreground">
              Odblokiraš jih v nastavitvah strani (ikona ob naslovu 5ob5.si) ali v nastavitvah
              telefona. Potem se vrni sem.
            </p>
          </div>
        ) : support === "unsupported" ? (
          <div className="rounded-[var(--r-card)] border border-border bg-card p-4 text-sm text-muted-foreground">
            Ta brskalnik obvestil ne podpira.{" "}
            {signedIn
              ? "Opomnik ti lahko pošljemo po e-pošti (spodaj)."
              : "Prijavljeni igralci lahko opomnik dobijo po e-pošti."}
          </div>
        ) : enabled ? (
          <Toggle
            label="Obvestila so vklopljena"
            hint="Največ dvakrat na dan. Ko so današnje uganke rešene, molčimo."
            checked
            disabled={busy}
            onChange={() => void turnOff()}
          />
        ) : (
          <div className="rounded-[var(--r-card)] border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">
              Kratko obvestilo okoli ure, ko običajno igraš. Brez računa, brez e-pošte.
            </p>
            <button
              type="button"
              onClick={() => void turnOn()}
              disabled={busy}
              className="mt-4 h-12 w-full rounded-[10px] border-[1.5px] border-foreground bg-foreground text-sm font-bold text-background disabled:opacity-50"
            >
              {busy ? "Vklapljam…" : "Vklopi obvestila"}
            </button>
          </div>
        )}
      </section>

      {enabled && (
        <>
          <section className="flex flex-col gap-3">
            <SectionTitle>Kaj naj ti pošljemo</SectionTitle>
            <Toggle
              label="Dnevni opomnik"
              hint="Enkrat na dan, če te današnje uganke še čakajo."
              checked={current.daily}
              onChange={(v) => void update({ daily: v })}
            />
            <Toggle
              label="Večer za niz"
              hint="Ob 20.00, ko imaš niz vsaj 3 dni in te uganke še čakajo."
              checked={current.streak}
              onChange={(v) => void update({ streak: v })}
            />
            <Toggle
              label="Novosti"
              hint="Ko izide nova igra in ob sobotni vikend skandinavki."
              checked={current.news}
              onChange={(v) => void update({ news: v })}
            />
            <Toggle
              label="Po premoru"
              hint="Po 3, 7 in 21 dneh brez igre. Potem tišina."
              checked={current.winback}
              onChange={(v) => void update({ winback: v })}
            />
          </section>

          <section className="flex flex-col gap-3">
            <SectionTitle>Kdaj</SectionTitle>
            <div
              role="radiogroup"
              aria-label="Ura opomnika"
              className="overflow-hidden rounded-[var(--r-card)] border border-border bg-card"
            >
              <label className="flex cursor-pointer items-start gap-3 border-b border-border px-4 py-4">
                <input
                  type="radio"
                  name="cas"
                  className="mt-1 h-4 w-4 accent-[var(--foreground)]"
                  checked={current.time == null}
                  onChange={() => void update({ time: null })}
                />
                <span>
                  <span className="block text-sm font-bold">Samodejno</span>
                  <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                    {learned != null && learnedDays >= 3
                      ? `Okoli ${formatMinute(learned)}, ko običajno igraš. Vsak dan za nekaj minut drugače.`
                      : "Uro se naučimo iz tvojih iger. Do takrat okoli 8.00."}
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 px-4 py-4">
                <input
                  type="radio"
                  name="cas"
                  className="mt-1 h-4 w-4 accent-[var(--foreground)]"
                  checked={current.time != null}
                  onChange={() => void update({ time: current.time ?? learned ?? 480 })}
                />
                <span className="flex-1">
                  <span className="block text-sm font-bold">Ob uri, ki jo izberem</span>
                  <select
                    aria-label="Izbrana ura"
                    disabled={current.time == null}
                    value={current.time ?? ""}
                    onChange={(e) => void update({ time: Number(e.target.value) })}
                    className="mt-2 h-11 w-full rounded-[var(--r-cell)] border border-border bg-background px-3 text-sm font-bold tabular-nums disabled:opacity-40"
                  >
                    {current.time == null && <option value="">—</option>}
                    {TIME_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {formatMinute(m)}
                      </option>
                    ))}
                  </select>
                </span>
              </label>
            </div>
          </section>

          <button
            type="button"
            onClick={() => test.mutate()}
            disabled={test.isPending}
            className="h-12 w-full rounded-[10px] border-[1.5px] border-foreground bg-background text-sm font-bold disabled:opacity-50"
          >
            {test.isPending ? "Pošiljam…" : "Pošlji poskusno obvestilo"}
          </button>
        </>
      )}

      <section className="flex flex-col gap-3">
        <SectionTitle>E-pošta</SectionTitle>
        {signedIn ? (
          <Toggle
            label="Opomnik po e-pošti"
            hint={
              enabled
                ? "Ko so obvestila vklopljena, e-pošte ne pošiljamo. Največ eno sporočilo na dan."
                : "Ob tvoji običajni uri, največ eno sporočilo na dan."
            }
            checked={emailPrefs.data?.reminders ?? true}
            disabled={emailPrefs.isLoading || saveEmail.isPending}
            onChange={(v) => saveEmail.mutate(v)}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Opomnik lahko dobiš tudi po e-pošti, če se{" "}
            <Link
              to="/prijava"
              search={{ next: "/opomniki" }}
              className="font-bold text-foreground underline underline-offset-2"
            >
              prijaviš
            </Link>
            .
          </p>
        )}
      </section>
    </div>
  );
}
