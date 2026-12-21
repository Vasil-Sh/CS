import { describe, expect, it } from "vitest";
import { computeLadderProgress, type Goal } from "./useGoals";

const steps = Array.from({ length: 18 }, (_, i) => ({
  step: i + 1,
  startAmount: Math.round(10 * 1.3 ** i * 100) / 100,
  status: (i ? "locked" : "current") as "locked" | "current",
}));
const goal = {
  id: "g",
  name: "L",
  type: "ladder",
  currency: "USD",
  startAmount: 10,
  targetLadderAmount: 1000,
  minOdds: 1.3,
  maxOdds: 2,
  ladderMode: "strict",
  steps,
  status: "active",
} as unknown as Goal;
const bet = (o: Record<string, unknown>) =>
  ({
    goalId: "g",
    currency: "USD",
    exchangeRate: 41.5,
    odds: 1.5,
    notes: "",
    betType: "Match Winner - A",
    match: "A vs B",
    ...o,
  }) as never;

describe("ladder cash-out", () => {
  it("wins move the ladder on", () => {
    const g = computeLadderProgress(goal, [
      bet({
        id: 1,
        date: "2026-12-01",
        originalAmount: 10,
        amount: 415,
        result: "Win",
      }),
      bet({
        id: 2,
        date: "2026-12-02",
        originalAmount: 15,
        amount: 622.5,
        result: "Win",
      }),
    ]);
    expect(g.currentStep).toBe(2);
    expect(g.currentBank).toBe(22.5);
  });

  it("a cash-out below the stake goes back to the step that money buys, not a failure", () => {
    const g = computeLadderProgress(goal, [
      bet({
        id: 1,
        date: "2026-12-01",
        originalAmount: 10,
        amount: 415,
        result: "Win",
      }),
      bet({
        id: 2,
        date: "2026-12-02",
        originalAmount: 15,
        amount: 622.5,
        result: "Win",
      }),
      // 22.5 at stake, only 12 came back
      bet({
        id: 3,
        date: "2026-12-03",
        originalAmount: 22.5,
        amount: 933.75,
        result: "Loss",
        profit: -435.75,
        originalProfit: -10.5,
        notes: "Кешаут: 12 $",
      }),
    ]);
    expect(g.status).toBe("active");
    expect(g.currentBank).toBe(12);
    // 12 $ is below the 15 $ of step 2 — back to step 1, now with 12 $
    expect(g.currentStep).toBe(0);
    expect(g.steps?.[0].startAmount).toBe(12);
    expect(g.steps?.[0].afterCashout).toBe(true);
  });

  it("a plain loss ends a strict ladder", () => {
    const g = computeLadderProgress(goal, [
      bet({
        id: 1,
        date: "2026-12-01",
        originalAmount: 10,
        amount: 415,
        result: "Loss",
      }),
    ]);
    expect(g.status).toBe("failed");
  });
});
