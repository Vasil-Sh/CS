import { describe, expect, it } from "vitest";
import { ladderLevels } from "./goalsModel";

const ladder = (start: number, target: number, n: number) =>
  Array.from({ length: n }, (_, i) => ({
    to: start * (target / start) ** ((i + 1) / n),
  }));

describe("ladderLevels", () => {
  it("gives round sums for 100 → 10 000 in 18 steps", () => {
    expect(ladderLevels(ladder(100, 10000, 18)).map((v) => v.value)).toEqual([
      5000, 2000,
    ]);
  });
  it("puts each line inside the chart, apart from each other", () => {
    for (const [a, b, n] of [
      [10, 1000, 10],
      [50, 300, 5],
      [200, 100000, 30],
      [100, 150, 4],
    ]) {
      const l = ladderLevels(ladder(a, b, n));
      expect(l.length).toBeLessThanOrEqual(2);
      l.forEach((v) => {
        expect(v.at).toBeGreaterThanOrEqual(0.6);
        expect(v.at).toBeLessThanOrEqual(0.88);
      });
      if (l.length === 2)
        expect(l[0].at - l[1].at).toBeGreaterThanOrEqual(0.13);
    }
  });
  it("draws nothing for very short ladders", () => {
    expect(ladderLevels(ladder(100, 300, 3))).toEqual([]);
  });
});
