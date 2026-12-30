import { describe, expect, it } from "vitest";
import { EXTRA_KEYS, isoWeekday, isReleased, RELEASE_DATES } from "@/lib/extra/games";
import { mergePromo, withReleases } from "@/lib/promo-config";

describe("izid novih iger", () => {
  it("vsaka nova igra izide svoj petek", () => {
    const d = Object.values(RELEASE_DATES);
    expect(new Set(d).size).toBe(5);
    expect(d.every((x) => isoWeekday(x!) === 5)).toBe(true);
  });
  it("pred izidom je skrita tudi, če je v adminu odprta", () => {
    const cfg = mergePromo({ games: { sestavljanka: "free", nit: "free" } } as never);
    expect(withReleases(cfg, "2026-12-31").games.nit).toBe("hidden");
    expect(withReleases(cfg, "2027-01-01").games.nit).toBe("free");
    expect(withReleases(cfg, "2027-01-28").games.sestavljanka).toBe("hidden");
    expect(withReleases(cfg, "2027-01-29").games.sestavljanka).toBe("free");
  });
  it("starih iger ne skrije in admin ostane pri svojem", () => {
    expect(EXTRA_KEYS.filter((k) => isReleased(k, "2026-12-21"))).toEqual([
      "mozaik",
      "kraljice",
      "puscice",
      "sudoku",
    ]);
    expect(
      withReleases(mergePromo({ games: { sudoku: "hidden" } } as never), "2027-02-01").games.sudoku,
    ).toBe("hidden");
  });
});

describe("skrivnostne kartice pred izidom", () => {
  it("pokažejo vse januarske igre po vrsti, brez imen", async () => {
    const { upcomingGames, EXTRA_GAMES } = await import("@/lib/extra/games");
    const list = upcomingGames("2026-12-25");
    expect(list.map((u) => u.date)).toEqual([
      "2027-01-01",
      "2027-01-08",
      "2027-01-15",
      "2027-01-22",
      "2027-01-29",
    ]);
    for (const u of list) {
      expect(u.teaser.length).toBeGreaterThan(10);
      expect(u.teaser.toLowerCase()).not.toContain(EXTRA_GAMES[u.key].name.toLowerCase());
    }
  });
  it("kartica izgine na dan izida", async () => {
    const { upcomingGames } = await import("@/lib/extra/games");
    expect(upcomingGames("2027-01-08").map((u) => u.key)).toEqual([
      "lestvica",
      "cvetober",
      "sestavljanka",
    ]);
    expect(upcomingGames("2027-01-29")).toEqual([]);
  });
});
