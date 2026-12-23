import { describe, expect, it } from "vitest";
import { computeLadderProgress, type Goal } from "./useGoals";

type Bets = Parameters<typeof computeLadderProgress>[1];

const plan = (start: number, n: number) =>
  Array.from({ length: n }, (_, i) => ({
    step: i + 1,
    startAmount: Math.round(start * 1.3 ** i * 100) / 100,
    minPlannedAmount: Math.round(start * 1.3 ** (i + 1) * 100) / 100,
    maxPlannedAmount: Math.round(start * 1.3 ** i * 2 * 100) / 100,
    status: i === 0 ? "current" : "locked",
  }));
const goal = {
  id: "g1",
  name: "100 → 10 000",
  type: "ladder",
  status: "active",
  currency: "USD",
  startAmount: 100,
  targetLadderAmount: 10000,
  minOdds: 1.3,
  maxOdds: 2,
  currentStep: 0,
  steps: plan(100, 18),
} as unknown as Goal;
const win = (o: object) =>
  ({
    id: "b1",
    match: "Fire Flux Esports vs Natus Vincere Junior",
    betType: "Match Winner - Fire Flux Esports",
    odds: 1.42,
    amount: 90 * 41.5,
    originalAmount: 90,
    exchangeRate: 41.5,
    currency: "USD",
    result: "Win",
    profit: 37.8 * 41.5,
    date: "2026-12-23T12:00:00.000Z",
    createdAt: "2026-12-23T10:16:00.000Z",
    ...o,
  }) as unknown as Bets[number];

describe("a ladder counts only the records linked to it", () => {
  it("ignores a win without a goal, even with a close stake and odds", () => {
    for (const goalId of [undefined, "", "other"]) {
      const g = computeLadderProgress(goal, [win({ goalId })]);
      expect(g.currentStep).toBe(0);
      expect(g.currentBank).toBe(100);
      expect(g.steps?.[0].status).toBe("current");
    }
  });
  it("counts the same record once it is linked", () => {
    const g = computeLadderProgress(goal, [win({ goalId: "g1" })]);
    expect(g.currentStep).toBe(1);
    expect(g.currentBank).toBe(127.8);
  });
  it("repairs a ladder saved with a step from a record without a goal", () => {
    const saved = {
      ...computeLadderProgress(goal, [win({ goalId: "g1" })]),
      status: "active",
    } as Goal;
    const g = computeLadderProgress(saved, [win({})]);
    expect(g.currentStep).toBe(0);
    expect(g.currentBank).toBe(100);
    expect(g.steps?.[0]).toMatchObject({ startAmount: 100, status: "current" });
    expect(g.steps?.[0].pick).toBeUndefined();
    expect(g.steps?.[1].startAmount).toBe(130);
    expect(g.steps).toHaveLength(g.totalSteps || 0);
  });
});
