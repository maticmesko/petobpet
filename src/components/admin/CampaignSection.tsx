/**
 * Admin: e-poštne kampanje — izbira seznama prejemnikov, predogled vsebine,
 * takojšnje pošiljanje ali načrtovanje na datum in uro.
 */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminCampaignOverview,
  adminPreviewCampaign,
  adminTestCampaign,
  adminSendCampaignNow,
  adminScheduleCampaign,
  adminCancelCampaign,
  adminDispatchCampaigns,
  adminCampaignCronUrl,
} from "@/lib/admin.functions";

type Audience = "marketing" | "opomniki" | "vsi";

const LISTS: { value: Audience; label: string; hint: string }[] = [
  {
    value: "marketing",
    label: "Obvestila (privolitev)",
    hint: "Igralci s privolitvijo za obvestila.",
  },
  {
    value: "opomniki",
    label: "Opomniki (privolitev)",
    hint: "Igralci s privolitvijo za dnevne opomnike.",
  },
  { value: "vsi", label: "Vsi kontakti", hint: "Vsi naslovi v bazi — uporabi previdno." },
];

const STATUS_LABEL: Record<string, string> = {
  nacrtovano: "Načrtovano",
  poslano: "Poslano",
  preklicano: "Preklicano",
  napaka: "Napaka",
};

function localInputToIso(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function fmt(ts: string | null): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("sl-SI", { timeZone: "Europe/Ljubljana" });
}

export default function CampaignSection({ onMessage }: { onMessage: (m: string) => void }) {
  const qc = useQueryClient();
  const overview = useQuery({
    queryKey: ["admin-campaigns"],
    queryFn: () => adminCampaignOverview(),
  });

  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<Audience>("marketing");
  const [testTo, setTestTo] = useState("");
  const [when, setWhen] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [cronUrl, setCronUrl] = useState<string | null>(null);

  const counts = overview.data?.counts;
  const recipients = counts ? counts[audience] : null;
  const ready = subject.trim().length >= 3 && body.trim().length >= 10;

  const campaigns = overview.data?.campaigns ?? [];
  const scheduled = useMemo(() => campaigns.filter((c) => c.status === "nacrtovano"), [campaigns]);
  const history = useMemo(() => campaigns.filter((c) => c.status !== "nacrtovano"), [campaigns]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin-campaigns"] });
  const fail = (e: unknown) => onMessage(e instanceof Error ? e.message : "Napaka.");

  const previewM = useMutation({
    mutationFn: () =>
      adminPreviewCampaign({ data: { subject: subject.trim(), body: body.trim() } }),
    onSuccess: (r) => setPreview(r.html),
    onError: fail,
  });

  const testM = useMutation({
    mutationFn: () =>
      adminTestCampaign({
        data: { subject: subject.trim(), body: body.trim(), to: testTo.trim() },
      }),
    onSuccess: (r) =>
      onMessage(r.sent ? "Testno sporočilo poslano." : `Test ni uspel: ${r.error ?? "napaka"}`),
    onError: fail,
  });

  const sendNow = useMutation({
    mutationFn: () =>
      adminSendCampaignNow({ data: { subject: subject.trim(), body: body.trim(), audience } }),
    onSuccess: (r) => {
      onMessage(`Poslano ${r.sent} prejemnikom${r.failed ? `, napak: ${r.failed}` : ""}.`);
      invalidate();
    },
    onError: fail,
  });

  const schedule = useMutation({
    mutationFn: () => {
      const iso = localInputToIso(when);
      if (!iso) throw new Error("Izberi veljaven datum in uro.");
      if (new Date(iso).getTime() < Date.now()) throw new Error("Izbrani čas je že mimo.");
      return adminScheduleCampaign({
        data: { subject: subject.trim(), body: body.trim(), audience, scheduledAt: iso },
      });
    },
    onSuccess: (r) => {
      onMessage(`Kampanja načrtovana za ${fmt(r.scheduledAt)}.`);
      setWhen("");
      invalidate();
    },
    onError: fail,
  });

  const cancel = useMutation({
    mutationFn: (id: string) => adminCancelCampaign({ data: { id } }),
    onSuccess: () => {
      onMessage("Kampanja preklicana.");
      invalidate();
    },
    onError: fail,
  });

  const dispatch = useMutation({
    mutationFn: () => adminDispatchCampaigns(),
    onSuccess: (r) => {
      onMessage(
        `Obdelano ${r.processed} kampanj, poslano ${r.sent}${r.failed ? `, napak ${r.failed}` : ""}.`,
      );
      invalidate();
    },
    onError: fail,
  });

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h3 className="text-sm font-extrabold uppercase tracking-widest">E-poštna kampanja</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Izberi seznam prejemnikov, preveri predogled in pošlji takoj ali načrtuj za izbran datum.
      </p>

      {/* Seznam prejemnikov */}
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {LISTS.map((l) => (
          <button
            key={l.value}
            onClick={() => setAudience(l.value)}
            className={`rounded-xl border p-3 text-left transition ${
              audience === l.value ? "border-foreground bg-muted" : "border-border bg-background"
            }`}
          >
            <div className="text-xs font-bold">{l.label}</div>
            <div className="mt-1 text-2xl font-extrabold">{counts ? counts[l.value] : "—"}</div>
            <div className="mt-1 text-[11px] leading-snug text-muted-foreground">{l.hint}</div>
          </button>
        ))}
      </div>

      {/* Vsebina */}
      <input
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        placeholder="Zadeva"
        className="mt-4 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Besedilo sporočila. Prazna vrstica pomeni nov odstavek."
        rows={8}
        className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          onClick={() => previewM.mutate()}
          disabled={!ready || previewM.isPending}
          className="rounded-full border border-foreground px-4 py-2 text-xs font-bold disabled:opacity-40"
        >
          {previewM.isPending ? "Pripravljam…" : "Predogled"}
        </button>
        <input
          value={testTo}
          onChange={(e) => setTestTo(e.target.value)}
          placeholder="test@primer.si"
          className="min-w-[180px] flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
        <button
          onClick={() => testM.mutate()}
          disabled={!ready || !testTo.trim() || testM.isPending}
          className="rounded-full border border-foreground px-4 py-2 text-xs font-bold disabled:opacity-40"
        >
          Pošlji test
        </button>
      </div>

      {preview && (
        <div className="mt-3 rounded-2xl border border-border bg-muted p-2">
          <div className="mb-2 flex items-center justify-between px-1">
            <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              Predogled sporočila
            </div>
            <button onClick={() => setPreview(null)} className="text-[11px] font-bold underline">
              Zapri
            </button>
          </div>
          <iframe
            title="Predogled e-pošte"
            srcDoc={preview}
            className="h-[420px] w-full rounded-xl border border-border bg-white"
          />
        </div>
      )}

      {/* Pošiljanje / načrtovanje */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border p-3">
          <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
            Pošlji takoj
          </div>
          <button
            onClick={() => {
              if (!window.confirm(`Poslati kampanjo zdaj (${recipients ?? 0} prejemnikov)?`))
                return;
              sendNow.mutate();
            }}
            disabled={!ready || sendNow.isPending}
            className="mt-2 w-full rounded-full bg-foreground px-4 py-2 text-xs font-bold text-background disabled:opacity-40"
          >
            {sendNow.isPending ? "Pošiljam…" : `Pošlji zdaj (${recipients ?? 0})`}
          </button>
        </div>
        <div className="rounded-xl border border-border p-3">
          <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
            Načrtuj pošiljanje
          </div>
          <input
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
          />
          <button
            onClick={() => schedule.mutate()}
            disabled={!ready || !when || schedule.isPending}
            className="mt-2 w-full rounded-full border border-foreground px-4 py-2 text-xs font-bold disabled:opacity-40"
          >
            {schedule.isPending ? "Shranjujem…" : "Načrtuj"}
          </button>
        </div>
      </div>

      {/* Načrtovane kampanje */}
      <div className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-extrabold uppercase tracking-widest">Načrtovane kampanje</h4>
          <div className="flex gap-2">
            <button
              onClick={async () => {
                try {
                  const r = await adminCampaignCronUrl();
                  setCronUrl(r.url);
                } catch (e) {
                  fail(e);
                }
              }}
              className="rounded-full border border-foreground px-3 py-1.5 text-[11px] font-bold"
            >
              URL za urnik
            </button>
            <button
              onClick={() => dispatch.mutate()}
              disabled={dispatch.isPending}
              className="rounded-full border border-foreground px-3 py-1.5 text-[11px] font-bold disabled:opacity-40"
            >
              {dispatch.isPending ? "Obdelujem…" : "Obdelaj zapadle"}
            </button>
          </div>
        </div>
        {cronUrl && (
          <div className="mt-2 break-all rounded-xl border border-border bg-muted p-3 font-mono text-[11px]">
            POST {cronUrl}
            <div className="mt-1 font-sans text-muted-foreground">
              Vpiši v zunanji urnik (npr. cron-job.org) — priporočeno vsakih 15 minut.
            </div>
          </div>
        )}
        <div className="mt-2 space-y-2">
          {scheduled.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">{c.subject}</div>
                <div className="text-[11px] text-muted-foreground">
                  {fmt(c.scheduled_at)} ·{" "}
                  {LISTS.find((l) => l.value === c.audience)?.label ?? c.audience}
                </div>
              </div>
              <button
                onClick={() => cancel.mutate(c.id)}
                className="rounded-full border border-destructive px-3 py-1.5 text-[11px] font-bold text-destructive"
              >
                Prekliči
              </button>
            </div>
          ))}
          {scheduled.length === 0 && (
            <div className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
              Ni načrtovanih kampanj.
            </div>
          )}
        </div>
      </div>

      {/* Zgodovina */}
      <div className="mt-5">
        <h4 className="text-xs font-extrabold uppercase tracking-widest">Zgodovina</h4>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 pr-3">Čas</th>
                <th className="py-1 pr-3">Zadeva</th>
                <th className="py-1 pr-3">Seznam</th>
                <th className="py-1 pr-3">Status</th>
                <th className="py-1">Poslano / napake</th>
              </tr>
            </thead>
            <tbody>
              {history.map((c) => (
                <tr key={c.id} className="border-t border-border">
                  <td className="py-1.5 pr-3 whitespace-nowrap">
                    {fmt(c.sent_at ?? c.created_at)}
                  </td>
                  <td className="max-w-[220px] truncate py-1.5 pr-3">{c.subject}</td>
                  <td className="py-1.5 pr-3">
                    {LISTS.find((l) => l.value === c.audience)?.label ?? c.audience}
                  </td>
                  <td className="py-1.5 pr-3 font-bold">{STATUS_LABEL[c.status] ?? c.status}</td>
                  <td className="py-1.5">
                    {c.recipients_count} / {c.failed_count}
                  </td>
                </tr>
              ))}
              {history.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-muted-foreground">
                    Ni poslanih kampanj.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
