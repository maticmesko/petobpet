import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { KraljiceIcon } from "@/components/icons/KraljiceIcon";
import { PusciceIcon } from "@/components/icons/PusciceIcon";
import { SudokuIcon } from "@/components/icons/SudokuIcon";

const KEY = "t5_whats_new_oct2026";
const UNTIL = new Date("2026-10-22T03:00:00Z").getTime();

type Item = { n: string; kicker: string; title: string; text: string; to: string; cta: string };
const ITEMS: Item[] = [
  {
    n: "01",
    kicker: "Svež videz",
    title: "Časopis za vsako jutro",
    text: "Čistejša tipografija, tanke črte, preglednejša naslovnica in izboljšan temni način.",
    to: "/",
    cta: "Na naslovnico",
  },
  {
    n: "02",
    kicker: "Sveže igre",
    title: "Puščice, Kraljice, Sudoku",
    text: "Trije novi logični izzivi vsak dan ob 5.00 — Sudoku v 6×6 ali 9×9.",
    to: "/igra/puscice",
    cta: "Preizkusi Puščice",
  },
  {
    n: "03",
    kicker: "Sveže zbirke",
    title: "Police in tematske zbirke",
    text: "Na naslovnici izbrane uganke za nazaj — od zamujenega ta teden do uredniških sklopov.",
    to: "/",
    cta: "Poglej police",
  },
  {
    n: "04",
    kicker: "Sveža statistika",
    title: "Moj niz in čestitka 5/5",
    text: "Koledar igranja, zamrznitve niza in nova zaključna kartica s časom in točkami.",
    to: "/niz",
    cta: "Moj niz",
  },
  {
    n: "05",
    kicker: "Svež arhiv",
    title: "Vsi pretekli dnevi",
    text: "Brskaj po preteklih ugankah vseh iger z jasnimi oznakami rešenega.",
    to: "/arhiv",
    cta: "Odpri arhiv",
  },
];

export function WhatsNew() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      if (Date.now() < UNTIL && !localStorage.getItem(KEY)) setOpen(true);
    } catch {}
  }, []);
  useEffect(() => {
    if (!open) return;
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = o;
    };
  }, [open]);
  const close = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
    setOpen(false);
  };
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wn-title"
      className="fixed inset-0 z-[200] overflow-y-auto bg-background text-foreground animate-in fade-in duration-300"
    >
      <div className="mx-auto max-w-[680px] px-5 pb-10 pt-6">
        <div className="flex items-center justify-between border-b border-foreground pb-3">
          <span className="text-[11px] font-bold uppercase tracking-[0.16em]">
            Oktober 2026 · Prenova
          </span>
          <button
            onClick={close}
            className="text-[13px] font-semibold text-muted-foreground hover:text-foreground"
          >
            Zapri ✕
          </button>
        </div>
        <h1
          id="wn-title"
          className="mt-6 font-serif text-[40px] font-black leading-[1.05] tracking-tight md:text-[56px]"
        >
          Kaj je novega na 5 ob 5?
        </h1>
        <p className="mt-3 text-[16px] text-muted-foreground">
          Največja posodobitev do sedaj. Poglej, kaj vse te čaka.
        </p>

        <div className="mt-6 flex items-center gap-4 rounded-[14px] border border-border p-4">
          <PusciceIcon size={44} />
          <KraljiceIcon size={44} />
          <SudokuIcon size={44} />
          <span
            className="ml-auto rounded-full px-2 py-[3px] text-[10px] font-bold uppercase tracking-[0.12em]"
            style={{ backgroundColor: "var(--novo)", color: "var(--novo-foreground)" }}
          >
            Novo
          </span>
        </div>

        <ol className="mt-4">
          {ITEMS.map((it) => (
            <li key={it.n} className="flex gap-4 border-b border-border py-5">
              <span className="font-serif text-[28px] font-black leading-none text-muted-foreground">
                {it.n}
              </span>
              <div className="flex-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {it.kicker}
                </div>
                <h2 className="mt-1 font-serif text-[22px] font-black leading-tight">{it.title}</h2>
                <p className="mt-1 text-[15px] leading-snug text-muted-foreground">{it.text}</p>
                <Link
                  to={it.to}
                  onClick={close}
                  className="mt-2 inline-block text-[13px] font-bold underline underline-offset-4"
                >
                  {it.cta} ›
                </Link>
              </div>
            </li>
          ))}
        </ol>

        <button
          onClick={close}
          className="mt-8 w-full rounded-full bg-foreground py-4 text-[16px] font-bold text-background"
        >
          Razišči in začni igrati ›
        </button>
      </div>
    </div>
  );
}
