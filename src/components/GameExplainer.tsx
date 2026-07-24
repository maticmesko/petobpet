import { useEffect, useState } from "react";
import type { GameKey, GameMeta } from "@/lib/game-config";

/** Prvi obisk igre pokaže kratek vizualni uvod. Dismiss se hrani v localStorage. */
export function GameExplainer({ game, onStart }: { game: GameMeta; onStart: () => void }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const seen = localStorage.getItem(`explainer:${game.key}`);
      if (!seen) setOpen(true);
      else onStart();
    } catch {
      setOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.key]);

  function close() {
    try { localStorage.setItem(`explainer:${game.key}`, "1"); } catch { /* empty */ }
    setOpen(false);
    onStart();
  }

  if (!open) return null;

  const color = `var(--${game.color})`;
  const soft = `var(--${game.color}-soft)`;
  const content = EXPLAINERS[game.key as GameKey];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl bg-card p-6 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start gap-3">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl"
            style={{ backgroundColor: soft }}
          >
            {game.emoji}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color }}>
              Kako se igra
            </div>
            <h2 className="text-xl font-extrabold">{game.name}</h2>
            <p className="text-xs text-muted-foreground">{game.tagline}</p>
          </div>
        </div>

        <ul className="mt-4 space-y-3">
          {content.steps.map((step, i) => (
            <li key={i} className="flex gap-3">
              <div
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                style={{ backgroundColor: soft, color }}
              >
                {i + 1}
              </div>
              <div className="text-sm leading-snug">
                <div className="font-semibold">{step.title}</div>
                <div className="text-muted-foreground">{step.body}</div>
              </div>
            </li>
          ))}
        </ul>

        <div
          className="mt-4 rounded-xl p-3 text-xs"
          style={{ backgroundColor: soft, color }}
        >
          💡 <b>Namig:</b> {content.tip}
        </div>

        <button
          onClick={close}
          className="mt-5 w-full rounded-full py-3 text-sm font-bold text-white shadow-lg"
          style={{ backgroundColor: color }}
        >
          Začni igro →
        </button>
      </div>
    </div>
  );
}

const EXPLAINERS: Record<GameKey, { steps: { title: string; body: string }[]; tip: string }> = {
  povezave: {
    steps: [
      { title: "Poišči štiri skupine po štiri", body: "16 besed skriva 4 tematske skupine. Vsaka skupina ima natanko 4 besede." },
      { title: "Izberi 4 besede in preveri", body: "Klikni 4 besede, ki po tvojem sodijo skupaj, in pritisni Preveri." },
      { title: "Pazi na napake", body: "Na voljo imaš 4 napake. Namig razkrije eno besedo iz naključne skupine." },
    ],
    tip: "Vijolična skupina je običajno najtežja — pusti jo za konec.",
  },
  casovnica: {
    steps: [
      { title: "Razvrsti po letnicah", body: "Dogodke povleci gor/dol tako, da bodo od najstarejšega do najnovejšega." },
      { title: "Preveri razvrstitev", body: "Ko misliš, da imaš prav, pritisni Preveri. Pravilno razvrščeni dogodki se zaklenejo." },
      { title: "Nadaljuj, dokler ni vse prav", body: "Napačne premakni še enkrat. Namig prikaže letnico ene kartice." },
    ],
    tip: "Začni z dogodki, ki jih dobro poznaš, in ostale postavljaj glede nanje.",
  },
  vijuga: {
    steps: [
      { title: "Povleci prst po črkah", body: "Skrite besede se berejo po sosednjih poljih — vodoravno, navpično ali diagonalno." },
      { title: "Vse besede so tematske", body: "Vse besede sodijo v isto temo, prikazano na vrhu." },
      { title: "Spusti, da potrdiš", body: "Če je poteza pravilna beseda iz seznama, se obarva in ostane." },
    ],
    tip: "Če se motiš pri poti, se lahko vračaš nazaj po isti sledi.",
  },
  flux: {
    steps: [
      { title: "Prižgi vse celice", body: "Cilj: vsa polja v mreži naj svetijo." },
      { title: "Dotik obrne pet celic", body: "Ko klikneš celico, se obrne ta in njene 4 sosednje (gor, dol, levo, desno)." },
      { title: "Manj klikov = boljši rezultat", body: "Namig ti pokaže eno pravilno celico, ki jo je treba pritisniti." },
    ],
    tip: "Začni v zgornji vrstici in se pomikaj navzdol — spodnje vrstice popravijo napake zgornjih.",
  },
  planinka: {
    steps: [
      { title: "Nariši eno samo pot", body: "Z drsanjem prsta poveži polja od začetka do vrha, brez prekinitev." },
      { title: "Obišči vse številke po vrsti", body: "Pot mora iti skozi 1 → 2 → 3 → … v pravilnem zaporedju." },
      { title: "Obišči vsako polje natanko enkrat", body: "Nobeno polje ne sme ostati prazno in nobeno se ne sme ponoviti." },
    ],
    tip: "Začni v kotu — robna polja imajo manj sosedov in ti zožijo možnosti.",
  },
  odmev: {
    steps: [
      { title: "Poslušaj kratek odlomek", body: "Prvi odlomek traja le 0,1 sekunde. Vsak naslednji poskus razkrije daljši del." },
      { title: "Poišči pesem prek iskalnika", body: "V polje vpiši ime pesmi ali izvajalca. Izberi pravilen zadetek iz seznama." },
      { title: "Ugani ali izpusti", body: "Ugani pravo pesem, ali klikni 'Naslednji odlomek' — vsak poskus podaljša odlomek." },
    ],
    tip: "Če ne prepoznaš, izpusti — daljši odlomek pogosto zveni čisto drugače.",
  },
};
