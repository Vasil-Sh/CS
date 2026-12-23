import type { Bet } from "@/types/betting";
import { mainCur } from "@/components/analytics/v4/analyticsV4Model";
import { historyPick } from "@/components/matches/v4/MatchesV4Parts";
import { curOf, money, profitOf } from "@/components/journal/v4/journalV4Model";

const day = (ago: number) =>
  new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
const bet = (o: Partial<Bet>): Bet =>
  ({
    id: Math.random().toString(),
    match: "NAVI vs G2",
    betType: "Match Winner - NAVI",
    odds: 1.5,
    amount: 100,
    date: day(2),
    result: "Win",
    profit: 50,
    ...o,
  }) as Bet;

describe("mainCur", () => {
  const usd = [1, 2, 3].map(() => bet({ currency: "USD", exchangeRate: 41 }));
  it("picks the currency with more settled records in the period", () => {
    // many old ₴ records do not outweigh the ones in the period
    const old = Array.from({ length: 9 }, () => bet({ date: day(200) }));
    expect(mainCur([...usd, ...old], { period: "90", game: "all" })).toBe(
      "USD",
    );
    expect(mainCur([...usd, ...old], { period: "all", game: "all" })).toBe(
      "UAH",
    );
  });
  it("ignores pending records and falls back to ₴", () => {
    expect(
      mainCur([bet({ currency: "USD", result: "Pending" })], {
        period: "90",
        game: "all",
      }),
    ).toBe("UAH");
  });
});

describe("history in match details", () => {
  it("shows a $ record in dollars, not the hryvnia amount with a $ sign", () => {
    const b = bet({ currency: "USD", exchangeRate: 41.5, profit: 237.8 });
    expect(money(profitOf(b)!, curOf(b), true)).toBe("+5,73 $");
  });
  it("names the pick in plain words", () => {
    expect(
      historyPick(bet({ betType: "Map3_MapWinner - Kalmychata" })),
    ).toMatch(/^Kalmychata — карта 3/);
  });
});
