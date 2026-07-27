import type { GameKey } from "@/lib/game-config";

export interface TutorialCopy {
  intro: string;
  successExplain: string;
  smallNote?: string;
}

export const GAME_TUTORIALS: Record<GameKey, TutorialCopy> = {
  povezave: {
    intro: "Za ogrevanje: katere štiri besede sodijo skupaj?",
    successExplain: "V pravi igri se med 16 besedami skrivajo 4 skupine po 4.",
    smallNote: "Besede lahko na videz sodijo v več skupin. To je del uganke.",
  },
  casovnica: {
    intro: "Postavi dogodke od najstarejšega do najnovejšega.",
    successExplain: "V pravi igri razvrstiš 6 dogodkov. Pravilno postavljeni ostanejo zaklenjeni.",
    smallNote: "Namig razkrije letnico ene kartice.",
  },
  vijuga: {
    intro: "Povleci skozi sosednje črke in sestavi besedo MUCA.",
    successExplain: "Vse iskane besede sodijo v isto temo in se lahko vijejo v vse smeri.",
    smallNote: "V pravi uganki na koncu uporabiš prav vsako črko v mreži.",
  },
  planinka: {
    intro: "Poveži kontrolne točke po vrsti in stopi na vsako polje.",
    successExplain:
      "Ena neprekinjena pot mora skozi oštevilčene točke po vrsti in čez vsako polje natanko enkrat.",
  },
  odmev: {
    intro: "Prepoznaj pesem po čim krajšem odlomku.",
    successExplain: "Vsak napačen poskus ali preskok odpre daljši del pesmi.",
    smallNote: "V pravi igri imaš 6 poskusov in lahko iščeš po naslovu ali izvajalcu.",
  },
  flux: {
    intro: "Dotakni se celice — ta in štiri sosednje se preklopijo.",
    successExplain: "Cilj je, da vsa polja svetijo hkrati.",
  },
};

export const EXPLAINER_STORAGE_VERSION = "v2";
export function explainerStorageKey(game: GameKey) {
  return `top5ob5.explainer.${game}.${EXPLAINER_STORAGE_VERSION}`;
}
export function hintTipStorageKey(game: GameKey) {
  return `top5ob5.hint-tip.${game}.v1`;
}
