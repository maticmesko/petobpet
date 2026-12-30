/** Admin: poskusna obvestila napravam z vklopljenimi opomniki (posamezno ali vsem). */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminListPushDevices, adminSendTestPush } from "@/lib/admin.functions";

function when(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("sl-SI", {
    timeZone: "Europe/Ljubljana",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PushTestPanel() {
  const qc = useQueryClient();
  const devices = useQuery({
    queryKey: ["admin-push-devices"],
    queryFn: () => adminListPushDevices(),
  });
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const send = useMutation({
    mutationFn: (v: { ids?: string[]; all?: boolean }) =>
      adminSendTestPush({
        data: { ...v, title: title.trim() || undefined, body: body.trim() || undefined },
      }),
    onSuccess: (r) => {
      setMsg(
        `Poslano: ${r.sent}${r.failed ? ` · napak: ${r.failed}` : ""}${r.gone ? ` · izklopljenih naprav: ${r.gone}` : ""}`,
      );
      qc.invalidateQueries({ queryKey: ["admin-push-devices"] });
      qc.invalidateQueries({ queryKey: ["admin-notify-overview"] });
    },
    onError: (e: unknown) => setMsg(e instanceof Error ? e.message : "Pošiljanje ni uspelo."),
    onSettled: () => setBusyId(null),
  });

  const list = devices.data ?? [];
  return (
    <div className="mt-4 rounded-xl border border-border p-3">
      <div className="text-xs font-extrabold uppercase tracking-widest">Poskusna obvestila</div>
      <p className="mt-1 text-xs text-muted-foreground">
        Pošlje obvestilo napravam z vklopljenimi opomniki. Ne šteje v dnevno omejitev. Prazno polje
        = privzeto besedilo »Tako bo videti«.
      </p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={60}
          placeholder="Naslov (neobvezno)"
          className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={160}
          placeholder="Besedilo (neobvezno)"
          className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button
          onClick={() => {
            if (!list.length) return;
            if (!window.confirm(`Pošljem poskusno obvestilo vsem napravam (${list.length})?`))
              return;
            setMsg(null);
            setBusyId("all");
            send.mutate({ all: true });
          }}
          disabled={send.isPending || !list.length}
          className="rounded-full bg-foreground px-4 py-2 text-xs font-bold text-background disabled:opacity-40"
        >
          {busyId === "all" ? "Pošiljam…" : `Pošlji vsem (${list.length})`}
        </button>
        {msg && <span className="text-xs font-semibold">{msg}</span>}
      </div>
      <div className="mt-3 max-h-80 overflow-auto">
        {devices.isLoading ? (
          <div className="h-12 animate-pulse rounded-lg bg-muted" />
        ) : list.length === 0 ? (
          <p className="text-xs text-muted-foreground">Obvestil še nima vklopljenih nihče.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 font-semibold">Igralec</th>
                <th className="py-1 font-semibold">Naprava</th>
                <th className="py-1 font-semibold">Vklopljeno</th>
                <th className="py-1 font-semibold">Zadnje</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((d) => (
                <tr key={d.id} className="border-t border-border">
                  <td className="py-1.5 font-semibold">{d.nickname ?? d.playerId.slice(0, 8)}</td>
                  <td className="py-1.5">{d.device}</td>
                  <td className="py-1.5 tabular-nums">{when(d.createdAt)}</td>
                  <td className="py-1.5 tabular-nums">{when(d.lastSentAt)}</td>
                  <td className="py-1.5 text-right">
                    <button
                      onClick={() => {
                        setMsg(null);
                        setBusyId(d.id);
                        send.mutate({ ids: [d.id] });
                      }}
                      disabled={send.isPending}
                      className="rounded-full border border-foreground px-3 py-1 text-[11px] font-bold disabled:opacity-40"
                    >
                      {busyId === d.id ? "…" : "Pošlji"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
