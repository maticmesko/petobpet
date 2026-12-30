// Social Studio — gradnja specifikacij vizualov iz vsebine izdaje.
// Čista funkcija: brez dostopa do omrežja, uporabna tudi za bulk generacijo.
import { ALL_FORMATS, CONN_COLOR, GAME_COLOR, GAME_LABEL, type AssetSpec } from "./spec";
import { formatDateSlovenian, puzzleNumber } from "@/lib/time";

export type DailyLike = {
  povezave: Array<{ theme: string; words: string[]; color: string }>;
  casovnica: Array<{ label: string; year: number; category?: string | null }>;
  wend: {
    theme: string;
    grid: string[];
    words: Array<{ word: string; path: Array<[number, number]> }>;
  } | null;
  zip: {
    size: number;
    points: Array<{ n: number; r: number; c: number }>;
    solution: Array<[number, number]>;
    blocked?: Array<[number, number]> | null;
    walls?: Array<[number, number, number, number]> | null;
    peak_name?: string | null;
  } | null;
  odmev: { title: string; artist: string } | null;
  flux: { size: number; initial: boolean[] } | null;
  quote?: { text?: string } | null;
};

export type CwMap = Record<string, { pattern: string[]; solution: string[]; title: string } | null>;

export type WeeklyLike = {
  from: string;
  to: string;
  players: number;
  fiveOfFive: number;
  perGame: Array<{ game: string; attempts: number; solveRate: number; medianMs: number }>;
  hardest: { game: string; solveRate: number } | null;
  peakHour: { hour: number; share: number } | null;
};

export type InsightsLike = {
  players: number;
  fiveOfFive: number;
  perGame: Array<{
    game: string;
    attempts: number;
    solveRate: number;
    medianMs: number;
    enough: boolean;
  }>;
  insights: Array<{ id: string; gameKey: string | null; title: string; line: string }>;
  slovenia: string[];
  worthPosting: boolean;
};

export type BuildCtx = {
  date: string;
  daily: DailyLike | null | undefined;
  cw?: CwMap;
  weekly?: WeeklyLike | null;
  insights?: InsightsLike | null;
  featureGame: string;
  quoteOverride?: string | null;
  /** Slika dneva (če je naložena) — za full-screen objavo. */
  visual?: {
    url?: string | null;
    caption?: string | null;
    alt?: string | null;
    occasion?: string | null;
  } | null;
};

/** Deterministično mešanje (isti datum → ista razporeditev). */
function shuffleSeeded<T>(arr: readonly T[], seed: number): T[] {
  const a = [...arr];
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function dateSeed(date: string) {
  let h = 2166136261;
  for (let i = 0; i < date.length; i++) {
    h ^= date.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pct(x: number) {
  return `${Math.round(x * 100)} %`;
}

function mmss(ms: number) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function gameName(key: string) {
  return GAME_LABEL[key] ?? key;
}

/* --------------------------- artwork po igri --------------------------- */

function puzzleArt(
  d: DailyLike,
  cw: CwMap,
  key: string,
  reveal: boolean,
  seed = 0,
): AssetSpec["art"] | undefined {
  if (key === "povezave" && d.povezave.length) {
    return reveal
      ? {
          type: "povezaveGroups",
          groups: d.povezave.map((g) => ({
            name: g.theme,
            words: g.words,
            color: CONN_COLOR[g.color] ?? GAME_COLOR.povezave!,
          })),
        }
      : {
          type: "wordGrid",
          words: shuffleSeeded(
            d.povezave.flatMap((g) => g.words),
            seed,
          ),
        };
  }

  if (key === "casovnica" && d.casovnica.length) {
    return reveal
      ? {
          type: "timeline",
          ordered: true,
          items: [...d.casovnica]
            .sort((a, b) => a.year - b.year)
            .map((i) => ({ label: i.label, year: i.year })),
        }
      : { type: "timeline", ordered: false, items: d.casovnica.map((i) => ({ label: i.label })) };
  }
  if (key === "vijuga" && d.wend) {
    return reveal
      ? {
          type: "letterGrid",
          grid: d.wend.grid,
          paths: d.wend.words.map((w) => w.path),
          words: d.wend.words.map((w) => w.word),
        }
      : { type: "letterGrid", grid: d.wend.grid };
  }
  if (key === "planinka" && d.zip) {
    const z = d.zip;
    return {
      type: "peakGrid",
      size: z.size,
      cells: z.points,
      blocked: z.blocked ?? [],
      walls: z.walls ?? [],
      ...(reveal ? { path: z.solution } : {}),
    };
  }
  if (key === "odmev" && d.odmev && reveal)
    return { type: "song", title: d.odmev.title, artist: d.odmev.artist };
  if (key === "preklop" && d.flux) {
    const flux = d.flux;
    return {
      type: "lightsGrid",
      rows: Array.from({ length: flux.size }, (_, r) =>
        Array.from({ length: flux.size }, (_, c) => flux.initial[r * flux.size + c] === true),
      ),
    };
  }

  const c = cw[key];
  if (c)
    return reveal
      ? { type: "crossword", pattern: c.pattern, solution: c.solution }
      : { type: "crossword", pattern: c.pattern };
  return undefined;
}

/* ----------------------- 1 uganka → 6 materialov ----------------------- */

/** Content atomi za eno igro: teaser, uganka, anketa, podatek, delno razkritje, recap. */
export function buildAtoms(ctx: BuildCtx, key: string): AssetSpec[] {
  const d = ctx.daily;
  if (!d) return [];
  const cw = ctx.cw ?? {};
  const num = puzzleNumber(ctx.date);
  const dateLabel = formatDateSlovenian(ctx.date);
  const accent = GAME_COLOR[key] ?? "#141414";
  const name = gameName(key);
  const seed = dateSeed(ctx.date);
  const open = puzzleArt(d, cw, key, false, seed);
  const solved = puzzleArt(d, cw, key, true);
  if (!open && !solved) return [];

  const stat = ctx.insights?.perGame.find((g) => g.game === key && g.enough) ?? null;
  const weeklyG = ctx.weekly?.perGame.find((g) => g.game === key && g.attempts >= 5) ?? null;
  const out: AssetSpec[] = [];

  out.push({
    id: `atom-${key}-teaser`,
    section: "atoms",
    label: `${name} · A napovednik`,
    kind: "atom_teaser",
    gameKey: key,
    accent,
    eyebrow: `Danes v ${name}`,
    headline:
      key === "povezave"
        ? "Ena skupina se danes skriva precej dobro."
        : "Danes je treba pogledati dvakrat.",
    sub: "Izdaja je zunaj od 5.00.",
    footnote: `#${num}`,
    formats: ["story", "square", "feed"],
    aiContext: `Napovednik igre ${name} brez razkritja rešitve.`,
  });

  if (open)
    out.push({
      id: `atom-${key}-open`,
      section: "atoms",
      label: `${name} · B nerešena uganka`,
      kind: "atom_open",
      gameKey: key,
      accent,
      eyebrow: "Igraj z nami",
      headline: `Današnja ${name}`,
      sub: "Rešitev napiši v komentar.",
      footnote: `#${num}`,
      art: open,
      formats: ["square", "story", "feed"],
      aiContext: `Poziv k reševanju igre ${name} v komentarjih.`,
    });

  out.push({
    id: `atom-${key}-poll`,
    section: "atoms",
    label: `${name} · C anketa`,
    kind: "atom_poll",
    gameKey: key,
    accent,
    eyebrow: "Story anketa",
    headline: key === "povezave" ? "Koliko skupin vidiš takoj?" : `Kako ti je šla ${name}?`,
    footnote: `#${num}`,
    art: {
      type: "poll",
      options: key === "povezave" ? ["1–2", "3–4"] : ["Brez namiga", "Z namigom", "Še rešujem"],
    },
    formats: ["story", "square"],
    aiContext: `Story anketa o igri ${name}.`,
  });

  if (stat)
    out.push({
      id: `atom-${key}-stat`,
      section: "atoms",
      label: `${name} · D podatek dneva`,
      kind: "atom_stat",
      gameKey: key,
      accent,
      eyebrow: "Podatek dneva",
      headline: `Tako ste reševali ${name}.`,
      sub: dateLabel,
      footnote: `#${num}`,
      art: {
        type: "bigNumber",
        value: pct(stat.solveRate),
        caption: `reševalcev je danes prišlo do konca${stat.medianMs ? ` · mediana ${mmss(stat.medianMs)}` : ""}.`,
      },
      formats: ["story", "square"],
      aiContext: `Podatek: ${name} je danes rešilo ${pct(stat.solveRate)} igralcev.`,
    });

  if (solved)
    out.push({
      id: `atom-${key}-reveal`,
      section: "atoms",
      label: `${name} · E razkritje`,
      kind: "atom_reveal",
      gameKey: key,
      accent,
      eyebrow: "Razkritje",
      headline: "Tako se je izšlo.",
      footnote: dateLabel,
      art: solved,
      formats: ["square", "story"],
      aiContext: `Razkritje rešitve igre ${name}.`,
    });

  if (weeklyG)
    out.push({
      id: `atom-${key}-recap`,
      section: "atoms",
      label: `${name} · F tedenski pregled`,
      kind: "atom_recap",
      gameKey: key,
      accent,
      eyebrow: "Teden v pregledu",
      headline: `${name} ta teden`,
      sub: ctx.weekly
        ? `${formatDateSlovenian(ctx.weekly.from)} – ${formatDateSlovenian(ctx.weekly.to)}`
        : undefined,
      footnote: "5ob5.si",
      art: {
        type: "stats",
        rows: [
          { label: "Delež rešenih", value: pct(weeklyG.solveRate), pct: weeklyG.solveRate * 100 },
          { label: "Mediana časa", value: mmss(weeklyG.medianMs), pct: null },
        ],
      },
      formats: ["feed", "story", "square"],
      aiContext: `Tedenski pregled igre ${name}.`,
    });

  return out;
}

/* ------------------------------ vsi vizuali ------------------------------ */

export function buildSpecs(ctx: BuildCtx): AssetSpec[] {
  const d = ctx.daily;
  const list: AssetSpec[] = [];
  const cw = ctx.cw ?? {};
  const num = puzzleNumber(ctx.date);
  const dateLabel = formatDateSlovenian(ctx.date);

  /* --- slika dneva na cel format (samo barvne črte + slika) --- */
  const vUrl = ctx.visual?.url ?? null;
  if (vUrl)
    list.push({
      id: "visual-full",
      section: "daily",
      label: "Slika dneva (cel format)",
      kind: "visual-full",
      accent: "#141414",
      eyebrow: "Slika dneva",
      headline: " ",
      sub: ctx.visual?.caption ?? ctx.visual?.occasion ?? "",
      layout: "fullPhoto",
      photoUrl: vUrl,
      formats: ["story", "feed"],
      aiContext: `Slika dneva${ctx.visual?.caption ? `: „${ctx.visual.caption}“` : ""} (${dateLabel}).`,
    });

  /* --- prazni templati (glava in noga kot vedno, sredina prazna) --- */
  list.push({
    id: "blank",
    section: "blank",
    label: "Prazen template",
    kind: "blank",
    accent: "#141414",
    eyebrow: "",
    headline: "",
    layout: "blank",
    footnote: `#${num}`,
    formats: ["story", "feed"],
    aiContext: "Prazen template za lastno vsebino.",
  });

  if (!d) return list;

  const has = {
    povezave: d.povezave.length > 0,
    casovnica: d.casovnica.length > 0,
    vijuga: Boolean(d.wend),
    planinka: Boolean(d.zip),
    odmev: Boolean(d.odmev),
  };

  const games = [
    { name: "Povezave", color: GAME_COLOR.povezave! },
    { name: "Časovnica", color: GAME_COLOR.casovnica! },
    { name: "Vijuga", color: GAME_COLOR.vijuga! },
    { name: "Odmev", color: GAME_COLOR.odmev! },
    { name: "Planinka", color: GAME_COLOR.planinka! },
  ];

  /* --- dnevni paket --- */
  list.push({
    id: "launch",
    section: "daily",
    label: "Izdaja je zunaj",
    kind: "launch",
    accent: "#141414",
    eyebrow: `Izdaja #${num}`,
    headline: "Pet novih ugank je pripravljenih.",
    sub: `${dateLabel} · vsak dan ob 5.00`,
    footnote: `#${num}`,
    art: { type: "gameList", games },
    formats: ALL_FORMATS,
    aiContext: `Nova dnevna izdaja #${num} (${dateLabel}) s petimi ugankami.`,
  });

  if (has.povezave)
    list.push({
      id: "teaser",
      section: "daily",
      label: "Napovednik (Povezave)",
      kind: "teaser",
      gameKey: "povezave",
      accent: GAME_COLOR.povezave!,
      eyebrow: "Danes v Povezavah",
      headline: "Štiri skupine. Šestnajst besed.",
      sub: "Ali jih znaš razvrstiti brez namiga?",
      footnote: `#${num}`,
      art: {
        type: "wordGrid",
        words: shuffleSeeded(
          d.povezave.flatMap((g) => g.words),
          dateSeed(ctx.date),
        ).slice(0, 16),
      },
      formats: ["story", "square", "feed"],
      aiContext: "Napovednik današnjih Povezav — brez razkritja skupin.",
    });

  const quoteText = ctx.quoteOverride ?? d.quote?.text ?? null;
  if (quoteText)
    list.push({
      id: "editorial",
      section: "daily",
      label: "Misel dneva",
      kind: "editorial",
      accent: "#141414",
      eyebrow: "Misel dneva",
      headline: " ",
      footnote: dateLabel,
      art: { type: "quote", text: quoteText },
      formats: ["story", "square", "feed"],
      aiContext: `Misel dneva: „${quoteText}“`,
    });

  list.push({
    id: "community",
    section: "daily",
    label: "Anketa za skupnost",
    kind: "community",
    accent: GAME_COLOR.casovnica!,
    eyebrow: "Vprašanje dneva",
    headline: "Katera te je danes najbolj ustavila?",
    footnote: `#${num}`,
    art: { type: "poll", options: ["Povezave", "Časovnica", "Vijuga", "Odmev", "Planinka"] },
    formats: ["story", "square"],
    aiContext: "Anketa: katera od petih iger je bila danes najtežja.",
  });

  /* --- rešitve --- */
  const solOrder = [
    "povezave",
    "casovnica",
    "vijuga",
    "planinka",
    "odmev",
    "preklop",
    "mini",
    "midi",
    "skandi",
  ];
  for (const key of solOrder) {
    const art = puzzleArt(d, cw, key, true);
    if (!art) continue;
    let headline = `Izdaja #${num}`;
    if (key === "casovnica" && d.casovnica[0]?.category) headline = d.casovnica[0].category!;
    if (key === "vijuga" && d.wend) headline = d.wend.theme;
    if (key === "planinka" && d.zip?.peak_name) headline = d.zip.peak_name;
    if (key === "odmev") headline = "Današnja skladba";
    if (key === "preklop") headline = "Začetno stanje plošče";
    if (cw[key]?.title) headline = cw[key]!.title;
    list.push({
      id: `sol-${key}`,
      section: "solutions",
      label: `Rešitev · ${gameName(key)}`,
      kind: "solution",
      gameKey: key,
      accent: GAME_COLOR[key] ?? "#141414",
      eyebrow: `Rešitev · ${gameName(key)}`,
      headline,
      sub: undefined,
      footnote: dateLabel,
      art,
      formats: ["square", "story", "feed"],
      aiContext: `Objava rešitve igre ${gameName(key)}.`,
    });
  }

  /* --- uganka za skupno reševanje --- */
  const fg = ctx.featureGame;
  const accent = GAME_COLOR[fg] ?? "#141414";
  const featureArt = puzzleArt(d, cw, fg, false, dateSeed(ctx.date));
  const revealArt = puzzleArt(d, cw, fg, true);
  if (featureArt) {
    list.push({
      id: "feature",
      section: "feature",
      label: `Igrajmo skupaj · ${gameName(fg)}`,
      kind: "feature",
      gameKey: fg,
      accent,
      eyebrow: "Igrajmo skupaj",
      headline: `Današnja ${gameName(fg)}`,
      sub: "Rešitev napiši v komentar.",
      footnote: `#${num}`,
      art: featureArt,
      formats: ["square", "story", "feed"],
      aiContext: `Poziv k skupnemu reševanju igre ${gameName(fg)}.`,
    });
    if (revealArt)
      list.push({
        id: "feature-reveal",
        section: "feature",
        label: `Razkritje · ${gameName(fg)}`,
        kind: "feature_reveal",
        gameKey: fg,
        accent,
        eyebrow: "Razkritje",
        headline: "Tako se je izšlo.",
        footnote: dateLabel,
        art: revealArt,
        formats: ["square", "story"],
        aiContext: `Razkritje rešitve igre ${gameName(fg)}.`,
      });
  }

  /* --- content atomi --- */
  list.push(...buildAtoms(ctx, fg));

  /* --- insighti dneva --- */
  const ins = ctx.insights;
  if (ins) {
    if (ins.slovenia.length >= 2)
      list.push({
        id: "slovenia",
        section: "insights",
        label: "Kako je igrala Slovenija",
        kind: "slovenia",
        accent: "#141414",
        eyebrow: "Kako je danes igrala Slovenija",
        headline: ins.slovenia[0]!,
        footnote: dateLabel,
        art: { type: "quote", text: ins.slovenia.slice(1).join(" ") },
        formats: ["story", "feed", "square"],
        aiContext: `Dnevni pregled: ${ins.slovenia.join(" ")}`,
      });
    for (const i of ins.insights.slice(0, 4)) {
      const key = i.gameKey ?? "";
      list.push({
        id: `insight-${i.id}`,
        section: "insights",
        label: `Zanimivost · ${i.title}`,
        kind: "insight",
        gameKey: key || undefined,
        accent: GAME_COLOR[key] ?? "#141414",
        eyebrow: "Zanimivost dneva",
        headline: i.line,
        sub: dateLabel,
        footnote: "5ob5.si",
        formats: ["story", "square", "feed"],
        aiContext: `${i.title}. ${i.line}`,
      });
    }
  }

  /* --- tedenska statistika --- */
  const w = ctx.weekly;
  if (w) {
    const measured = w.perGame.filter((g) => g.attempts >= 5);
    list.push({
      id: "weekly",
      section: "weekly",
      label: "Teden v številkah",
      kind: "weekly",
      accent: "#141414",
      eyebrow: "Teden v številkah",
      headline: "Kako ste reševali ta teden.",
      sub: `${formatDateSlovenian(w.from)} – ${formatDateSlovenian(w.to)}`,
      footnote: `${w.players} igralcev`,
      art: {
        type: "stats",
        rows: measured.slice(0, 6).map((g) => ({
          label: `${gameName(g.game)} · ${mmss(g.medianMs)}`,
          value: pct(g.solveRate),
          pct: g.solveRate * 100,
        })),
      },
      formats: ["feed", "story", "square"],
      aiContext: `Tedenska statistika: ${measured.map((g) => `${gameName(g.game)} ${pct(g.solveRate)}`).join(", ")}.`,
    });
    list.push({
      id: "weekly-55",
      section: "weekly",
      label: "5/5 ta teden",
      kind: "weekly",
      accent: GAME_COLOR.planinka!,
      eyebrow: "Popolna izdaja",
      headline: "Petkrat pet.",
      sub: `${formatDateSlovenian(w.from)} – ${formatDateSlovenian(w.to)}`,
      footnote: "5/5",
      art: {
        type: "bigNumber",
        value: String(w.fiveOfFive),
        caption: "krat je bila ta teden izdaja rešena v celoti — vseh pet iger.",
      },
      formats: ["story", "square", "feed"],
      aiContext: `Ta teden je bilo ${w.fiveOfFive} popolnih izdaj 5/5.`,
    });
    if (w.peakHour)
      list.push({
        id: "weekly-hour",
        section: "weekly",
        label: "Najbolj priljubljena ura",
        kind: "weekly",
        accent: GAME_COLOR.odmev!,
        eyebrow: "Ura reševanja",
        headline: "Takrat reševalnice zaživijo.",
        sub: `${formatDateSlovenian(w.from)} – ${formatDateSlovenian(w.to)}`,
        footnote: "po ljubljanskem času",
        art: {
          type: "bigNumber",
          value: `${String(w.peakHour.hour).padStart(2, "0")}.00`,
          caption: `${pct(w.peakHour.share)} vseh reševanj se začne v tej uri.`,
        },
        formats: ["story", "square"],
        aiContext: `Največ reševanj se začne ob ${w.peakHour.hour}.00.`,
      });
  }

  return list;
}
