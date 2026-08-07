/** Admin zavihek: marketinška obvestila, dnevni opomniki in dnevnik e-pošte. */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminEmailOverview,
  adminSendCampaign,
  adminSendReminders,
  adminSendTestEmail,
  adminReminderCronUrl,
  adminListContacts,
  adminAddContact,
  adminUpdateContact,
  adminDeleteContact,
} from "@/lib/admin.functions";


function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="text-[11px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-extrabold">{value}</div>
    </div>
  );
}

export default function EmailTab() {
  const qc = useQueryClient();
  const overview = useQuery({ queryKey: ["admin-email-overview"], queryFn: () => adminEmailOverview() });

  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [testTo, setTestTo] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("vse");
  const [cronUrl, setCronUrl] = useState<string | null>(null);

  const campaign = useMutation({
    mutationFn: (vars: { testTo: string | null }) =>
      adminSendCampaign({ data: { subject, body, testTo: vars.testTo } }),
    onSuccess: (r) => {
      setMsg(
        r.test
          ? `Testno sporočilo: ${r.sent ? "poslano" : "napaka"}.`
          : `Poslano ${r.sent} prejemnikom${r.failed ? `, napak: ${r.failed}` : ""}.`,
      );
      qc.invalidateQueries({ queryKey: ["admin-email-overview"] });
    },
    onError: (e: unknown) => setMsg(e instanceof Error ? e.message : "Napaka pri pošiljanju."),
  });

  const reminders = useMutation({
    mutationFn: () => adminSendReminders(),
    onSuccess: (r) => {
      setMsg(`Opomniki: poslano ${r.sent}, preskočeno ${r.skipped}, napak ${r.failed}.`);
      qc.invalidateQueries({ queryKey: ["admin-email-overview"] });
    },
    onError: (e: unknown) => setMsg(e instanceof Error ? e.message : "Napaka pri opomnikih."),
  });

  const test = useMutation({
    mutationFn: (to: string) => adminSendTestEmail({ data: { to } }),
    onSuccess: () => setMsg("Testno sporočilo »Resend deluje« poslano."),
    onError: (e: unknown) => setMsg(e instanceof Error ? e.message : "Napaka."),
  });

  const log = overview.data?.log ?? [];
  const kinds = useMemo(() => Array.from(new Set(log.map((l) => l.kind))).sort(), [log]);
  const shown = filter === "vse" ? log : log.filter((l) => l.kind === filter);

  function exportCsv() {
    const rows = [
      ["cas", "vrsta", "prejemnik", "zadeva", "status", "napaka"],
      ...shown.map((l) => [l.created_at, l.kind, l.to_email, l.subject ?? "", l.status, l.error ?? ""]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `email-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Kontakti" value={overview.data?.audience.total ?? "—"} />
        <Stat label="Obvestila (privolitev)" value={overview.data?.audience.marketing ?? "—"} />
        <Stat label="Opomniki (privolitev)" value={overview.data?.audience.reminders ?? "—"} />
      </div>

      {msg && (
        <div className="rounded-xl border border-foreground bg-muted px-4 py-3 text-sm font-semibold">{msg}</div>
      )}

      <ContactsSection onMessage={setMsg} />


      {/* Marketinška obvestila */}
      <section className="rounded-2xl border border-border bg-card p-4">
        <h3 className="text-sm font-extrabold uppercase tracking-widest">Marketinško obvestilo</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Pošlje se samo igralcem s privolitvijo. Vsako sporočilo vsebuje povezavo za odjavo.
        </p>
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Zadeva"
          className="mt-3 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Besedilo sporočila. Prazna vrstica pomeni nov odstavek."
          rows={8}
          className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            value={testTo}
            onChange={(e) => setTestTo(e.target.value)}
            placeholder="test@primer.si"
            className="min-w-[200px] flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm"
          />
          <button
            onClick={() => { setMsg(null); campaign.mutate({ testTo: testTo.trim() || null }); }}
            disabled={campaign.isPending || !subject.trim() || !body.trim() || !testTo.trim()}
            className="rounded-full border border-foreground px-4 py-2 text-xs font-bold disabled:opacity-40"
          >
            Pošlji test
          </button>
          <button
            onClick={() => {
              if (!window.confirm(`Poslati obvestilo vsem (${overview.data?.audience.marketing ?? 0} prejemnikov)?`)) return;
              setMsg(null);
              campaign.mutate({ testTo: null });
            }}
            disabled={campaign.isPending || !subject.trim() || !body.trim()}
            className="rounded-full bg-foreground px-4 py-2 text-xs font-bold text-background disabled:opacity-40"
          >
            {campaign.isPending ? "Pošiljam…" : "Pošlji vsem"}
          </button>
        </div>
      </section>

      {/* Opomniki */}
      <section className="rounded-2xl border border-border bg-card p-4">
        <h3 className="text-sm font-extrabold uppercase tracking-widest">Dnevni opomniki</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Prejmejo jih igralci s privolitvijo, ki danes še niso rešili vseh petih ugank. Vsak igralec največ enkrat na dan.
        </p>
        <button
          onClick={async () => {
            try {
              const r = await adminReminderCronUrl();
              setCronUrl(r.url);
            } catch (e) {
              setMsg(e instanceof Error ? e.message : "Napaka.");
            }
          }}
          className="mt-3 mr-2 rounded-full border border-foreground px-4 py-2 text-xs font-bold"
        >
          Pokaži URL za urnik
        </button>
        {cronUrl && (
          <div className="mt-3 break-all rounded-xl border border-border bg-muted p-3 text-[11px] font-mono">
            POST {cronUrl}
            <div className="mt-1 font-sans text-muted-foreground">
              Vpiši v zunanji urnik (npr. cron-job.org) za samodejno pošiljanje vsak dan.
            </div>
          </div>
        )}
        <button
          onClick={() => { setMsg(null); reminders.mutate(); }}
          disabled={reminders.isPending}
          className="mt-3 rounded-full bg-foreground px-4 py-2 text-xs font-bold text-background disabled:opacity-40"
        >
          {reminders.isPending ? "Pošiljam…" : "Pošlji opomnike zdaj"}
        </button>
      </section>

      {/* Test Resend */}
      <section className="rounded-2xl border border-border bg-card p-4">
        <h3 className="text-sm font-extrabold uppercase tracking-widest">Test Resend</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            value={testTo}
            onChange={(e) => setTestTo(e.target.value)}
            placeholder="tvoj@email.si"
            className="min-w-[200px] flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm"
          />
          <button
            onClick={() => { setMsg(null); test.mutate(testTo.trim()); }}
            disabled={test.isPending || !testTo.trim()}
            className="rounded-full border border-foreground px-4 py-2 text-xs font-bold disabled:opacity-40"
          >
            Pošlji »Resend deluje«
          </button>
        </div>
      </section>

      {/* Dnevnik */}
      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold uppercase tracking-widest">Dnevnik pošiljanja</h3>
          <div className="flex items-center gap-2">
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-xl border border-border bg-background px-2 py-1.5 text-xs"
            >
              <option value="vse">vse vrste</option>
              {kinds.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
            <button onClick={exportCsv} className="rounded-full border border-foreground px-3 py-1.5 text-xs font-bold">
              CSV
            </button>
          </div>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 pr-3">Čas</th>
                <th className="py-1 pr-3">Vrsta</th>
                <th className="py-1 pr-3">Prejemnik</th>
                <th className="py-1 pr-3">Status</th>
                <th className="py-1">Napaka</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => (
                <tr key={l.id} className="border-t border-border">
                  <td className="py-1.5 pr-3 whitespace-nowrap">
                    {new Date(l.created_at).toLocaleString("sl-SI", { timeZone: "Europe/Ljubljana" })}
                  </td>
                  <td className="py-1.5 pr-3">{l.kind}</td>
                  <td className="py-1.5 pr-3">{l.to_email}</td>
                  <td className={`py-1.5 pr-3 font-bold ${l.status === "poslano" ? "text-foreground" : "text-destructive"}`}>
                    {l.status}
                  </td>
                  <td className="py-1.5 max-w-[280px] truncate text-muted-foreground">{l.error ?? ""}</td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-muted-foreground">Ni zapisov.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/** Pregled, dodajanje in urejanje kontaktov na mailing listi. */
function ContactsSection({ onMessage }: { onMessage: (m: string) => void }) {
  const qc = useQueryClient();
  const contacts = useQuery({ queryKey: ["admin-contacts"], queryFn: () => adminListContacts() });
  const [open, setOpen] = useState(true);
  const [q, setQ] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newMarketing, setNewMarketing] = useState(true);
  const [newReminders, setNewReminders] = useState(true);

  function refresh() {
    qc.invalidateQueries({ queryKey: ["admin-contacts"] });
    qc.invalidateQueries({ queryKey: ["admin-email-overview"] });
  }

  const add = useMutation({
    mutationFn: () =>
      adminAddContact({ data: { email: newEmail.trim(), marketing: newMarketing, reminders: newReminders } }),
    onSuccess: (r) => {
      if (r.ok) {
        onMessage(r.created ? "Kontakt dodan." : "Kontakt je že obstajal — privolitve posodobljene.");
        setNewEmail("");
        refresh();
      } else {
        onMessage(r.error);
      }
    },
    onError: (e: unknown) => onMessage(e instanceof Error ? e.message : "Napaka pri dodajanju."),
  });

  const update = useMutation({
    mutationFn: (v: { userId: string; marketing: boolean; reminders: boolean }) => adminUpdateContact({ data: v }),
    onSuccess: refresh,
    onError: (e: unknown) => onMessage(e instanceof Error ? e.message : "Napaka pri posodobitvi."),
  });

  const remove = useMutation({
    mutationFn: (userId: string) => adminDeleteContact({ data: { userId } }),
    onSuccess: () => {
      onMessage("Kontakt odstranjen z mailing liste.");
      refresh();
    },
    onError: (e: unknown) => onMessage(e instanceof Error ? e.message : "Napaka pri brisanju."),
  });

  const rows = contacts.data?.contacts ?? [];
  const shown = q.trim() ? rows.filter((r) => r.email.toLowerCase().includes(q.trim().toLowerCase())) : rows;

  function exportContactsCsv() {
    const csvRows = [
      ["email", "obvestila", "opomniki", "zadnji_opomnik", "dodan"],
      ...shown.map((r) => [
        r.email,
        r.marketing_opt_in ? "da" : "ne",
        r.reminders_opt_in ? "da" : "ne",
        r.last_reminder_sent_on ?? "",
        r.created_at,
      ]),
    ];
    const csv = csvRows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `kontakti-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold uppercase tracking-widest">
          Kontakti v bazi {rows.length ? `(${rows.length})` : ""}
        </h3>
        <div className="flex items-center gap-2">
          <button
            onClick={exportContactsCsv}
            className="rounded-full border border-foreground px-3 py-1.5 text-xs font-bold"
          >
            CSV
          </button>
          <button
            onClick={() => setOpen((v) => !v)}
            className="rounded-full border border-foreground px-3 py-1.5 text-xs font-bold"
          >
            {open ? "Skrij" : "Pokaži"}
          </button>
        </div>
      </div>

      {/* Dodajanje kontakta */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          placeholder="nov@kontakt.si"
          className="min-w-[200px] flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
        <label className="flex items-center gap-1.5 text-xs font-semibold">
          <input type="checkbox" checked={newMarketing} onChange={(e) => setNewMarketing(e.target.checked)} />
          obvestila
        </label>
        <label className="flex items-center gap-1.5 text-xs font-semibold">
          <input type="checkbox" checked={newReminders} onChange={(e) => setNewReminders(e.target.checked)} />
          opomniki
        </label>
        <button
          onClick={() => add.mutate()}
          disabled={add.isPending || !newEmail.trim()}
          className="rounded-full bg-foreground px-4 py-2 text-xs font-bold text-background disabled:opacity-40"
        >
          {add.isPending ? "Dodajam…" : "Dodaj kontakt"}
        </button>
      </div>

      {open && (
        <>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Iskanje po e-naslovu…"
            className="mt-3 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
          />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="py-1 pr-3">E-naslov</th>
                  <th className="py-1 pr-3">Obvestila</th>
                  <th className="py-1 pr-3">Opomniki</th>
                  <th className="py-1 pr-3">Zadnji opomnik</th>
                  <th className="py-1 pr-3">Dodan</th>
                  <th className="py-1" />
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.user_id} className="border-t border-border">
                    <td className="py-1.5 pr-3 break-all">{r.email}</td>
                    <td className="py-1.5 pr-3">
                      <input
                        type="checkbox"
                        checked={r.marketing_opt_in}
                        onChange={(e) =>
                          update.mutate({
                            userId: r.user_id,
                            marketing: e.target.checked,
                            reminders: r.reminders_opt_in,
                          })
                        }
                      />
                    </td>
                    <td className="py-1.5 pr-3">
                      <input
                        type="checkbox"
                        checked={r.reminders_opt_in}
                        onChange={(e) =>
                          update.mutate({
                            userId: r.user_id,
                            marketing: r.marketing_opt_in,
                            reminders: e.target.checked,
                          })
                        }
                      />
                    </td>
                    <td className="py-1.5 pr-3 whitespace-nowrap text-muted-foreground">
                      {r.last_reminder_sent_on ?? "—"}
                    </td>
                    <td className="py-1.5 pr-3 whitespace-nowrap text-muted-foreground">
                      {new Date(r.created_at).toLocaleDateString("sl-SI", { timeZone: "Europe/Ljubljana" })}
                    </td>
                    <td className="py-1.5 text-right">
                      <button
                        onClick={() => {
                          if (!window.confirm(`Odstraniti ${r.email} z mailing liste?`)) return;
                          remove.mutate(r.user_id);
                        }}
                        className="rounded-full border border-border px-2 py-1 text-[11px] font-bold text-destructive"
                      >
                        Odstrani
                      </button>
                    </td>
                  </tr>
                ))}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-4 text-center text-muted-foreground">
                      {contacts.isLoading ? "Nalagam…" : "Ni kontaktov."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
