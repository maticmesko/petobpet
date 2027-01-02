import { describe, expect, it } from "vitest";
import { daySignature } from "@/lib/celebrationAudio";
import { checkColorFor } from "@/components/SolveBurst";
import { buildAwards } from "@/components/StreakMoment";

describe("dnevni zvočni podpis", () => {
  it("je za isti dan vedno enak", () => {
    expect(daySignature("2027-01-02")).toEqual(daySignature("2027-01-02"));
  });
  it("se med zaporednimi dnevi spremeni", () => {
    const week = Array.from({ length: 7 }, (_, i) =>
      JSON.stringify(daySignature(`2027-01-${String(i + 4).padStart(2, "0")}`)),
    );
    expect(new Set(week).size).toBe(7);
  });
});

describe("kljukica", () => {
  it("je temna na svetlih barvah in svetla na temnih", () => {
    expect(checkColorFor("rgb(74, 222, 128)")).toBe("#1a1a1a");
    expect(checkColorFor("rgb(124, 58, 237)")).toBe("#ffffff");
    expect(checkColorFor("rgb(21, 128, 61)")).toBe("#ffffff");
  });
});

describe("nagrade", () => {
  const base = { current: 7, longest: 7, pauses: 0, edition: "2027-01-02" };
  it("gredo od največje do najmanjše", () => {
    const a = buildAwards({ ...base, kind: "milestone", freezeAwarded: true });
    expect(a.map((x) => x.tier)).toEqual(["medal", "streak", "freeze"]);
  });
  it("navaden dan je samo niz", () => {
    const a = buildAwards({ ...base, current: 5, kind: "day" });
    expect(a.map((x) => x.tier)).toEqual(["streak"]);
  });
});
