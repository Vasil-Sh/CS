import type { Bet } from "@/types/betting";
import { sumsOf } from "@/components/strategy/v4/stratModel";

const bet = (o: Partial<Bet>) =>
  ({
    match: "A vs B",
    betType: "Match Winner - A",
    odds: 1.5,
    amount: 415,
    originalAmount: 10,
    exchangeRate: 41.5,
    currency: "USD",
    date: "2026-12-25",
    result: "Win",
    profit: 207.5,
    ...o,
  }) as Bet;
const uah = bet({ currency: "UAH", amount: 300, result: "Loss", profit: -300 });

it("sums strategy records in their own currency", () => {
  expect(sumsOf([bet({}), bet({})])).toEqual([{ cur: "USD", sum: 10 }]);
  expect(sumsOf([uah, bet({}), bet({})])).toEqual([
    { cur: "USD", sum: 10 },
    { cur: "UAH", sum: -300 },
  ]);
  expect(sumsOf([bet({ result: "Pending", profit: undefined })])).toEqual([
    { cur: "USD", sum: 0 },
  ]);
  expect(sumsOf([])).toEqual([{ cur: "UAH", sum: 0 }]);
});
