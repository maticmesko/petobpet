import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ExtraIcon } from "@/components/extra/ExtraIcon";
import { CrosswordIcon } from "@/components/icons/CrosswordIcon";
import { openCheckout } from "@/lib/billing/checkout";
import { pickOffer, sheetView, type OfferContext } from "@/lib/billing/offers";
import { readOfferFacts, savePendingBuy, useOfferFacts, writeOfferFacts, type Access } from "@/lib/billing/use-access";
import { EXTRA_GAMES, EXTRA_KEYS, isExtraKey } from "@/lib/extra/games";
import { getPuzzleDate } from "@/lib/time";

const PERKS = ["Vse uganke, tudi zaklenjene: dodatne igre in križanke", "Celoten arhiv: katerakoli uganka iz preteklih dni", "Podrobna statistika: rekordi, koledar in vsaka igra posebej", "Brez oglasov"];
const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(":"); };

/** Naročniško okno. Prikaže se samo, ko je naročnina v adminu vklopljena. */
export function OfferSheet({ access, context, onClose }: { access: Access; context: OfferContext; onClose: () => void }) {
  const navigate = useNavigate();
  const { facts, ready } = useOfferFacts(access, true);
  const [now, setNow] = useState(() => Date.now());
  const [plan, setPlan] = useState<"year" | "month" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const active = pickOffer(access.cfg, getPuzzleDate(), now, facts);
  const timed = active.until !== null;
  useEffect(() => { if (!timed) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [timed]);
  const close = () => { writeOfferFacts({ closes: readOfferFacts().closes + 1 }); onClose(); };
  const closeFn = useRef(close);
  closeFn.current = close;
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeFn.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  if (!access.enabled || !ready) return null;

  const view = sheetView(access.cfg, active, context, now);
  const selected = view.plans.find((p) => p.key === plan) ?? view.plans[0];
  const here = () => window.location.pathname + window.location.search;

  async function buy() {
    if (!access.session) {
      savePendingBuy({ offer: active.key, plan: selected.key });
      navigate({ to: "/prijava", search: { next: here(), nakup: "1" } });
      return;
    }
    setBusy(true); setNotice(null);
    try {
      await openCheckout({ cfg: access.cfg, offer: active.key, plan: selected.key });
      return; // brskalnik gre na Stripovo stran za plačilo
    } catch (e) { setNotice(e instanceof Error ? e.message : "Nakupa ni bilo mogoče začeti."); }
    setBusy(false);
  }
  async function restore() {
    if (!access.session) { navigate({ to: "/prijava", search: { next: here() } }); return; }
    if (await access.refresh()) onClose(); else setNotice(`Na računu ${access.session.user.email ?? ""} ni aktivne naročnine.`);
  }

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={view.title}>
      <button type="button" tabIndex={-1} aria-hidden className="absolute inset-0 h-full w-full cursor-default" style={{ background: "var(--dim)" }} onClick={close} />
      <div className={`absolute inset-x-0 bottom-0 mx-auto flex max-h-[94%] w-full max-w-[600px] flex-col gap-4 overflow-y-auto rounded-t-[20px] border-t border-border bg-background text-left px-5 pb-7 pt-3 md:bottom-1/2 md:max-w-[520px] md:translate-y-1/2 md:rounded-[20px] ${view.festive ? "t5-newyear" : ""}`}>
        {view.festive && <NewYearHeader />}
        <button ref={closeRef} type="button" onClick={close} aria-label="Zapri" className={view.festive ? "absolute right-3 top-3 z-10 grid size-11 place-items-center rounded-full bg-white/15 text-[22px] leading-none text-white outline-none focus-visible:ring-2 focus-visible:ring-white" : "-mb-2 grid size-11 place-items-center self-end text-[22px] leading-none"}>×</button>
        <div className="flex flex-col items-center gap-2 text-center">
          {context.ctx === "game" && isExtraKey(context.key) && <div className="grid size-16 place-items-center rounded-[14px]" style={{ background: `var(--${context.key}-soft)` }}><ExtraIcon game={context.key} size={46} /></div>}
          {view.stamp && !view.festive && <div className="rounded-full border-2 border-foreground px-3.5 py-1.5 font-serif text-[26px] font-black leading-none">{view.stamp}</div>}
          <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{view.eyebrow}</p>
          <h2 className="text-balance font-serif text-[28px] font-black leading-[1.1] tracking-[-0.02em]">{view.title}</h2>
          <p className="max-w-[320px] text-pretty text-[15px] leading-[1.45]">{view.body}</p>
          {active.key === "osnovno" && (
            <div aria-hidden className="mt-1.5 flex flex-wrap justify-center gap-1.5">
              {EXTRA_KEYS.filter((k) => access.cfg.games[k] !== "hidden").map((k) => <ExtraIcon key={k} game={k} size={28} />)}
              {(["mini", "midi", "skandi"] as const).map((v) => <CrosswordIcon key={v} variant={v} size={28} className="text-foreground" />)}
            </div>
          )}
        </div>
        {active.until !== null && (
          <div className="flex items-baseline justify-center gap-2 border-y border-foreground px-3 py-2.5">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Ponudba velja še</span>
            <span className="font-serif text-[20px] font-black leading-none tabular-nums">{clock(active.until - now)}</span>
          </div>
        )}
        {view.steps ? (
          <ol className="border-t border-border pt-3.5">
            {view.steps.map((s, i) => (
              <li key={s.when} className="grid grid-cols-[18px_minmax(0,1fr)] gap-3">
                <span aria-hidden className="flex flex-col items-center"><span className="mt-[3px] size-3 shrink-0 rounded-full border-2 border-foreground" style={{ background: i === 0 ? "var(--foreground)" : undefined }} />{i < view.steps!.length - 1 && <span className="min-h-2.5 w-0.5 flex-1 bg-border" />}</span>
                <span className="pb-3.5"><b className="block text-[14px]">{s.when}</b><span className="mt-0.5 block text-[13px] leading-[1.4] text-muted-foreground">{s.what}</span></span>
              </li>
            ))}
          </ol>
        ) : null}
        {(
          <ul className="flex flex-col gap-2.5 border-t border-border pt-3.5">
            {PERKS.map((t) => <li key={t} className="grid grid-cols-[18px_minmax(0,1fr)] items-start gap-2.5 text-[14px] leading-[1.4]"><span aria-hidden className="text-[15px] font-black leading-[1.3]">✓</span><span className="text-pretty">{t}</span></li>)}
          </ul>
        )}
        <div className="flex flex-col gap-2.5" role="radiogroup" aria-label="Paket">
          {view.plans.map((p) => {
            const on = selected.key === p.key;
            return (
              <button key={p.key} type="button" role="radio" aria-checked={on} onClick={() => setPlan(p.key)} className="grid grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 rounded-[12px] bg-card text-left" style={{ border: on ? "2px solid var(--foreground)" : "1px solid var(--border)", padding: on ? "13px 15px" : "14px 16px" }}>
                <span aria-hidden className="grid size-[18px] place-items-center rounded-full border-2 border-foreground"><span className="size-2 rounded-full" style={{ background: on ? "var(--foreground)" : "transparent" }} /></span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2"><span className="text-[16px] font-bold">{p.title}</span>{p.badge && <span className="rounded-[6px] bg-foreground px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-background">{p.badge}</span>}</span>
                  <span className="mt-0.5 block text-pretty text-[13px] text-muted-foreground">{p.note}</span>
                </span>
                <span className="text-right">
                  {p.strike && <s className="mb-0.5 block text-[13px] tabular-nums text-muted-foreground">{p.strike}</s>}
                  <span className="block font-serif text-[20px] font-black leading-none tabular-nums">{p.price}</span>
                  <span className="mt-[3px] block text-[12px] text-muted-foreground">{p.per}</span>
                </span>
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => void buy()} disabled={busy} className="rounded-[10px] border-[1.5px] border-foreground bg-foreground p-[14.5px] text-center text-[16px] font-bold text-background active:opacity-80 disabled:opacity-60">{busy ? "Odpiram plačilo …" : view.cta(selected)}</button>
        {notice && <p role="status" className="-mt-2 text-center text-[13px]">{notice}</p>}
        <div className="flex flex-col items-center gap-2 text-center">
          <button type="button" onClick={() => void restore()} className="min-h-11 text-[14px] font-bold underline underline-offset-[3px]">Že imam naročnino</button>
          <p className="max-w-[320px] text-pretty text-[12px] leading-[1.45] text-muted-foreground">{view.fine(selected)}</p>
          <p className="flex gap-4 text-[12px]"><Link to="/pogoji-nakupa" className="inline-flex min-h-11 items-center underline underline-offset-[3px]">Pogoji nakupa</Link><Link to="/vracila" className="inline-flex min-h-11 items-center underline underline-offset-[3px]">Vračila in odstop</Link></p>
        </div>
      </div>
    </div>
  );
}

/** Novoletna glava: temno nebo, zlati konfeti in velika letnica. */
function NewYearHeader() {
  const dots = Array.from({ length: 22 }, (_, i) => ({ x: (i * 37) % 100, y: (i * 53) % 100, s: 3 + ((i * 7) % 5), c: ["#f5c542", "#ffffff", "#f08a5d", "#7fd1b9"][i % 4], r: (i * 29) % 90 }));
  return (
    <div aria-hidden className="relative -mx-5 -mt-3 mb-1 shrink-0 overflow-hidden px-5 pb-6 pt-10 text-center" style={{ background: "linear-gradient(160deg,#0f1b3d 0%,#1b2a5c 60%,#2a1d4f 100%)", color: "#fff" }}>
      {dots.map((d, i) => <span key={i} className="absolute rounded-[1px]" style={{ left: `${d.x}%`, top: `${d.y}%`, width: d.s, height: d.s * 2, background: d.c, transform: `rotate(${d.r}deg)`, opacity: 0.85 }} />)}
      <div className="relative font-serif text-[64px] font-black leading-none tracking-[-0.04em]" style={{ color: "#f5c542" }}>2027</div>
      <div className="relative mt-2 inline-block rounded-full border-2 px-3 py-1 text-[13px] font-bold uppercase tracking-[0.14em]" style={{ borderColor: "#f5c542", color: "#f5c542" }}>Letna −50 %</div>
    </div>
  );
}
