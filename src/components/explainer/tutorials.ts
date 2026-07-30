import type { GameKey } from "@/lib/game-config";

export interface TutorialCopy {
  /** Kratko, konkretno navodilo — največ ena vrstica. */
  intro: string;
  /** Kaj se je pravkar naučil, ko demo reši. */
  successExplain: string;
  /** Največ dve pravili — brez odstavkov besedila. */
  rules: string[];
}

export const GAME_TUTORIALS: Record<GameKey, TutorialCopy> = {
  povezave: {
    intro: "Izberi štiri besede, ki sodijo skupaj.",
    successExplain: "V igri se med 16 besedami skrivajo štiri take skupine.",
    rules: ["Tapni štiri besede in potrdi.", "Pravilna skupina se zaklene."],
  },
  casovnica: {
    intro: "Povleci kartice od najstarejše do najnovejše.",
    successExplain: "Pravilno postavljene kartice ostanejo zaklenjene.",
    rules: ["Povleci kartico na novo mesto.", "Ko kaj spremeniš, preveri."],
  },
  vijuga: {
    intro: "Povleci skozi sosednje črke in sestavi besedo.",
    successExplain: "Vse iskane besede sodijo v isto temo.",
    rules: ["Drži in povleci čez sosednje črke.", "Najdena beseda ostane obarvana."],
  },
  planinka: {
    intro: "Poveži markacije po vrsti in stopi na vsako polje.",
    successExplain: "Ena neprekinjena pot skozi vsa polja, po vrsti od 1 naprej.",
    rules: ["Začni pri številki 1 in vleci naprej.", "Pot ne sme prečkati same sebe."],
  },
  odmev: {
    intro: "Prepoznaj pesem po čim krajšem odlomku.",
    successExplain: "Vsak poskus odpre daljši odlomek — krajši odlomek pomeni več točk.",
    rules: ["Poslušaj odlomek in ugibaj.", "Iščeš po naslovu ali izvajalcu."],
  },
  flux: {
    intro: "Dotakni se polja — to in sosednja se preklopijo.",
    successExplain: "Cilj je ugasniti vsa polja.",
    rules: ["Dotik preklopi križ petih polj.", "Vrstni red dotikov ni pomemben."],
  },
};

export const EXPLAINER_STORAGE_VERSION = "v4";
export function explainerStorageKey(game: GameKey) {
  return `top5ob5.explainer.${game}.${EXPLAINER_STORAGE_VERSION}`;
}
export function hintTipStorageKey(game: GameKey) {
  return `top5ob5.hint-tip.${game}.v1`;
}
