/** Admin zavihek: sporočila igralcev (prijave napak in povratne informacije). */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminListMessages,
  adminReplyMessage,
  adminUpdateMessage,
  type UserMessageRow,
} from "@/lib/admin.functions";

type Filter = "open" | "resolved" | "all";
const FILTER_LABEL: Record<Filter, string> = { open: "Odprta", resolved: "Rešena", all: "Vsa" };

export default function MessagesTab() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("open");
  const list = useQuery({
    queryKey: ["admin-messages", filter],
    queryFn: () => adminListMessages({ data: { status: filter } }),
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin-messages"] });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        {(Object.keys(FILTER_LABEL) as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-3 py-1.5 text-sm ${filter === f ? "bg-card shadow" : "text-muted-foreground"}`}
          >
            {FILTER_LABEL[f]}
          </button>
        ))}
        <span className="ml-auto text-sm text-muted-foreground">
          Odprtih: <b>{list.data?.openCount ?? 0}</b>
        </span>
      </div>

      {list.isLoading && <div className="text-sm text-muted-foreground">Nalagam …</div>}
      {list.data?.rows.length === 0 && (
        <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
          Ni sporočil v tej skupini.
        </div>
      )}

      <div className="space-y-3">
        {list.data?.rows.map((row) => (
          <MessageCard key={row.id} row={row} onChanged={invalidate} />
        ))}
      </div>
    </div>
  );
}

function MessageCard({ row, onChanged }: { row: UserMessageRow; onChanged: () => void }) {
  const [note, setNote] = useState(row.admin_note ?? "");
  const [reply, setReply] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const update = useMutation({
    mutationFn: (patch: { status?: "open" | "resolved"; adminNote?: string | null }) =>
      adminUpdateMessage({ data: { id: row.id, ...patch } }),
    onSuccess: onChanged,
  });
  const sendReply = useMutation({
    mutationFn: () => adminReplyMessage({ data: { id: row.id, body: reply } }),
    onSuccess: (r) => {
      setMsg(r.ok ? "Odgovor poslan." : (r.error ?? "Pošiljanje ni uspelo."));
      if (r.ok) setReply("");
      onChanged();
    },
    onError: () => setMsg("Pošiljanje ni uspelo."),
  });

  const meta = [
    row.kind === "puzzle_issue" ? "Prijava napake" : "Sporočilo",
    row.game_key,
    row.puzzle_number ? `#${row.puzzle_number}` : null,
    row.edition_date,
    row.page_path,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-widest text-muted-foreground">
        <span>{meta}</span>
        <span className="ml-auto">{new Date(row.created_at).toLocaleString("sl-SI")}</span>
        {row.status === "resolved" && (
          <span className="rounded-full bg-muted px-2 py-0.5 normal-case">Rešeno</span>
        )}
      </div>

      <p className="mt-2 whitespace-pre-wrap text-[15px] leading-snug">{row.message}</p>

      <div className="mt-2 text-sm text-muted-foreground">
        {row.reply_email ? (
          <a href={`mailto:${row.reply_email}`} className="border-b border-border">
            {row.reply_email}
          </a>
        ) : (
          "Brez e-naslova — odgovor ni mogoč."
        )}
      </div>

      {row.reply_body && (
        <div className="mt-2 rounded-xl bg-muted/50 p-3 text-sm">
          <div className="text-[11px] uppercase tracking-widest text-muted-foreground">
            Odgovor {row.replied_at ? new Date(row.replied_at).toLocaleString("sl-SI") : ""}
          </div>
          <p className="mt-1 whitespace-pre-wrap">{row.reply_body}</p>
        </div>
      )}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="space-y-2">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="Interna opomba"
            className="w-full rounded-xl border border-border bg-background p-2 text-sm"
          />
          <button
            onClick={() => update.mutate({ adminNote: note })}
            className="rounded-full border border-border px-3 py-1.5 text-sm"
          >
            Shrani opombo
          </button>
        </div>
        <div className="space-y-2">
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            rows={3}
            disabled={!row.reply_email}
            placeholder={row.reply_email ? "Odgovor igralcu po e-pošti" : "Ni e-naslova"}
            className="w-full rounded-xl border border-border bg-background p-2 text-sm disabled:opacity-50"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => sendReply.mutate()}
              disabled={!row.reply_email || reply.trim().length < 2 || sendReply.isPending}
              className="rounded-full bg-foreground px-3 py-1.5 text-sm text-background disabled:opacity-40"
            >
              {sendReply.isPending ? "Pošiljam …" : "Pošlji odgovor"}
            </button>
            <button
              onClick={() =>
                update.mutate({ status: row.status === "resolved" ? "open" : "resolved" })
              }
              className="rounded-full border border-border px-3 py-1.5 text-sm"
            >
              {row.status === "resolved" ? "Označi kot odprto" : "Označi kot rešeno"}
            </button>
          </div>
          {msg && <div className="text-sm text-muted-foreground">{msg}</div>}
        </div>
      </div>
    </div>
  );
}
