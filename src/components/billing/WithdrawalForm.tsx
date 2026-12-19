import { useState, type FormEvent } from "react";
import { signedInEmail } from "@/lib/billing/auth-email";

/** Odstop od pogodbe v dveh korakih: izjava in potrditev. Potrdilo pride po e-pošti. */
export function WithdrawalForm() {
  const [step, setStep] = useState<"closed" | "form" | "check" | "sending" | "sent">("closed");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [order, setOrder] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{ when: string; emailed: boolean } | null>(null);

  const BTN =
    "min-h-12 rounded-[10px] px-4 text-[16px] font-bold active:opacity-80 disabled:opacity-60";
  const FIELD =
    "mt-1 block h-12 w-full rounded-[10px] border-[1.5px] border-foreground bg-background px-3 text-[16px]";
  function start() {
    setStep("form");
    void signedInEmail().then((e) => e && setEmail((v) => v || e));
  }
  function next(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setStep("check");
  }
  async function confirm() {
    setStep("sending");
    setError(null);
    try {
      const res = await fetch("/api/public/odstop", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          order: order.trim() || null,
        }),
      });
      if (!res.ok)
        throw new Error(
          res.status === 429
            ? "Preveč poskusov. Počakaj nekaj minut ali nam piši."
            : "Odstopa ni bilo mogoče poslati. Poskusi znova ali nam piši na info@5ob5.si.",
        );
      setReceipt((await res.json()) as { when: string; emailed: boolean });
      setStep("sent");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Odstopa ni bilo mogoče poslati.");
      setStep("check");
    }
  }

  if (step === "closed")
    return (
      <button type="button" onClick={start} className={`${BTN} border-[1.5px] border-foreground`}>
        Odstopi od pogodbe
      </button>
    );
  if (step === "sent" && receipt)
    return (
      <div role="status" className="rounded-[12px] border border-border bg-card px-4 py-3">
        <p className="font-bold">Odstop je prejet, {receipt.when}.</p>
        <p className="mt-1">
          {receipt.emailed
            ? `Potrdilo smo poslali na ${email}.`
            : "Potrdila po e-pošti nam ni uspelo poslati. Shrani posnetek tega zaslona, odstop pa velja."}{" "}
          Znesek vrnemo najpozneje v 14 dneh.
        </p>
      </div>
    );
  if (step === "form")
    return (
      <form onSubmit={next} className="space-y-3.5">
        <label className="block text-[14px] font-bold">
          Ime in priimek
          <input
            className={FIELD}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={3}
            maxLength={120}
            autoComplete="name"
          />
        </label>
        <label className="block text-[14px] font-bold">
          E-naslov, s katerim si naročen
          <input
            className={FIELD}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            maxLength={200}
            autoComplete="email"
          />
        </label>
        <label className="block text-[14px] font-bold">
          Številka naročila{" "}
          <span className="font-normal text-muted-foreground">(ni obvezna, piše na računu)</span>
          <input
            className={FIELD}
            value={order}
            onChange={(e) => setOrder(e.target.value)}
            maxLength={80}
          />
        </label>
        <button type="submit" className={`${BTN} w-full bg-foreground text-background`}>
          Naprej
        </button>
      </form>
    );
  return (
    <div className="space-y-3.5">
      <p>
        Odstopam od pogodbe o naročnini Top5ob5.
        <br />
        <b>{name}</b>, {email}
        {order && <>, naročilo {order}</>}
      </p>
      {error && (
        <p role="alert" className="text-[15px] text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => void confirm()}
          disabled={step === "sending"}
          className={`${BTN} bg-foreground text-background`}
        >
          {step === "sending" ? "Pošiljam …" : "Potrdi odstop od pogodbe"}
        </button>
        <button
          type="button"
          onClick={() => setStep("form")}
          disabled={step === "sending"}
          className={`${BTN} border-[1.5px] border-foreground`}
        >
          Popravi podatke
        </button>
      </div>
    </div>
  );
}
