import { describe, expect, it } from "vitest";
import type { Goal } from "@/hooks/useGoals";
import type { Bet } from "@/types/betting";
import {
  cardVm,
  discipline,
  ladderVm,
  of100,
  sortCards,
} from "@/components/goals/v4/goalsModel";

const day = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
};
const stakes = [500, 675, 911, 1230, 1661, 2242, 3027, 4087, 5517, 7448];
const ladder: Goal = {
  id: "l",
  name: "Прогресія 500 → 10 000 ₴",
  type: "ladder",
  status: "active",
  createdAt: day(9),
  startAmount: 500,
  targetLadderAmount: 10000,
  minOdds: 1.3,
  maxOdds: 1.5,
  avgOdds: 1.35,
  currentStep: 2,
  totalSteps: 10,
  currentBank: 911,
  ladderMode: "strict",
  betsPerDay: 2,
  steps: stakes.map((a, i) => ({
    step: i + 1,
    startAmount: a,
    status: i < 2 ? "completed" : i === 2 ? "current" : "locked",
  })),
};
const bet = (p: Partial<Bet>): Bet => ({
  match: "A vs B",
  team1: "A",
  team2: "B",
  betType: "Match Winner - A",
  selection: "A",
  odds: 1.4,
  amount: 100,
  date: day(1),
  result: "Win",
  profit: 40,
  goalId: "l",
  ...p,
});

describe("goals v4 model", () => {
  it("builds the ladder: bars, milestones and the chance", () => {
    const l = ladderVm(ladder, []);
    expect(l.bars).toHaveLength(10);
    expect(l.bars[2].state).toBe("cur");
    expect(l.stake).toBe(911);
    expect(l.mult).toBeCloseTo(1.82, 2);
    // ×2 is passed on the step that reaches 1 000 ₴, the target is the last one
    expect(l.milestones[0]).toMatchObject({ label: "×2", step: 3, next: true });
    expect(l.milestones.at(-1)).toMatchObject({ target: true, step: 10 });
    expect(l.chance).toBeGreaterThan(0);
    expect(l.chance).toBeLessThan(0.1);
    expect(of100(0.004)).toBe("<1");
    expect(of100(0.06)).toBe("≈6");
  });

  it("counts deviations: over the daily limit and out of the odds range", () => {
    const bets = [
      bet({ id: "1" }),
      bet({ id: "2" }),
      bet({ id: "3" }), // the third bet of the day — over the limit of 2
      bet({ id: "4", date: day(3), odds: 2.4 }), // above 1,50
    ];
    const d = discipline([ladder], bets);
    expect(d.devs).toBe(2);
    expect(d.activeDays).toBe(2);
    expect(d.days).toHaveLength(14);
    expect(d.days.filter((x) => x.state === "bad")).toHaveLength(2);
    expect(d.perGoal.get("l")).toBe(2);
    expect(d.rules.find((r) => r.key === "limit")?.ok).toBe(1);
  });

  it("puts the primary goal first and paused ones last", () => {
    const a = { ...ladder, id: "a", isPrimary: false, paused: true };
    const b = { ...ladder, id: "b", isPrimary: true };
    const c = { ...ladder, id: "c" };
    const list = sortCards(
      [a, c, b].map((g) => cardVm(g, [], 0)),
      "main",
    ).map((x) => x.goal.id);
    expect(list).toEqual(["b", "c", "a"]);
  });
});
