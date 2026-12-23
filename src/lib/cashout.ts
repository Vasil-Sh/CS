import { api } from "@/lib/apiClient";
import { UserDataService } from "@/lib/userDataService";
import { CASHOUT_MARK } from "@/components/mybets/journalModel";
import type { Bet } from "@/types/betting";

/** What a cash-out changes in the record. */
export interface CashoutPatch {
  result: "Win" | "Loss";
  profit: number;
  originalProfit: number;
  roi: number;
  notes: string;
}

/** Fired after a cash-out so goals (ladders) recount right away. */
export const GOALS_RECALC_EVENT = "mq:goals-recalc";

/**
 * Close a pending record early (cash-out at the bookmaker).
 * `returned` is what came back, in the record's own currency.
 * The record becomes a win (came back more than the stake) or a loss (less),
 * with the real profit, and its notes get a «Кешаут: …» line.
 */
export async function cashOutBet(
  username: string,
  bet: Bet,
  returned: number,
): Promise<CashoutPatch> {
  const usd = bet.currency === "USD";
  const rate = Number(bet.exchangeRate) || 0;
  const stake = usd
    ? Number(bet.originalAmount) || (rate ? Number(bet.amount) / rate : 0)
    : Number(bet.amount) || 0;
  const originalProfit = Math.round((returned - stake) * 100) / 100;
  const profit =
    usd && rate
      ? Math.round(originalProfit * rate * 100) / 100
      : originalProfit;
  const result: "Win" | "Loss" = originalProfit >= 0 ? "Win" : "Loss";
  const roi = Number(bet.amount) ? (profit / Number(bet.amount)) * 100 : 0;
  const line = `${CASHOUT_MARK} ${returned} ${usd ? "$" : "₴"}`;
  const notes = bet.notes ? `${bet.notes}\n${line}` : line;

  await api.patch(`/bets/${bet.id}`, { result, profit, roi, notes });
  const local = UserDataService.getUserData<Bet[]>(username, "mybets_data", []);
  UserDataService.setUserDataSync(
    username,
    "mybets_data",
    local.map((b) =>
      String(b.id) === String(bet.id)
        ? { ...b, result, profit, originalProfit, roi, notes }
        : b,
    ),
  );
  window.dispatchEvent(new Event(GOALS_RECALC_EVENT));
  return { result, profit, originalProfit, roi, notes };
}

/** The sum typed into the cash-out field; null when it is empty or not a sum. */
export function parseReturned(text: string): number | null {
  const t = text.replace(/\s/g, "").replace(",", ".");
  if (!t) return null;
  const v = Number(t);
  return Number.isFinite(v) && v >= 0 ? v : null;
}

/** Notes without the «Кешаут: …» line — for a record that is open again. */
export function withoutCashout(notes: string): string {
  return notes
    .split("\n")
    .filter((l) => !l.startsWith(CASHOUT_MARK))
    .join("\n");
}
