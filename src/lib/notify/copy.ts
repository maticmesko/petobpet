/**
 * Besedila opomnikov. Ton: duhovito, brez krivde. Nikoli ne pravimo, da je kdo
 * kaj »zamudil« ali da je kdo žalosten; ne grozimo z izgubo niza.
 * Za isti dan in igralca je izbira vedno enaka (zgoščena vrednost), med dnevi se vrti.
 */
import { hash32, type NewsInfo, type NotifyKind } from "./schedule";

export interface NotifyCopy {
  /** Ključ različice za dnevnik (npr. "daily.casovnica.0"). */
  key: string;
  title: string;
  body: string;
  /** Pot, ki se odpre ob kliku. */
  url: string;
}

type Line = readonly [title: string, body: string];

const DAILY: readonly Line[] = [
  ["Današnja izdaja je izšla", "Pet ugank, ena kava. Vrstni red izbereš sam."],
  ["Pet minut zase", "Uganke so pripravljene in čakajo. Brez naglice."],
  ["Sveže od 5.00", "Današnje uganke so čisto nove. Včerajšnje so že zgodovina."],
  ["Top5ob5", "Danes je spet pet ugank. Presenečenje, vemo."],
  ["Čas za pet", "Svinčnika ne potrebuješ. Le pet minut in malo trme."],
  ["Ogrevanje za možgane", "Pet kratkih ugank za lepši preostanek dneva."],
  ["Nova izdaja", "Pet ugank, nič domače naloge. Obljubljamo."],
  ["Kratek odmor?", "Uganke te počakajo. Uro izbereš sam."],
];

/** Dnevni opomnik z mislijo na eno od petih iger. */
const DAILY_GAME: Record<string, readonly Line[]> = {
  casovnica: [
    ["Časovnica", "Časovnica ima danes letnico, ki te bo presenetila. Pet minut?"],
    ["Časovnica", "Pet dogodkov, en pravi vrstni red. Zgodovina čaka."],
  ],
  povezave: [
    ["Povezave", "Šestnajst besed, štiri skupine in vsaj ena past. Jo boš opazil?"],
    ["Povezave", "Štiri skupine. Ena se danes posebej dobro skriva."],
  ],
  vijuga: [
    ["Vijuga", "Mreža je polna besed. Nekatere so celo kratke."],
    ["Vijuga", "Ena pot, veliko besed. Je prst že pripravljen?"],
  ],
  odmev: [
    ["Odmev", "Nekaj sekund glasbe in tisti občutek, da jo poznaš."],
    ["Odmev", "Današnja pesem je že na sporedu. Jo prepoznaš v prvem poskusu?"],
  ],
  planinka: [
    ["Planinka", "Ena pot do vrha, brez žuljev in brez dežja."],
    ["Planinka", "Markacije so sveže pobarvane. Vrh je tvoj, ko najdeš pot."],
  ],
};
const GAME_ORDER = ["casovnica", "povezave", "vijuga", "odmev", "planinka"] as const;

/** {n} = trenutni niz, {n1} = jutrišnji, {dni} = pravilna oblika besede »dan«. */
const STREAK: readonly Line[] = [
  ["{n} {dni} zapored", "Lepše je nadaljevati kot začeti znova."],
  ["Niz: {n}", "Ena uganka do 5.00 in jutri boš pri {n1}."],
  ["{n} in štejemo", "Za niz zadostuje ena igra. Pet minut, lahko tudi manj."],
  ["Večerna izdaja", "Uganke so še tu, niz {n} tudi. Do 5.00 je dovolj časa."],
  ["Še vedno {n}", "Niz počaka do 5.00 zjutraj. Ena igra in teče dalje."],
];

const SKANDI: readonly Line[] = [
  ["Vikend skandinavka je tu", "Velika, zahtevna in ves vikend tvoja. Rešuješ jo lahko po delih."],
  ["Sobota je za skandinavko", "Nova vikend skandinavka. Brez kioska, brez drobiža."],
  ["Za dolg zajtrk", "Vikend skandinavka je izšla. Počaka te do nedelje."],
];

const WINBACK: Record<number, readonly Line[]> = {
  3: [
    ["Nova izdaja, kot vsak dan", "Pet svežih ugank. Začneš lahko kar pri današnjih."],
    ["Spet pet novih", "Brez pritiska: današnje uganke počakajo, da najdeš čas."],
  ],
  7: [
    ["Teden dni ugank", "V tem času je izšlo 35 ugank. Izpita ni, današnjih pet je dovolj."],
    ["Kava, uganka, kava", "Pet novih ugank je pripravljenih. Arhiv počaka, če te mika."],
  ],
  21: [
    [
      "Pustimo te pri miru",
      "To je zadnji opomnik. Uganke izidejo vsako jutro ob 5.00, če te kdaj zamika.",
    ],
    [
      "Naše zadnje sporočilo",
      "Ne bomo več pisali. Pet novih ugank pa bo še naprej izšlo vsak dan ob 5.00.",
    ],
  ],
};

export const TEST_COPY: NotifyCopy = {
  key: "test",
  title: "Tako bo videti",
  body: "Opomnik pride okoli ure, ko običajno igraš. Največ dvakrat na dan.",
  url: "/",
};

function pick<T>(list: readonly T[], seed: string): [T, number] {
  const i = hash32(seed) % list.length;
  return [list[i], i];
}

/** 1 dan, 2 dneva, 3 dnevi, 5 dni … */
export function dniWord(n: number): string {
  const a = n % 100;
  if (a === 1) return "dan";
  if (a === 2) return "dneva";
  if (a === 3 || a === 4) return "dnevi";
  return "dni";
}

function fill(s: string, n: number): string {
  return s
    .replace(/\{n1\}/g, String(n + 1))
    .replace(/\{dni\}/g, dniWord(n))
    .replace(/\{n\}/g, String(n));
}

export interface CopyContext {
  kind: NotifyKind;
  playerId: string;
  day: string;
  streak: number;
  daysAway: number;
  news: NewsInfo | null;
}

export function notifyCopy(c: CopyContext): NotifyCopy {
  const seed = `${c.playerId}|${c.day}|${c.kind}`;
  switch (c.kind) {
    case "streak": {
      const [[t, b], i] = pick(STREAK, seed);
      return { key: `streak.${i}`, title: fill(t, c.streak), body: fill(b, c.streak), url: "/" };
    }
    case "news": {
      if (c.news?.type === "release") {
        const teaser = c.news.teaser ? `${c.news.teaser} ` : "";
        return {
          key: `news.${c.news.gameKey}`,
          title: `Nova igra: ${c.news.gameName}`,
          body: `${teaser}Od danes na naslovnici.`,
          url: c.news.route,
        };
      }
      const [[t, b], i] = pick(SKANDI, seed);
      return { key: `news.skandi.${i}`, title: t, body: b, url: "/igra/krizanka/skandi" };
    }
    case "winback": {
      const list = WINBACK[c.daysAway] ?? WINBACK[3];
      const [[t, b], i] = pick(list, seed);
      return { key: `winback.${c.daysAway}.${i}`, title: t, body: b, url: "/" };
    }
    case "daily":
    default: {
      // Približno vsak drugi dan opomnik namigne na eno od petih iger.
      const h = hash32(`${seed}|mode`);
      if (h % 2 === 0) {
        const game = GAME_ORDER[hash32(`${c.day}|game`) % GAME_ORDER.length];
        const [[t, b], i] = pick(DAILY_GAME[game], seed);
        return { key: `daily.${game}.${i}`, title: t, body: b, url: `/igra/${game}` };
      }
      const [[t, b], i] = pick(DAILY, seed);
      return { key: `daily.${i}`, title: t, body: b, url: "/" };
    }
  }
}

/** Vsa besedila (za pregled v adminu in teste). */
export const ALL_LINES = { DAILY, DAILY_GAME, STREAK, SKANDI, WINBACK };
