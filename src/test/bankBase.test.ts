import type { Bet } from "@/types/betting";
import {
  bankBase,
  bankModel,
  type Move,
} from "@/components/analytics/v4/analyticsV4Model";

const move = (o: Partial<Move>) =>
  ({
    id: "1",
    kind: "in",
    amount: 105,
    date: "2026-12-23",
    currency: "USD",
    ...o,
  }) as Move;
const win = {
  id: "b",
  match: "A vs B",
  betType: "Match Winner - A",
  odds: 1.5,
  amount: 850,
  originalAmount: 20.5,
  exchangeRate: 41.5,
  currency: "USD",
  result: "Win",
  profit: 10.25 * 41.5,
  date: "2026-12-23",
} as unknown as Bet;
const range = {
  from: new Date(2026, 11, 1).getTime(),
  to: new Date(2026, 11, 25).getTime(),
};

describe("bankBase", () => {
  it("does not count a $ deposit twice", () => {
    // the profile stored 25 + 105 = 130 and kept the move as well
    const { start, moves } = bankBase(130, [move({})], "USD");
    const m = bankModel([win], moves, start, "USD", range as never);
    expect(start).toBe(25);
    expect(m.moved).toBe(105);
    expect(m.current).toBeCloseTo(140.25);
  });
  it("adds ₴ moves on top: they are kept apart from the ₴ start", () => {
    const m = [move({ currency: "UAH", amount: 50 })];
    expect(bankBase(500, m, "UAH")).toEqual({ start: 500, moves: m });
  });
  it("trusts a $ bank entered by hand after the moves", () => {
    expect(bankBase(40, [move({})], "USD")).toEqual({ start: 40, moves: [] });
  });
});

describe("the deepest fall of the bank", () => {
  const at = (d: number, profit: number) =>
    ({
      ...win,
      id: `d${d}`,
      date: `2026-12-${String(d).padStart(2, "0")}`,
      result: profit > 0 ? "Win" : "Loss",
      profit: profit * 41.5,
    }) as unknown as Bet;
  const fall = (bets: Bet[], moves: Move[]) =>
    bankModel(bets, moves, 100, "USD", range as never).drawdown;

  it("a deposit does not win a loss back", () => {
    const m = [move({ date: "2026-12-11" })];
    const d = fall([at(10, -50)], m);
    expect(d).toMatchObject({ high: 100, low: 50, back: null });
    expect(d!.pct).toBeCloseTo(-50);
    // 50 $ won afterwards do
    expect(fall([at(10, -50), at(12, 50)], m)!.back).toBe(2);
  });
  it("a withdrawal is not a loss", () => {
    const out = [move({ kind: "out", amount: 60, date: "2026-12-11" })];
    expect(fall([], out)).toBeNull();
  });
});
