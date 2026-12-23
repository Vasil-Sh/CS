import type { Bet } from "@/types/betting";
import { parseReturned, withoutCashout } from "@/lib/cashout";
import { cashedOut, payoutOf } from "@/components/journal/v4/journalV4Model";

const bet = (o: Partial<Bet>) =>
  ({
    id: "1",
    match: "A vs B",
    betType: "Match Winner - A",
    odds: 5,
    amount: 500,
    currency: "UAH",
    date: "2026-12-23",
    result: "Pending",
    ...o,
  }) as Bet;

describe("cash-out from the record details", () => {
  it("does not take an empty field for a zero return", () => {
    expect(parseReturned("")).toBeNull();
    expect(parseReturned("  ")).toBeNull();
    expect(parseReturned("abc")).toBeNull();
    expect(parseReturned("-5")).toBeNull();
    expect(parseReturned("0")).toBe(0);
    expect(parseReturned("1 250,5")).toBe(1250.5);
  });
  it("shows what came back as the payout, not the full win", () => {
    const notes = "Кешаут: 420 ₴";
    expect(payoutOf(bet({}))).toBe(2500);
    expect(payoutOf(bet({ result: "Win", profit: 2000 }))).toBe(2500);
    expect(payoutOf(bet({ result: "Loss", profit: -500 }))).toBe(0);
    expect(payoutOf(bet({ result: "Loss", profit: -80, notes }))).toBe(420);
    expect(payoutOf(bet({ result: "Win", profit: 300, notes }))).toBe(800);
  });
  it("drops only the cash-out line when the record is open again", () => {
    expect(withoutCashout("моя нотатка\nКешаут: 420 ₴")).toBe("моя нотатка");
    expect(withoutCashout("Кешаут: 420 ₴")).toBe("");
  });
});

describe("the look of a cashed-out record", () => {
  it("is a cash-out only while the record is closed", () => {
    const notes = "Кешаут: 200 ₴";
    expect(cashedOut(bet({ result: "Loss", profit: -300, notes }))).toBe(true);
    expect(cashedOut(bet({ result: "Win", profit: 300, notes }))).toBe(true);
    expect(cashedOut(bet({ result: "Pending", notes }))).toBe(false);
    expect(cashedOut(bet({ result: "Loss", profit: -500 }))).toBe(false);
  });
});
