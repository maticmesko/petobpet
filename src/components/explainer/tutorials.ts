import type { GameKey } from "@/lib/game-config";

export interface TutorialCopy {
  /** Kratko, konkretno navodilo — največ ena vrstica. */
  intro: string;
  /** Kaj se je pravkar naučil, ko demo reši. */
  successExplain: string;
  smallNote?: string;
  /** Tri koraki pravil — brez odstavkov besedila. */
  rules: string[];
}

export const GAME_TUTORIALS: Record<GameKey, TutorialCopy> = {
  povezave: {
    intro: "Izberi štiri besede, ki sodijo skupaj.",
    successExplain: "V pravi igri se med 16 besedami skrivajo štiri take skupine.",
    smallNote: "Besede lahko na videz sodijo v več skupin. To je del uganke.",
    rules: [
      "Tapni štiri besede in potrdi.",
      "Pravilna skupina se zaklene in razkrije naslov.",
      "Namig označi dve besedi iz iste skupine.",
    ],
  },
  casovnica: {
    intro: "Povleci kartice od najstarejše do najnovejše.",
    successExplain: "V pravi igri razvrstiš šest dogodkov. Pravilno postavljeni ostanejo zaklenjeni.",
    smallNote: "Po napačnem preverjanju počakaj nekaj sekund — ugibanje po vrsti ne deluje.",
    rules: [
      "Povleci kartico na novo mesto.",
      "Preveri lahko šele, ko kaj spremeniš.",
      "Namig razkrije letnico ene kartice in smer premika.",
    ],
  },
  vijuga: {
    intro: "Povleci skozi sosednje črke in sestavi besedo.",
    successExplain: "Vse iskane besede sodijo v isto temo in se lahko vijejo v vse smeri.",
    smallNote: "Na koncu uporabiš prav vsako črko v mreži.",
    rules: [
      "Drži in povleci čez sosednje črke.",
      "Najdena beseda ostane obarvana.",
      "Namig razkrije naslednjo črko iskane besede.",
    ],
  },
  planinka: {
    intro: "Poveži markacije po vrsti in stopi na vsako polje.",
    successExplain: "Ena neprekinjena pot mora skozi oštevilčene točke po vrsti in čez vsako polje natanko enkrat.",
    rules: [
      "Začni pri številki 1 in vleci naprej.",
      "Pot ne sme prečkati same sebe.",
      "Namig razkrije naslednji pravilni korak.",
    ],
  },
  odmev: {
    intro: "Prepoznaj pesem po čim krajšem odlomku.",
    successExplain: "Vsak napačen poskus odpre daljši del pesmi.",
    smallNote: "Iščeš lahko po naslovu ali izvajalcu.",
    rules: [
      "Poslušaj odlomek in ugibaj.",
      "Daljši odlomek odpreš z gumbom spodaj.",
      "Manj poslušanja pomeni boljši rezultat.",
    ],
  },
  flux: {
    intro: "Dotakni se polja — to in sosednja se preklopijo.",
    successExplain: "Cilj je, da vsa polja svetijo hkrati.",
    rules: [
      "Dotik preklopi križ petih polj.",
      "Vrstni red dotikov ni pomemben.",
      "Namig pokaže naslednji optimalni dotik.",
    ],
  },
};

export const EXPLAINER_STORAGE_VERSION = "v3";
export function explainerStorageKey(game: GameKey) {
  return `top5ob5.explainer.${game}.${EXPLAINER_STORAGE_VERSION}`;
}
export function hintTipStorageKey(game: GameKey) {
  return `top5ob5.hint-tip.${game}.v1`;
}
