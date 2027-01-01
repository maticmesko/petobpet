/**
 * Sporočilo uredništvu — piše se neposredno v admin (tabela user_messages).
 * Uporabljeno v zaključnem zaslonu igre (prijava napake) in na strani »Pišite nam«.
 */
import { useState } from "react";

export type FeedbackKind = "puzzle_issue" | "general";

export function FeedbackForm({
  kind,
  gameKey,
  gameName,
  editionDate,
  puzzleNumber,
  placeholder,
  compact,
  onDone,
}: {
  kind: FeedbackKind;
  gameKey?: string | null;
  gameName?: string | null;
  editionDate?: string | null;
  puzzleNumber?: number | null;
  placeholder?: string;
  compact?: boolean;
  onDone?: () => void;
}) {
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (message.trim().length < 3 || state === "sending") return;
    setState("sending");
    try {
      const res = await fetch("/api/public/sporocilo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind,
          message: message.trim(),
          replyEmail: email.trim() ? email.trim() : null,
          gameKey: gameKey ?? null,
          editionDate: editionDate ?? null,
          puzzleNumber: puzzleNumber ?? null,
          pagePath: typeof window !== "undefined" ? window.location.pathname : null,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setState("sent");
      setMessage("");
      setEmail("");
      onDone?.();
    } catch {
      setState("error");
    }
  }

  if (state === "sent") {
    return (
      <div className="eyebrow text-muted-foreground normal-case" role="status">
        Hvala — sporočilo je prispelo v uredništvo.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={compact ? "space-y-2" : "space-y-3"}>
      {kind === "puzzle_issue" && (gameName || puzzleNumber) && (
        <div className="eyebrow text-muted-foreground normal-case">
          {gameName}
          {puzzleNumber ? ` · #${puzzleNumber}` : ""}
          {editionDate ? ` · ${editionDate}` : ""}
        </div>
      )}
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={compact ? 3 : 5}
        maxLength={4000}
        required
        placeholder={
          placeholder ??
          (kind === "puzzle_issue"
            ? "Kaj je narobe? Opiši, kaj se je zgodilo."
            : "Predlog, napaka ali ideja …")
        }
        className="w-full rounded-[var(--r-input)] border border-border bg-background p-3 text-[15px] leading-snug outline-none focus:border-foreground"
      />
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        maxLength={200}
        placeholder="Tvoj e-naslov (neobvezno — če želiš odgovor)"
        className="w-full rounded-[var(--r-input)] border border-border bg-background p-3 text-[15px] outline-none focus:border-foreground"
      />
      <div className="flex items-center justify-between gap-3">
        <button
          type="submit"
          disabled={state === "sending" || message.trim().length < 3}
          className="h-11 rounded-[var(--r-btn)] bg-foreground px-5 text-[15px] font-bold text-background disabled:opacity-40"
        >
          {state === "sending" ? "Pošiljam …" : "Pošlji uredništvu"}
        </button>
        {state === "error" && (
          <span className="eyebrow text-muted-foreground normal-case">
            Pošiljanje ni uspelo — poskusi znova.
          </span>
        )}
      </div>
    </form>
  );
}
