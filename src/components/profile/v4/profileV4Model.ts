// ═══════════════════════════════════════════
// Profile v4 — pure calculations for the profile screen
// (bank over time, money movements, discipline, loss limits)
// ═══════════════════════════════════════════

import type { Bet } from "@/types/betting";
import type { CS2Strategy } from "@/types/strategy";
import { UserDataService } from "@/lib/userDataService";
import {
  csvCell,
  journalAmount,
  journalExpress,
  journalMarket,
  journalProfit,
  journalSelection,
  journalStatus,
} from "@/components/mybets/journalModel";

/** A note that money was put into / taken out of the user's own bookmaker. */
export interface BankMovement {
  id: string;
  kind: "in" | "out";
  amount: number;
  /** yyyy-mm-dd */
  date: string;
  note?: string;
  /** "USD" — рух на доларовому рахунку (змінює банк у $, не гривневий) */
  currency?: "UAH" | "USD";
}

export type StakeMode = "fixed" | "percent" | "kelly";

export interface ProfilePrefs {
  dailyLossLimit: number | null;
  weeklyLossLimit: number | null;
  stakeMode: StakeMode;
  fixedStake: number;
  stakePercent: number;
  /** epoch ms — «Додати запис» is off until then */
  recordPauseUntil: number | null;
  recordPauseHours: number | null;
  timeReminder: boolean;
  timezone: string;
  mainCurrency: "UAH" | "USD";
  publicProfile: boolean;
  publicShowAmounts: boolean;
  publicPendingAfterFinish: boolean;
  publicDefaultGame: "all" | "CS2" | "Dota 2";
  /** 3 розділи нижньої панелі на телефоні («Меню» і «+» завжди на місці) */
  navBar: string[] | null;
  /** off: the username is blurred in the menu and on the own public page */
  showUsername: boolean;
  /** «Пауза після 3 програшів» з Профілю, коли в основній стратегії її не задано */
  tiltPause: boolean;
}

export const DEFAULT_PREFS: ProfilePrefs = {
  dailyLossLimit: null,
  weeklyLossLimit: null,
  stakeMode: "percent",
  fixedStake: 200,
  stakePercent: 2,
  recordPauseUntil: null,
  recordPauseHours: null,
  timeReminder: false,
  timezone: "Europe/Kyiv",
  mainCurrency: "UAH",
  publicProfile: false,
  publicShowAmounts: false,
  publicPendingAfterFinish: true,
  publicDefaultGame: "all",
  navBar: null,
  showUsername: true,
  tiltPause: false,
};

export const PREFS_KEY = "profile_prefs";
export const MOVEMENTS_KEY = "bank_movements";

export function readPrefs(username: string): ProfilePrefs {
  const stored = UserDataService.getUserData<Partial<ProfilePrefs> | null>(
    username,
    PREFS_KEY,
    null,
  );
  return { ...DEFAULT_PREFS, ...(stored || {}) };
}

/** Active «Пауза від записів», or null. Read by the betting form. */
export function activeRecordPause(username: string, now = Date.now()) {
  const until = readPrefs(username).recordPauseUntil;
  return until && until > now ? until : null;
}

const DAY = 86_400_000;

export const isUah = (bet: Bet) => bet.currency !== "USD";
export const betDay = (bet: Bet) =>
  (bet.date || bet.createdAt || "").slice(0, 10);
const stakeOf = (bet: Bet) => Number(bet.amount) || 0;
const profitOf = (bet: Bet) =>
  bet.result === "Pending" ? 0 : Number(bet.profit) || 0;

export const signedMovement = (m: BankMovement) =>
  m.currency === "USD" ? 0 : m.kind === "in" ? m.amount : -m.amount;
export const movementsTotal = (list: BankMovement[]) =>
  list.reduce((sum, m) => sum + signedMovement(m), 0);

/** Stakes of records still waiting for a result («у грі»). */
export const inPlay = (bets: Bet[]) =>
  bets
    .filter((b) => isUah(b) && b.result === "Pending")
    .reduce((s, b) => s + stakeOf(b), 0);

/** Profit over everything that is settled, and ROI over the turnover. */
export function profitStats(bets: Bet[]) {
  const settled = bets.filter((b) => isUah(b) && b.result !== "Pending");
  const profit = settled.reduce((s, b) => s + profitOf(b), 0);
  const turnover = settled.reduce((s, b) => s + stakeOf(b), 0);
  return {
    profit,
    turnover,
    roi: turnover > 0 ? (profit / turnover) * 100 : 0,
    settled: settled.length,
  };
}

export interface BankPoint {
  day: string;
  bank: number;
  kind: "start" | "move" | "bet" | "now";
  label?: string;
}

/**
 * Bank at the end of each day that had a settled record or a money movement.
 * Keeps the start, the last 6 days and «зараз» so the chart stays short.
 */
export function bankSeries(
  startBank: number,
  startDay: string,
  bets: Bet[],
  moves: BankMovement[],
  today: string,
  maxPoints = 8,
): BankPoint[] {
  const delta = new Map<string, { v: number; move: number }>();
  const add = (day: string, v: number, move = 0) => {
    const d = delta.get(day) || { v: 0, move: 0 };
    d.v += v;
    d.move += move;
    delta.set(day, d);
  };
  bets
    .filter((b) => isUah(b) && b.result !== "Pending" && betDay(b))
    .forEach((b) => add(betDay(b), profitOf(b)));
  moves
    .filter((m) => m.currency !== "USD")
    .forEach((m) => add(m.date, signedMovement(m), signedMovement(m)));
  const days = [...delta.keys()].sort();
  let bank = startBank;
  const points: BankPoint[] = [];
  days.forEach((day) => {
    const d = delta.get(day)!;
    bank += d.v;
    points.push({
      day,
      bank,
      kind: d.move ? "move" : "bet",
      label: d.move ? movementLabel(d.move) : undefined,
    });
  });
  const tail = points.slice(-(maxPoints - 2));
  const start: BankPoint = {
    day: startDay || points[0]?.day || today,
    bank: startBank,
    kind: "start",
  };
  const now: BankPoint = { day: today, bank, kind: "now" };
  if (tail.length && tail[tail.length - 1].day === today) tail.pop();
  // Same day as the start: one bar is enough (the next bar carries the change).
  if (tail.length > 1 && tail[0].day === start.day && tail[0].kind === "bet")
    tail.shift();
  // Нічого ще не змінилось і старт сьогодні — один стовпчик, а не два однакові.
  if (!tail.length && start.day === today && start.bank === now.bank)
    return [now];
  return [start, ...tail, now];
}

const movementLabel = (v: number) =>
  (v > 0 ? "поклав +" : "зняв −") + formatNumber(Math.abs(v));

export function formatNumber(v: number, digits = 0) {
  return new Intl.NumberFormat("uk-UA", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(v);
}
export const money = (v: number, currency: "UAH" | "USD" = "UAH") =>
  `${v < 0 ? "−" : ""}${formatNumber(Math.abs(Math.round(v)))} ${currency === "USD" ? "$" : "₴"}`;
export const signedMoney = (v: number, currency: "UAH" | "USD" = "UAH") =>
  (v > 0 ? "+" : "") + money(v, currency);
export const shortDay = (day: string) =>
  /^\d{4}-\d{2}-\d{2}/.test(day)
    ? `${day.slice(8, 10)}.${day.slice(5, 7)}`
    : day;
export const percent = (v: number, digits = 1) =>
  `${v < 0 ? "−" : ""}${formatNumber(Math.abs(v), digits)}%`;

export interface DisciplineMark {
  key: string;
  state: "ok" | "stake" | "odds";
  day: string;
  amount: number;
  odds: number;
  share: number;
  profit: number;
}

/** Odds range of the primary strategy, if it controls odds. */
export function strategyOdds(strategy: CS2Strategy | null) {
  if (!strategy) return null;
  const c = strategy.oddsControl;
  const min = c?.enabled ? c.minOdds : strategy.minOdds;
  const max = c?.enabled ? c.maxOdds : strategy.maxOdds;
  if (min == null && max == null) return null;
  return { min: min ?? 1, max: max ?? Infinity };
}

/**
 * Last 30 days of records checked against the max stake (% of the bank at
 * that time) and the primary strategy's odds range.
 */
export function discipline(
  bets: Bet[],
  series: (day: string) => number,
  maxStakePercent: number,
  strategy: CS2Strategy | null,
  today: string,
  limit = 12,
) {
  const from = new Date(Date.parse(today) - 30 * DAY)
    .toISOString()
    .slice(0, 10);
  const range = strategyOdds(strategy);
  const recent = bets
    .filter((b) => isUah(b) && betDay(b) >= from && betDay(b) <= today)
    .sort((a, b) => betDay(a).localeCompare(betDay(b)));
  const marks: DisciplineMark[] = recent.map((b, i) => {
    const bank = series(betDay(b));
    const share = bank > 0 ? (stakeOf(b) / bank) * 100 : 0;
    const overStake = bank > 0 && share > maxStakePercent + 0.05;
    const outOdds =
      !journalExpress(b) &&
      !!range &&
      (b.odds < range.min || b.odds > range.max);
    return {
      key: b.id || `${betDay(b)}-${i}`,
      state: overStake ? "stake" : outOdds ? "odds" : "ok",
      day: betDay(b),
      amount: stakeOf(b),
      odds: Number(b.odds) || 0,
      share,
      profit: profitOf(b),
    };
  });
  const broken = marks.filter((m) => m.state !== "ok");
  const profit = marks.reduce((s, m) => s + m.profit, 0);
  return {
    total: marks.length,
    ok: marks.length - broken.length,
    broken,
    shown: marks.slice(-limit),
    profitWithoutBroken: profit - broken.reduce((s, m) => s + m.profit, 0),
  };
}

/** Bank at the end of a given day (for discipline shares). */
export function bankAt(startBank: number, bets: Bet[], moves: BankMovement[]) {
  return (day: string) =>
    startBank +
    bets
      .filter((b) => isUah(b) && b.result !== "Pending" && betDay(b) < day)
      .reduce((s, b) => s + profitOf(b), 0) +
    moves
      .filter((m) => m.date <= day)
      .reduce((s, m) => s + signedMovement(m), 0);
}

/** Local «YYYY-MM-DD» of an ISO time, or "". */
const localDay = (iso?: string) => {
  const t = new Date(iso || "").getTime();
  if (!Number.isFinite(t)) return "";
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
/** The day a loss counts on: when the record was made, if that came before
 *  the match (a record for tomorrow's match lost today counts today). */
const lossDay = (b: Bet) => {
  const made = localDay(b.createdAt);
  const day = betDay(b);
  return made && (!day || made < day) ? made : day;
};

/** Losses of settled records today and since Monday. Wins don't refill. */
export function losses(bets: Bet[], today: string) {
  const d = new Date(`${today}T12:00:00`);
  const monday = new Date(d.getTime() - ((d.getDay() + 6) % 7) * DAY)
    .toISOString()
    .slice(0, 10);
  const lost = (from: string) =>
    bets
      .filter(
        (b) =>
          isUah(b) &&
          b.result === "Loss" &&
          lossDay(b) >= from &&
          lossDay(b) <= today,
      )
      .reduce((s, b) => s + Math.abs(Number(b.profit) || stakeOf(b)), 0);
  return { today: lost(today), week: lost(monday) };
}

export function recordsToday(bets: Bet[], today: string) {
  return bets.filter((b) => betDay(b) === today).length;
}

export function defaultStake(
  prefs: ProfilePrefs,
  bank: number,
  maxStakePercent: number,
) {
  if (prefs.stakeMode === "fixed") return prefs.fixedStake;
  if (prefs.stakeMode === "percent")
    return Math.round((bank * prefs.stakePercent) / 100);
  // Half Kelly needs odds and a win chance per record; cap it at the max stake.
  return Math.round((bank * maxStakePercent) / 2 / 100);
}

export function journalCsv(bets: Bet[]) {
  const rows = [
    [
      "Дата",
      "Матч",
      "Ринок",
      "Вибір",
      "Сума",
      "Валюта",
      "Коефіцієнт",
      "Профіт",
      "Статус",
    ],
    ...bets.map((b) => [
      b.date,
      b.match,
      journalExpress(b) ? "Експрес" : journalMarket(b),
      journalSelection(b),
      journalAmount(b),
      b.currency || "UAH",
      b.odds,
      journalProfit(b),
      journalStatus(b),
    ]),
  ];
  return "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n");
}

export const todayIso = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};

/** Що сталося за день — для шторки стовпчика «Банк у часі». */
export function dayDetails(bets: Bet[], moves: BankMovement[], day: string) {
  const own = bets.filter((b) => isUah(b) && betDay(b) === day);
  const settled = own.filter((b) => b.result !== "Pending");
  return {
    profit: settled.reduce((s, b) => s + profitOf(b), 0),
    records: own.length,
    wins: settled.filter((b) => b.result === "Win").length,
    losses: settled.filter((b) => b.result === "Loss").length,
    pending: own.length - settled.length,
    moves: moves.filter((m) => m.currency !== "USD" && m.date === day),
  };
}
export type DayDetails = ReturnType<typeof dayDetails>;
