import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/userDataService", () => ({
  UserDataService: { getUserData: vi.fn(() => null) },
}));

import type { Bet } from "@/types/betting";
import {
  bankAt,
  bankSeries,
  defaultStake,
  DEFAULT_PREFS,
  discipline,
  inPlay,
  losses,
  movementsTotal,
  profitStats,
  type BankMovement,
} from "./profileV4Model";

const bet = (p: Partial<Bet>): Bet => ({
  match: "A vs B",
  betType: "П1",
  odds: 1.8,
  amount: 100,
  date: "2026-11-02",
  result: "Win",
  profit: 80,
  currency: "UAH",
  ...p,
});

const moves: BankMovement[] = [
  { id: "1", kind: "in", amount: 2000, date: "2026-11-03" },
  { id: "2", kind: "out", amount: 500, date: "2026-11-05" },
];

describe("profile v4 model", () => {
  it("sums movements, pending stakes and settled profit over turnover", () => {
    const bets = [
      bet({ profit: 80 }),
      bet({ result: "Loss", profit: -100, amount: 100 }),
      bet({ result: "Pending", profit: 0, amount: 250 }),
      bet({ currency: "USD", result: "Pending", amount: 999 }),
    ];
    expect(movementsTotal(moves)).toBe(1500);
    expect(inPlay(bets)).toBe(250);
    const s = profitStats(bets);
    expect(s.profit).toBe(-20);
    expect(s.turnover).toBe(200);
    expect(s.roi).toBe(-10);
  });

  it("builds the bank series with start, movement and now bars", () => {
    const bets = [
      bet({ date: "2026-11-02", profit: 80 }),
      bet({ date: "2026-11-04", result: "Loss", profit: -100 }),
    ];
    const series = bankSeries(1000, "2026-11-01", bets, moves, "2026-11-08");
    expect(series[0]).toMatchObject({ kind: "start", bank: 1000 });
    expect(series.find((p) => p.day === "2026-11-03")).toMatchObject({
      kind: "move",
      bank: 3080,
    });
    expect(series[series.length - 1]).toMatchObject({
      kind: "now",
      bank: 2480,
    });
  });

  it("flags stakes over the max share and odds outside the strategy", () => {
    const bets = [
      bet({ id: "a", date: "2026-11-02", amount: 100 }),
      bet({
        id: "b",
        date: "2026-11-03",
        amount: 300,
        result: "Loss",
        profit: -300,
      }),
      bet({
        id: "c",
        date: "2026-11-04",
        amount: 50,
        odds: 2.4,
        result: "Loss",
        profit: -50,
      }),
    ];
    const at = bankAt(2000, bets, []);
    const strategy = {
      name: "S",
      description: "",
      riskLevel: "Low" as const,
      expectedROI: 0,
      oddsControl: {
        enabled: true,
        minOdds: 1.3,
        maxOdds: 1.8,
        actionMode: "warning" as const,
      },
    };
    const d = discipline(bets, at, 5, strategy, "2026-11-08");
    expect(d.total).toBe(3);
    expect(d.ok).toBe(1);
    expect(d.broken.map((m) => m.state)).toEqual(["stake", "odds"]);
    expect(d.profitWithoutBroken).toBe(80);
  });

  it("counts losses today and since Monday", () => {
    const bets = [
      bet({ date: "2026-12-08", result: "Loss", profit: -200 }),
      bet({ date: "2026-12-07", result: "Loss", profit: -100 }),
      bet({ date: "2026-12-06", result: "Loss", profit: -400 }),
      bet({ date: "2026-12-08", result: "Win", profit: 300 }),
    ];
    // 2026-12-08 is a Tuesday: the week started on Monday 07.12
    expect(losses(bets, "2026-12-08")).toEqual({ today: 200, week: 300 });
  });

  it("counts a loss on a record made today for tomorrow's match", () => {
    const bets = [
      bet({
        date: "2026-12-09T08:30:00",
        createdAt: new Date(2026, 11, 8, 23, 20).toISOString(),
        result: "Loss",
        profit: -500,
      }),
    ];
    expect(losses(bets, "2026-12-08")).toEqual({ today: 500, week: 500 });
  });

  it("computes the default stake for each mode", () => {
    expect(
      defaultStake(
        { ...DEFAULT_PREFS, stakeMode: "fixed", fixedStake: 150 },
        10000,
        5,
      ),
    ).toBe(150);
    expect(
      defaultStake(
        { ...DEFAULT_PREFS, stakeMode: "percent", stakePercent: 2 },
        10000,
        5,
      ),
    ).toBe(200);
    expect(
      defaultStake({ ...DEFAULT_PREFS, stakeMode: "kelly" }, 10000, 5),
    ).toBe(250);
  });
});
