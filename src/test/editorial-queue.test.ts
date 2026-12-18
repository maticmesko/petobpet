import { describe, expect, it } from "vitest";
import {
  classifyTrack,
  composeQuoteText,
  hintProblem,
  ljubljanaToday,
  mergeReview,
  parseImport,
  pendingForDay,
  payloadSchema,
  taskKey,
  weekStart,
  type DaySchedule,
} from "@/lib/editorial-queue";

const empty: DaySchedule = {
  song: null,
  quote: null,
  games: { povezave: null, casovnica: null, vijuga: null, planinka: null },
};
const full: DaySchedule = {
  song: {
    title: "A",
    artist: "B",
    category: "namig",
    previewUrl: "https://x",
    artworkUrl: null,
    itunesId: 1,
    clipStartMs: 0,
    archiveNumber: 7,
  },
  quote: { id: "q", text: "t" },
  games: {
    povezave: { id: "1", name: "p" },
    casovnica: { id: "2", name: "c" },
    vijuga: { id: "3", name: "v" },
    planinka: { id: "4", name: "pl" },
  },
};

describe("namig za Odmev", () => {
  it("dovoli največ 5 besed", () => {
    expect(hintProblem("Poletni hit iz osemdesetih let", "Song", "Band")).toBeNull();
    expect(hintProblem("Poletni hit iz osemdesetih let nazaj", "Song", "Band")).toMatch(/največ 5/);
    expect(hintProblem("  ", "Song", "Band")).toMatch(/obvezen/);
  });
  it("ne sme izdati naslova ali izvajalca", () => {
    expect(hintProblem("Siddharta v živo", "Ring", "Siddharta")).toMatch(/izdaja/);
  });
});

describe("ujemanje posnetka", () => {
  const cand = { artist: "Siddharta", title: "Ring" };
  it("točen zapis je ujemanje", () => {
    expect(classifyTrack(cand, { trackName: "Ring", artistName: "Siddharta" }).level).toBe("exact");
  });
  it("live, remix in remaster niso točno ujemanje", () => {
    for (const trackName of ["Ring (Live)", "Ring - Remix", "Ring (Remastered 2011)"]) {
      expect(classifyTrack(cand, { trackName, artistName: "Siddharta" }).level).toBe("version");
    }
    expect(
      classifyTrack(cand, {
        trackName: "Ring",
        artistName: "Siddharta",
        collectionName: "Karaoke Hits",
      }).level,
    ).toBe("version");
  });
  it("drug izvajalec je samo delno ujemanje", () => {
    expect(classifyTrack(cand, { trackName: "Ring", artistName: "Tribute Band" }).level).toBe(
      "partial",
    );
  });
});

describe("misel", () => {
  it("doda avtorja z dolgim pomišljajem in odstrani narekovaje", () => {
    expect(composeQuoteText({ text: "„Kdor išče, najde.“", author: "Ljudski pregovor" })).toBe(
      "Kdor išče, najde. — Ljudski pregovor",
    );
    expect(composeQuoteText({ text: "Brez avtorja.", author: "" })).toBe("Brez avtorja.");
  });
});

describe("uvoz", () => {
  it("sprejme seznam in objekt po datumih, zavrne slabe datume in podvojene dni", () => {
    const ok = parseImport([
      { puzzle_date: "2027-01-04", payload: { odmev: [{ artist: "A", title: "B" }] } },
    ]);
    expect(ok.errors).toEqual([]);
    expect(ok.items[0]?.payload.odmev[0]?.hint).toBe("");
    expect(parseImport({ "2027-01-05": {} }).items).toHaveLength(1);
    expect(parseImport([{ date: "2027-02-30", payload: {} }]).errors).toHaveLength(1);
    expect(
      parseImport([
        { date: "2027-01-04", payload: {} },
        { date: "2027-01-04", payload: {} },
      ]).errors,
    ).toHaveLength(1);
  });
  it("zavrne več kot 5 predlogov za Odmev", () => {
    const six = Array.from({ length: 6 }, (_, i) => ({ artist: "A", title: `T${i}` }));
    expect(parseImport([{ date: "2027-01-04", payload: { odmev: six } }]).errors).toHaveLength(1);
  });
});

describe("odprta opravila", () => {
  const payload = payloadSchema.parse({
    odmev: [{ artist: "A", title: "B" }],
    quote: { text: "Misel dneva" },
    manual_tasks: [{ game: "planinka", reason: "Izberi vrh" }],
  });
  it("prazen dan: manjkajoče igre so nerešene, ne glede na oznake urednika", () => {
    const review = { games: { povezave: { status: "verified" as const, at: "x" } } };
    const p = pendingForDay({ payload, review, schedule: empty });
    expect(p.filter((x) => x.kind === "missing").map((x) => x.game)).toEqual([
      "povezave",
      "casovnica",
      "vijuga",
      "planinka",
    ]);
    expect(p.find((x) => x.key === "odmev")?.kind).toBe("choose");
    expect(p.find((x) => x.key === "quote")?.kind).toBe("approve");
  });
  it("poln dan z odločitvami nima odprtih opravil", () => {
    let review = {};
    for (const k of ["odmev", "povezave", "casovnica", "vijuga", "planinka"]) {
      review = mergeReview(review, "games", k, { status: "verified", at: "x" });
    }
    review = mergeReview(review, "tasks", taskKey({ game: "planinka", reason: "Izberi vrh" }), {
      status: "reviewed",
      at: "x",
    });
    expect(pendingForDay({ payload, review, schedule: full })).toEqual([]);
  });
  it("ključ opravila je stabilen pri ponovnem uvozu", () => {
    expect(taskKey({ game: "Planinka", reason: "Izberi vrh!" })).toBe(
      taskKey({ game: "planinka", reason: "izberi  vrh" }),
    );
  });
});

describe("datumi", () => {
  it("teden se začne v ponedeljek", () => {
    expect(weekStart("2026-12-20")).toBe("2026-12-14");
    expect(weekStart("2026-12-21")).toBe("2026-12-21");
  });
  it("današnji dan je ljubljanski, ne UTC", () => {
    expect(ljubljanaToday(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });
});
