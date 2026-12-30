// Register dodatnih iger: en sam vir za naslovnico, arhiv, statistiko, admin in strani iger.
export const EXTRA_KEYS = [
  "nit",
  "stopnice",
  "sestavljanka",
  "cvetober",
  "lestvica",
  "mozaik",
  "kraljice",
  "puscice",
  "sudoku",
] as const;
export type ExtraKey = (typeof EXTRA_KEYS)[number];

/** Igre z uredniško vsebino: na voljo so samo ob dnevih s potrjeno uganko. */
export const EDITORIAL_KEYS = ["nit", "stopnice", "lestvica", "cvetober"] as const;
export type EditorialKey = (typeof EDITORIAL_KEYS)[number];
export const isEditorial = (k: string): k is EditorialKey =>
  (EDITORIAL_KEYS as readonly string[]).includes(k);
export const isExtraKey = (k: string): k is ExtraKey =>
  (EXTRA_KEYS as readonly string[]).includes(k);

/** Nove igre izidejo januarja 2027, vsak petek ena, z izdajo ob 5.00. Do takrat jih igralci ne vidijo. */
export const RELEASE_DATES: Partial<Record<ExtraKey, string>> = {
  nit: "2027-01-01",
  stopnice: "2027-01-08",
  lestvica: "2027-01-15",
  cvetober: "2027-01-22",
  sestavljanka: "2027-01-29",
};
/**
 * Namigi za skrivnostne kartice »Nova igra« na naslovnici pred izidom. Ime igre
 * do njenega petka ostane skrito; besedila sledijo objavam na Instagramu.
 */
export const RELEASE_TEASERS: Partial<Record<ExtraKey, string>> = {
  nit: "Pet besed misli na isto, a nobena ne pove, na kaj.",
  stopnice: "Črka za črko, od vrha do dna.",
  lestvica: "Mesto med prvimi petimi. Šesti, ne kličite.",
  cvetober: "Sedem pridnih črk. Delo v satju.",
  sestavljanka: "Lep razgled. V kosih. Brez škatle.",
};
/** Igre, ki še niso izšle, po datumu izida. */
export function upcomingGames(today: string): { key: ExtraKey; date: string; teaser: string }[] {
  return (Object.entries(RELEASE_DATES) as [ExtraKey, string][])
    .filter(([, d]) => today < d)
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([key, date]) => ({ key, date, teaser: RELEASE_TEASERS[key] ?? "" }));
}

export const isReleased = (k: string, today: string): boolean => {
  const from = isExtraKey(k) ? RELEASE_DATES[k] : undefined;
  return !from || today >= from;
};

export interface ExtraGame {
  key: ExtraKey;
  name: string;
  /** Vrstica na naslovnici. */
  meta: string;
  /** Uvodni zaslon. */
  shortHow: string;
  tagline: string;
  color: string;
  emoji: string;
  route: string;
  rules: readonly string[];
}
const g = (
  key: ExtraKey,
  name: string,
  emoji: string,
  meta: string,
  shortHow: string,
  tagline: string,
  rules: readonly string[],
): ExtraGame => ({
  key,
  name,
  emoji,
  meta,
  shortHow,
  tagline,
  rules,
  color: key,
  route: `/igra/${key}`,
});

export const EXTRA_GAMES: Record<ExtraKey, ExtraGame> = {
  nit: g(
    "nit",
    "Rdeča nit",
    "🧵",
    "5 besed · ena nit · ~2 min",
    "Kaj imajo skupnega? Prva misel je skoraj vedno napačna.",
    "Poišči skupno nit.",
    [
      "Pet besed ima nekaj skupnega. Ugani, kaj jih povezuje.",
      "Začneš z eno besedo. Vsak zgrešen odgovor odkrije naslednjo. Namig jo odkrije takoj, a porabi poskus.",
      "Prve besede namerno peljejo na napačno sled. Pisati ni treba natančno, dovolj je bistvo.",
    ],
  ),
  stopnice: g(
    "stopnice",
    "Stopnice",
    "🪜",
    "5 stopnic · ~3 min",
    "Od vrha do dna v petih korakih. Vsaka beseda spremeni eno črko.",
    "Ena črka naenkrat.",
    [
      "Vrh in dno sta dana. Vmes je pet štiričrkovnih besed.",
      "Tapni stopnico, preberi namig in vpiši besedo. Namig odkrije črko, Razkrij celo besedo.",
      "Ko so rešene vse, jih s puščicami razvrsti, da se sosednji besedi razlikujeta v natanko eni črki.",
    ],
  ),
  sestavljanka: g(
    "sestavljanka",
    "Sestavljanka",
    "🧩",
    "nov rez vsak dan · ~4 min",
    "Sestavi današnjo sliko. Pravi sosedi se zaskočijo sami.",
    "Brez okvirja in brez predloge.",
    [
      "Slika je vsak dan drugače razrezana na nepravilne kose. Ne okvirja ne predloge ni.",
      "Povleci kos k sosedu. Ko sta blizu, ju magnet potegne skupaj. Novi kosi pridejo, ko so vsi na plošči povezani.",
      "Namig pokaže obris, kam spada izbrani kos. Še en Namig ga premakne tja.",
    ],
  ),
  cvetober: g(
    "cvetober",
    "Cvetober",
    "🌼",
    "7 črk · satovje · ~10 min",
    "Koliko besed sestaviš iz sedmih črk?",
    "Od Semena do Matice.",
    [
      "Iz sedmih črk sestavljaj besede. Vsaka mora vsebovati sredinsko črko in imeti vsaj štiri črke. Črke lahko uporabiš večkrat.",
      "Sklanjatve in spregatve veljajo, a vsaka beseda šteje enkrat. Točke določa osnovna oblika, ne tista, ki si jo vtipkal.",
      "Štiri črke so 1 točka, daljša beseda toliko točk, kolikor ima črk. Pangram uporabi vseh sedem črk in prinese 7 točk več. Redke besede so dodatek: prinesejo točke, za Matico pa niso potrebne.",
    ],
  ),
  lestvica: g(
    "lestvica",
    "Lestvica",
    "🏆",
    "5 mest · ~3 min",
    "Ugani pet mest na dnevni lestvici.",
    "Kdo je med prvimi petimi?",
    [
      "Ena lestvica in pet mest. Ugibaš, dokler ne najdeš vseh petih ali ne porabiš petih zgrešenih poskusov.",
      "Pisati ni treba natančno: Bayern, bayern munchen in Bayern München so isti odgovor, tipkarske napake igra spregleda.",
      "Skoraj: odgovor tik za peterico ne vzame poskusa. Namig razkrije najprej dolžino, nato začetnice.",
    ],
  ),
  mozaik: g(
    "mozaik",
    "Mozaik",
    "◆",
    "30 ploščic · ~4 min",
    "Odstranjuj enake plasti in gradi verigo.",
    "Enake plasti izginejo.",
    [],
  ),
  kraljice: g(
    "kraljice",
    "Kraljice",
    "👑",
    "Postavi šest kraljic: eno v vsako vrstico, stolpec in barvno polje.",
    "Postavi šest kraljic: eno v vsako vrstico, stolpec in barvno polje.",
    "Šest kraljic.",
    [],
  ),
  puscice: g(
    "puscice",
    "Puščice",
    "➜",
    "18 × 18 · nova plošča vsak dan · ~8 min",
    "Vse puščice imajo pot ven. Najdi pravi vrstni red.",
    "Vse imajo pot ven.",
    [],
  ),
  sudoku: g(
    "sudoku",
    "Sudoku",
    "9",
    "6 × 6 ali 9 × 9 · ~5–12 min",
    "Vsako število natanko enkrat.",
    "Ena rešitev, nič ugibanja.",
    [],
  ),
};

/** Privzeti dnevi objave (1 = ponedeljek … 7 = nedelja); brez vnosa izide vsak dan. */
export const EDITORIAL_WEEKDAYS: Record<EditorialKey, number[]> = {
  nit: [1, 2, 3, 4, 5, 6, 7],
  stopnice: [1, 2, 3, 4, 5],
  lestvica: [1, 3, 5],
  cvetober: [2, 4, 6],
};

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + n * 864e5).toISOString().slice(0, 10);
}
export function isoWeekday(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
}
/** Prvi prosti dan objave od vključno `from`, vendar nikoli pred izidom igre. */
export function nextFreeDate(game: EditorialKey, taken: ReadonlySet<string>, from: string): string {
  const days = EDITORIAL_WEEKDAYS[game];
  const release = RELEASE_DATES[game];
  let d = release && release > from ? release : from;
  for (let i = 0; i < 1500; i++, d = addDays(d, 1))
    if (days.includes(isoWeekday(d)) && !taken.has(d)) return d;
  return d;
}
