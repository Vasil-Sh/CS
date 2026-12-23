import type { Bet } from "@/types/betting";
import { marketShort, summary } from "@/components/journal/v4/journalV4Model";
import { forecast } from "@/components/journal/v4/shareCanvas";
import { activeCur, isPro } from "@/components/shell/account";

const bet = (o: Partial<Bet>): Bet =>
  ({
    id: Math.random().toString(),
    match: "Inner Circle x Insanity vs MODUS",
    team1: "Inner Circle x Insanity",
    team2: "MODUS",
    betType: "Match Winner - MODUS",
    odds: 1.7,
    amount: 100,
    currency: "UAH",
    date: "2026-12-22",
    createdAt: "2026-12-22T10:00:00.000Z",
    result: "Win",
    profit: 70,
    ...o,
  }) as Bet;

describe("a bet on a map winner", () => {
  const map = bet({ betType: "Map1_MapWinner - MODUS" });
  it("says which map on the share card", () => {
    expect(forecast(map)).toBe("MODUS — перемога на карті 1");
    expect(forecast(bet({}))).toBe("MODUS — перемога");
  });
  it("shows the map and the team in the market cell", () => {
    expect(marketShort(map)).toBe("Карта 1 · MODUS");
    expect(marketShort(bet({}))).toBe("П2 · MODUS");
  });
});

describe("streak", () => {
  it("orders records of one day by when they were added", () => {
    // newest first, as the journal keeps them; the loss came after two wins
    const bets = [
      bet({ date: "2026-12-23", createdAt: "2026-12-23T13:54:00.000Z" }),
      bet({ date: "2026-12-23", createdAt: "2026-12-23T10:16:00.000Z" }),
      bet({ result: "Loss", profit: -100, createdAt: "2026-12-22T21:16:00Z" }),
      bet({ createdAt: "2026-12-22T18:00:00.000Z" }),
      bet({ createdAt: "2026-12-22T15:00:00.000Z" }),
    ];
    const s = summary(bets, "UAH");
    expect(s.streak).toEqual({ n: 2, win: true });
    expect(s.form.map((x) => x.profit)).toEqual([70, 70, -100, 70, 70]);
  });
});

describe("menu", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  it("opens on the bank with more records in the last month", () => {
    const old = Array.from({ length: 9 }, () =>
      bet({ createdAt: "2026-06-01T10:00:00.000Z", date: "2026-06-01" }),
    );
    expect(activeCur([...old, bet({ currency: "USD" })], now)).toBe("USD");
    expect(activeCur(old, now)).toBe("UAH");
    expect(activeCur([], now)).toBe("UAH");
  });
  it("shows PRO only for a Pro plan that has not ended", () => {
    const set = (o: object) =>
      localStorage.setItem("subscription", JSON.stringify(o));
    localStorage.setItem("userRole", "user");
    set({ username: "gus", plan: "pro", endDate: "2026-12-23" });
    expect(isPro("Gus", now)).toBe(true);
    expect(isPro("other", now)).toBe(false);
    set({ username: "gus", plan: "pro", endDate: "2026-12-01" });
    expect(isPro("gus", now)).toBe(false);
    set({ username: "gus", plan: "basic" });
    expect(isPro("gus", now)).toBe(false);
    localStorage.clear();
  });
});
