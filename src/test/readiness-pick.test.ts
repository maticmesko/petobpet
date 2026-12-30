import { expect, test } from "vitest";
import { generatePlaninka } from "@/lib/generators";
import { planinkaForNewDay } from "@/lib/readiness-pick";

test("Planinka ob prazni zalogi: ostaneta vrh in težavnost, mreža se izračuna na novo", () => {
  const old = {
    name: "Krn",
    peak: "Krn",
    difficulty: 3,
    size: 7,
    checkpoints: [{ r: 0, c: 0, n: 1 }],
    solution: [[0, 0]],
    blocked: [[1, 1]],
    walls: [[0, 0, 0, 1]],
  };
  expect(planinkaForNewDay(old)).toEqual({
    name: "Krn",
    peak: "Krn",
    difficulty: 3,
    size: 7,
    checkpoints: [],
    solution: [],
    blocked: [],
    walls: [],
  });
  expect(old.solution.length).toBe(1);
});

test("Planinka: 30 zaporednih dni ima 30 različnih in rešljivih mrež", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 30; i++) {
    const b = generatePlaninka(new Date(Date.UTC(2026, 11, 20 + i)).toISOString().slice(0, 10), {
      peak: "Krn",
      difficulty: 2 + (i % 4),
    });
    const free = b.size * b.size - b.blocked.length,
      at = new Map(b.solution.map(([r, c], k) => [`${r},${c}`, k]));
    expect(at.size).toBe(free);
    expect(b.solution.length).toBe(free);
    for (let k = 1; k < free; k++)
      expect(
        Math.abs(b.solution[k][0] - b.solution[k - 1][0]) +
          Math.abs(b.solution[k][1] - b.solution[k - 1][1]),
      ).toBe(1);
    for (const [r, c, r2, c2] of b.walls)
      expect(Math.abs(at.get(`${r},${c}`)! - at.get(`${r2},${c2}`)!)).toBeGreaterThan(1);
    const order = b.points.map((q) => at.get(`${q.r},${q.c}`)!);
    expect(order).toEqual([...order].sort((x, y) => x - y));
    seen.add(JSON.stringify([b.size, b.points, b.walls, b.blocked]));
  }
  expect(seen.size).toBe(30);
}, 60_000);
