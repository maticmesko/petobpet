// Deterministični generator besedil za IG in FB (predloge + toni).
import { BRAND, GAME_LABEL, type Tone } from "./spec";

export type CaptionCtx = {
  kind: string;
  tone: Tone;
  gameKey?: string;
  editionNumber?: number | null;
  dateLabel?: string;
  extra?: string;
  stats?: Array<{ label: string; value: string }>;
};

const HASH = "#top5ob5 #ugankedneva #slovenija";

function game(ctx: CaptionCtx) {
  return ctx.gameKey ? (GAME_LABEL[ctx.gameKey] ?? ctx.gameKey) : "današnja uganka";
}

function edition(ctx: CaptionCtx) {
  return ctx.editionNumber ? `#${ctx.editionNumber}` : "";
}

/** Vrne { ig, fb } besedilo za dano vrsto vizuala in ton. */
export function buildCaptions(ctx: CaptionCtx): { ig: string; fb: string } {
  const g = game(ctx);
  const e = edition(ctx);
  const site = BRAND.site;

  switch (ctx.kind) {
    case "launch": {
      const ig = {
        minimal: `Nova izdaja ${e} je pripravljena.\nPet novih ugank.\n${site}`,
        editorial: `Današnjih pet je pripravljenih.\nNova izdaja ${e} je zunaj — vsak dan ob 5.00.\n${site}`,
        playful: `Ura je 5. Pet ugank je na mizi ${e}\nKdo bo danes prvi pri 5/5?\n${site}`,
      }[ctx.tone];
      const fb = {
        minimal: `Nova izdaja Top5 ob 5 ${e} je pripravljena. Pet novih ugank vas čaka na ${site}.`,
        editorial: `Nova izdaja Top5 ob 5 ${e} je zunaj.\nPet ugank, ena izdaja, vsak dan ob 5.00 zjutraj — na ${site}.`,
        playful: `Pet novih ugank ${e} je od 5.00 naprej na ${site}. Kako hitro boste pri 5/5?`,
      }[ctx.tone];
      return { ig: `${ig}\n\n${HASH}`, fb };
    }
    case "teaser": {
      const ig = {
        minimal: `Današnja ${g} je nekoliko drugačna kot običajno.\n${site}`,
        editorial: `Ena od današnjih petih se skriva na očeh.\nDanašnja ${g} zahteva mirno roko.\n${site}`,
        playful: `Opozorilo: današnja ${g} grize.\n${site}`,
      }[ctx.tone];
      const fb = {
        minimal: `V današnji izdaji vas čaka ${g}. Rešitev je na ${site}.`,
        editorial: `V današnji izdaji vas čaka nekoliko zahtevnejša ${g}.\nKako hitro jo boste razvozlali? ${site}`,
        playful: `Današnja ${g} ni za pod odejo. Poskusite jo na ${site} — pa nam povejte, kako ste jo odnesli.`,
      }[ctx.tone];
      return { ig: `${ig}\n\n${HASH}`, fb };
    }
    case "editorial": {
      const ig = {
        minimal: `Misel dneva.\n${site}`,
        editorial: `Vsako izdajo pospremi ena misel.\nDanašnja je ta.\n${site}`,
        playful: `Preden se lotite petih ugank — ena misel za pot.\n${site}`,
      }[ctx.tone];
      const fb = {
        minimal: `Misel, ki pospremi današnjo izdajo Top5 ob 5. Pet ugank vas čaka na ${site}.`,
        editorial: `Vsako izdajo Top5 ob 5 pospremi kratka misel.\nDanašnja izdaja in današnja misel sta na ${site}.`,
        playful: `Ena misel, pet ugank, ena kava. Vse ob 5.00 na ${site}.`,
      }[ctx.tone];
      return { ig, fb };
    }
    case "community": {
      const ig = {
        minimal: `Kako ti je šlo danes?\nOdgovori v anketi.`,
        editorial: `Katera igra te je danes najbolj ustavila?\nPovej nam v anketi.`,
        playful: `Priznaj: pri kateri si obtičal? 👀`,
      }[ctx.tone];
      const fb = {
        minimal: `Kako vam je šlo danes? Napišite v komentar.`,
        editorial: `Katera od današnjih petih vas je najbolj ustavila? Zanima nas vaš vrstni red.`,
        playful: `Pri kateri ste danes obtičali? Komentarji so odprti. 👇`,
      }[ctx.tone];
      return { ig, fb };
    }
    case "solution": {
      const ig = {
        minimal: `Rešitev: ${g}.\n${site}`,
        editorial: `Tako se je izšla današnja ${g}.\nCelotna izdaja ostaja na ${site}.`,
        playful: `Pa smo jo razvozlali. Rešitev današnje ${g} 👇\n${site}`,
      }[ctx.tone];
      const fb = {
        minimal: `Rešitev današnje ${g}. Celotna izdaja je na ${site}.`,
        editorial: `Tako se je izšla današnja ${g}.\nČe ste jo zamudili, jo najdete v arhivu na ${site}.`,
        playful: `Rešitev današnje ${g} je tu. Ste jo ujeli brez namiga? ${site}`,
      }[ctx.tone];
      return { ig, fb };
    }
    case "feature": {
      const ig = {
        minimal: `Eno od današnjih petih smo odprli tudi tukaj.\nPoskusi jo rešiti, preden odpreš ${site}.`,
        editorial: `Danes igramo skupaj.\n${g} smo tokrat odprli tudi tukaj — poskusi jo rešiti, preden odpreš ${site}.`,
        playful: `Danes igramo skupaj. ${g} v komentarje, brez goljufanja 😄\n${site}`,
      }[ctx.tone];
      const fb = {
        minimal: `Današnjo uganko smo odprli tudi tukaj. Poskusite jo rešiti v komentarjih — celotna izdaja je na ${site}.`,
        editorial: `Današnjo ${g} smo tokrat odprli tudi tukaj.\nPoskusite jo rešiti v komentarjih — celotna izdaja vas čaka na ${site}.`,
        playful: `Danes igramo skupaj: ${g} je odprta v komentarjih. Kdo bo prvi? Cela izdaja na ${site}.`,
      }[ctx.tone];
      return { ig: `${ig}\n\n${HASH}`, fb };
    }
    case "feature_reveal": {
      const ig = `Rešitev uganke, ki smo jo danes reševali skupaj.\n${site}`;
      const fb = `Tu je rešitev uganke, ki smo jo danes reševali skupaj. Hvala za vse odgovore v komentarjih — nova izdaja je vsak dan ob 5.00 na ${site}.`;
      return { ig, fb };
    }
    case "weekly": {
      const lines = (ctx.stats ?? []).map((s) => `${s.label}: ${s.value}`).join("\n");
      const ig = {
        minimal: `Kako ste reševali ta teden.\n\n${lines}\n\n${site}`,
        editorial: `Kako ste reševali ta teden.\nNekatere igre so bile bolj prizanesljive kot druge.\n\n${lines}\n\n${site}`,
        playful: `Teden v številkah 👇\n\n${lines}\n\nNaslednji teden bolje? ${site}`,
      }[ctx.tone];
      const fb = `Teden pri Top5 ob 5 v številkah:\n${lines}\n\nKatera igra je bila najtežja in katera najlažja — vse na ${site}.`;
      return { ig: `${ig}\n\n${HASH}`, fb };
    }
    default:
      return {
        ig: `${BRAND.wordmark} — ${site}`,
        fb: `${BRAND.wordmark} — nova izdaja vsak dan ob 5.00 na ${site}.`,
      };
  }
}
