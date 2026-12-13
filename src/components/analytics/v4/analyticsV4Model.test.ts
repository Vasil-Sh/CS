import { describe, expect, it } from "vitest";
import type { Bet } from "@/types/betting";
import {
  bankModel,
  buckets,
  cumulative,
  headline,
  niceTicks,
  totals,
} from "./analyticsV4Model";

const bet = (p: Partial<Bet>): Bet =>
  ({
    id: Math.random().toString(36),
    date: "2026-10-10T12:00:00",
    odds: 2,
    amount: 100,
    result: "Win",
    profit: 100,
    currency: "UAH",
    match: "A vs B",
    betType: "Переможець матчу - A",
    ...p,
  }) as Bet;

describe("analyticsV4Model", () => {
  it("adds up settled records", () => {
    const t = totals([
      bet({}),
      bet({ result: "Loss", profit: -100 }),
      bet({ odds: 1.5, profit: 50 }),
    ]);
    expect(t.n).toBe(3);
    expect(t.wins).toBe(2);
    expect(t.profit).toBe(50);
    expect(Math.round(t.roi!)).toBe(17);
  });

  it("puts records into odds ranges with the needed win share", () => {
    const bs = buckets([bet({ odds: 1.5 }), bet({ odds: 1.55 })], 1);
    const b = bs.find((x) => x.label === "1,40–1,60")!;
    expect(b.n).toBe(2);
    expect(b.winrate).toBe(100);
    expect(Math.round(b.need)).toBe(66);
  });

  it("keeps calendar days across the DST change", () => {
    const from = new Date(2026, 9, 20).getTime();
    const to = new Date(2026, 9, 30).getTime();
    const m = bankModel(
      [bet({ date: "2026-10-28T15:00:00", profit: 500 })],
      [],
      1000,
      "UAH",
      { from, to },
    );
    expect(m.points).toHaveLength(10);
    expect(m.points[m.points.length - 1].v).toBe(1500);
    expect(m.points[7].v).toBe(1000);
    expect(m.points[8].v).toBe(1500);
  });

  it("stops a running period at today", () => {
    const from = new Date(2026, 11, 1).getTime();
    const to = new Date(2027, 0, 1).getTime();
    const c = cumulative(
      [],
      { from, to },
      new Date(2026, 11, 13, 10).getTime(),
    );
    expect(c).toHaveLength(13);
  });

  it("names the strategy that cost the most", () => {
    const list = [
      ...Array.from({ length: 5 }, () =>
        bet({ strategy: "BO1", result: "Loss", profit: -100 }),
      ),
      bet({ strategy: "BO3", profit: 300 }),
    ];
    const h = headline(list)!;
    expect(h.name).toBe("BO1");
    expect(h.profit).toBe(-500);
    expect(h.without).toBe(300);
  });

  it("makes round axis ticks", () => {
    expect(niceTicks(-180, 2100, 3)).toEqual([0, 1000, 2000]);
  });
});
