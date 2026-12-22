import { describe, expect, it } from "vitest";
import type { Goal } from "@/hooks/useGoals";
import type { Bet } from "@/types/betting";
import { discipline } from "./goalsModel";

const now = new Date().toISOString();
const goal = (p: object) =>
  ({
    id: "g1",
    name: "Ladder",
    type: "ladder",
    status: "active",
    createdAt: now,
    betsPerDay: 1,
    ...p,
  }) as unknown as Goal;
const bet = (id: number, goalId: unknown) =>
  ({
    id,
    goalId,
    date: now,
    odds: 1.5,
    amount: 10,
    result: "Win",
    match: "A vs B",
    betType: "Match Winner - A",
  }) as unknown as Bet;
const badDays = (g: Goal, bets: Bet[]) =>
  discipline([g], bets).days.filter((d) => d.state === "bad").length;

describe("discipline finds a record's goal whatever its id looks like", () => {
  it("numeric id: does not crash, counts the daily limit", () => {
    expect(badDays(goal({ id: 7 }), [bet(1, 7), bet(2, 7)])).toBe(1);
    expect(badDays(goal({ id: 7 }), [bet(1, "7"), bet(2, 7)])).toBe(1);
  });
  it("id with the separator inside", () => {
    expect(badDays(goal({ id: "a|b" }), [bet(1, "a|b"), bet(2, "a|b")])).toBe(
      1,
    );
  });
  it("records linked by the backend id share the limit with local ones", () => {
    const g = goal({ _backendId: "srv-9" });
    expect(badDays(g, [bet(1, "srv-9"), bet(2, "g1")])).toBe(1);
  });
  it("a record of a deleted goal is skipped", () => {
    expect(badDays(goal({}), [bet(1, "gone"), bet(2, "gone")])).toBe(0);
  });
});
