import {
  curOf,
  profitOf,
  settled,
  type Cur,
} from "@/components/journal/v4/journalV4Model";
import type { Bet } from "@/types/betting";

const MONTH = 30 * 86_400_000;
const when = (b: Bet) =>
  new Date(b.createdAt || b.date || "").getTime() ||
  new Date(b.date || "").getTime() ||
  0;

/** The bank used most: more records in the last 30 days, then over all time. */
export function activeCur(bets: Bet[], now = Date.now()): "UAH" | "USD" {
  const usd = bets.filter((b) => b.currency === "USD");
  const uah = bets.filter((b) => b.currency !== "USD");
  const recent = (l: Bet[]) => l.filter((b) => now - when(b) <= MONTH).length;
  const d = recent(usd) - recent(uah) || usd.length - uah.length;
  return d > 0 ? "USD" : "UAH";
}

/** Is the account on Pro now? The owner/admin has everything open too. */
export function isPro(username: string, now = Date.now()): boolean {
  try {
    if (localStorage.getItem("userRole") === "admin") return true;
    const s = JSON.parse(localStorage.getItem("subscription") || "null") as {
      username?: string;
      plan?: string | null;
      endDate?: string | null;
    } | null;
    if (s?.plan !== "pro") return false;
    if (s.username && s.username.toLowerCase() !== username.toLowerCase())
      return false;
    const end = s.endDate
      ? new Date(`${s.endDate.slice(0, 10)}T23:59:59`).getTime()
      : NaN;
    return !Number.isFinite(end) || end >= now;
  } catch {
    return false;
  }
}

/** The profit of settled records by currency, the one with more records first.
 *  Never empty: with no settled records it is 0 in the currency of the rest. */
export function sumsOf(bets: Bet[]): { cur: Cur; sum: number }[] {
  const done = bets.filter(settled);
  const by = (["USD", "UAH"] as const)
    .map((cur) => {
      const own = done.filter((b) => curOf(b) === cur);
      return {
        cur,
        n: own.length,
        sum: own.reduce((a, b) => a + (profitOf(b) ?? 0), 0),
      };
    })
    .filter((x) => x.n)
    .sort((a, b) => b.n - a.n);
  if (!by.length) return [{ cur: activeCur(bets), sum: 0 }];
  return by.map(({ cur, sum }) => ({ cur, sum }));
}
