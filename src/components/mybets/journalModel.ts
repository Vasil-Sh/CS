import type { Bet } from "@/types/betting";
import { getBetTypeLabel } from "@/lib/displayHelpers";

export const journalKey = (bet: Bet) =>
  bet.id ||
  [bet.date, bet.match, bet.amount, bet.odds, bet.createdAt].join("|");
export const journalExpress = (bet: Bet) =>
  /Експрес/i.test(bet.betType) || /\dx/i.test(bet.format || "");
export const journalSelection = (bet: Bet) =>
  bet.selection || bet.betType.split(" - ").slice(1).join(" - ") || "—";
export const journalMarket = (bet: Bet) =>
  getBetTypeLabel(bet.betType.split(" - ")[0], bet.format);
export const journalStatus = (bet: Bet) =>
  ({ Win: "Виграш", Loss: "Програш", Pending: "Очікує" })[bet.result] ||
  bet.result;
export function journalAmount(bet: Bet): number | null {
  if (bet.originalAmount != null) return Number(bet.originalAmount);
  if (bet.currency !== "USD") return Number(bet.amount);
  return Number(bet.exchangeRate) > 0
    ? Number(bet.amount) / Number(bet.exchangeRate)
    : null;
}
export function journalProfit(bet: Bet): number | null {
  if (bet.result === "Pending") return null;
  if (bet.currency === "USD") {
    if (bet.profit != null && Number(bet.exchangeRate) > 0)
      return Number(bet.profit) / Number(bet.exchangeRate);
    return bet.originalProfit != null ? Number(bet.originalProfit) : null;
  }
  return bet.profit != null
    ? Number(bet.profit)
    : bet.originalProfit != null
      ? Number(bet.originalProfit)
      : null;
}
export const journalMoney = (
  value: number | null,
  currency?: string,
  signed = false,
) =>
  value == null || !Number.isFinite(value)
    ? "—"
    : (signed && value > 0 ? "+" : "") +
      new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2 }).format(
        value,
      ) +
      (currency === "USD" ? " $" : " ₴");
export function journalDate(raw: string) {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return { day: raw, time: "" };
  return {
    day: date.toLocaleDateString("uk-UA"),
    time: /T\d{2}:\d{2}/.test(raw)
      ? date.toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" })
      : "",
  };
}
export function csvCell(value: unknown) {
  const text = String(value ?? "");
  return (
    '"' +
    (/^[=+@\-\t\r]/.test(text) ? "'" : "") +
    text.replace(/"/g, '""') +
    '"'
  );
}

/** The stake in a given currency: a $ record keeps its own dollars, a ₴ record its hryvnias. */
export function betAmountIn(bet: Bet, cur: "USD" | "UAH"): number {
  const rate = Number(bet.exchangeRate) || 0;
  if (cur === "USD") {
    if (bet.currency === "USD") return journalAmount(bet) ?? 0;
    return rate > 0 ? Number(bet.amount) / rate : Number(bet.amount) || 0;
  }
  // ₴: a $ record's `amount` is already converted to hryvnias
  return Number(bet.amount) || 0;
}
/** Profit in a given currency (null while pending). */
export function betProfitIn(bet: Bet, cur: "USD" | "UAH"): number | null {
  if (bet.result === "Pending") return null;
  if (cur === "USD" && bet.currency === "USD") return journalProfit(bet);
  const p = Number(bet.profit);
  if (!Number.isFinite(p)) return null;
  const rate = Number(bet.exchangeRate) || 0;
  return cur === "USD" && rate > 0 ? p / rate : p;
}

/** A record closed early at the bookmaker (cash-out): marked in its notes. */
export const CASHOUT_MARK = "Кешаут:";
export function isCashout(bet: Bet): boolean {
  return String(bet.notes || "").includes(CASHOUT_MARK);
}
