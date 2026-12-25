import type { Bet } from "@/types/betting";
import { headStats } from "@/components/addbet/v4/addV4Model";
import { teamStats } from "@/components/risk/v4/riskModel";

const bet = (o: Partial<Bet>) =>
  ({
    id: Math.random().toString(),
    match: "NAVI vs G2",
    team1: "Natus Vincere",
    team2: "G2",
    betType: "Match Winner - Natus Vincere",
    odds: 1.5,
    amount: 400,
    originalAmount: 10,
    exchangeRate: 40,
    currency: "USD",
    date: new Date().toISOString(),
    result: "Win",
    profit: 200,
    game: "CS2",
    ...o,
  }) as Bet;

it("counts a record only for the team of its game", () => {
  const n = (game: string, bets: Bet[]) =>
    teamStats({ name: "Natus Vincere", game } as never, bets).n;
  expect(n("CS", [bet({})])).toBe(1);
  expect(n("Дота", [bet({})])).toBe(0);
  expect(n("Дота", [bet({ game: "Dota2" })])).toBe(1);
  expect(n("Дота", [bet({ game: undefined })])).toBe(1);
});

it("keeps the 30-day figures of $ and ₴ apart", () => {
  const bets = [
    bet({}),
    bet({ result: "Pending", profit: undefined }),
    bet({ currency: "UAH", amount: 100, profit: 50 }),
  ];
  expect(headStats(bets, null, Date.now(), "USD")).toMatchObject({
    month: 5,
    pending: 10,
  });
  expect(headStats(bets, null, Date.now(), "UAH")).toMatchObject({
    month: 50,
    pending: 0,
  });
});
