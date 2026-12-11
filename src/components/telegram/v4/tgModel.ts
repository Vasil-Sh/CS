// Telegram v4 — групи, довіра, джерело запису і статистика груп
// (макети «Telegram v4 · канали проти власного аналізу», «Мобільна · Telegram v4»).
import type { Bet } from "@/types/betting";
import { UserDataService } from "@/lib/userDataService";

export interface TgGroup {
  id: string;
  name: string;
  link: string;
  hasChannel: boolean;
  comment: string;
  game?: string;
  createdAt: string;
  _backendId?: string;
}

export type Trust = "trust" | "careful" | "skip";
export type GameKey = "cs2" | "dota2";

export const TRUST_LABEL: Record<Trust, string> = {
  trust: "Довіряю",
  careful: "Обережно",
  skip: "Не беру",
};

const TRUST_KEY = "tg_trust";
const SOURCES_KEY = "bet_sources";

/** «@handle» або "" з посилання t.me/… */
export function handleOf(link: string): string {
  const m = (link || "").match(
    /(?:https?:\/\/)?(?:t\.me|telegram\.me)\/(?:s\/)?([a-zA-Z][\w]{3,})\/?(?:[?#].*)?$/,
  );
  return m ? m[1] : "";
}
/** Приватне запрошення t.me/+AbC… або t.me/joinchat/… */
export const isInvite = (link: string) =>
  /t\.me\/(\+|joinchat\/)/i.test(link || "");

export function gamesOf(g: TgGroup): GameKey[] {
  const out = new Set<GameKey>();
  for (const part of (g.game || "").split(",")) {
    const v = part.trim().toLowerCase();
    if (/cs\s?2|counter/.test(v)) out.add("cs2");
    if (/dota/.test(v)) out.add("dota2");
  }
  return [...out];
}
export const GAME_LABEL: Record<GameKey, string> = {
  cs2: "CS2",
  dota2: "Dota 2",
};

export function initials(name: string) {
  const words = (name || "?")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "?";
  return (
    words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)
  ).toUpperCase();
}
const TONES = [
  "#2aa3e0",
  "#7b5cf0",
  "#e5533f",
  "#ff8a6a",
  "#3ddc84",
  "#f3a83a",
];
export const toneOf = (name: string) =>
  TONES[
    [...(name || "")].reduce((s, c) => s + c.charCodeAt(0), 0) % TONES.length
  ];

// ── Довіра (локально + у налаштуваннях акаунта) ──
export function readTrust(user: string): Record<string, Trust> {
  return (
    UserDataService.getUserData<Record<string, Trust>>(user, TRUST_KEY, {}) ||
    {}
  );
}
export function writeTrust(user: string, map: Record<string, Trust>) {
  UserDataService.setUserDataSync(user, TRUST_KEY, map);
  UserDataService.saveUserPrefs({ preferences: { tgTrust: map } }).catch(
    () => {},
  );
}

// ── Джерело запису: id запису → id групи ──
export function readSources(user: string): Record<string, string> {
  return (
    UserDataService.getUserData<Record<string, string>>(
      user,
      SOURCES_KEY,
      {},
    ) || {}
  );
}
export function setBetSource(user: string, betId: string, groupId: string) {
  const map = { ...readSources(user), [betId]: groupId };
  UserDataService.setUserDataSync(user, SOURCES_KEY, map);
  UserDataService.saveUserPrefs({ preferences: { betSources: map } }).catch(
    () => {},
  );
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event("mq-sources"));
}

// ── Статистика ──
const isSettled = (b: Bet) => b.result === "Win" || b.result === "Loss";
const stakeOf = (b: Bet) => Number(b.amount) || 0;
const profitOf = (b: Bet) => (isSettled(b) ? Number(b.profit) || 0 : 0);
const dayOf = (b: Bet) => (b.date || b.createdAt || "").slice(0, 10);

export type Reliability = "none" | "low" | "early" | "solid";
export const reliability = (settled: number): Reliability =>
  settled === 0
    ? "none"
    : settled < 20
      ? "low"
      : settled < 50
        ? "early"
        : "solid";
export const RELIABILITY_LABEL: Record<Reliability, string> = {
  none: "немає записів",
  low: "мало даних",
  early: "попередньо",
  solid: "надійно",
};

export interface SetStats {
  records: number;
  settled: number;
  wins: number;
  losses: number;
  pending: number;
  stake: number;
  profit: number;
  roi: number | null;
  winrate: number | null;
  /** беззбитковий вінрейт за середнім коефіцієнтом */
  breakeven: number | null;
  drawdown: number;
  last5: ("W" | "L" | "P")[];
  /** ROI по днях (накопичено) — для лінії */
  curve: number[];
  markets: { label: string; settled: number; roi: number }[];
}

function marketOf(b: Bet) {
  const t = (b.betType || "").replace(/^(Ординар|Експрес)\s*[·:-]?\s*/i, "");
  if (/експрес/i.test(b.betType || "")) return "Експрес";
  if (/тотал/i.test(t)) return "Тотал карт";
  if (/фора|гандикап/i.test(t)) return "Фора";
  if (/перемог|п1|п2|winner/i.test(t)) return "П1 / перемога";
  return t.split(/\s[-–]\s/)[0].trim() || "Інше";
}

export function statsOf(bets: Bet[]): SetStats {
  const sorted = [...bets].sort((a, b) => dayOf(a).localeCompare(dayOf(b)));
  const settled = sorted.filter(isSettled);
  const wins = settled.filter((b) => b.result === "Win").length;
  const stake = settled.reduce((s, b) => s + stakeOf(b), 0);
  const profit = settled.reduce((s, b) => s + profitOf(b), 0);
  const odds = settled.map((b) => Number(b.odds) || 0).filter((o) => o > 1);
  let run = 0;
  let peak = 0;
  let dd = 0;
  let st = 0;
  const curve: number[] = [];
  for (const b of settled) {
    run += profitOf(b);
    st += stakeOf(b);
    peak = Math.max(peak, run);
    dd = Math.min(dd, run - peak);
    curve.push(st > 0 ? (run / st) * 100 : 0);
  }
  const byMarket = new Map<
    string,
    { n: number; stake: number; profit: number }
  >();
  for (const b of settled) {
    const k = marketOf(b);
    const m = byMarket.get(k) || { n: 0, stake: 0, profit: 0 };
    m.n += 1;
    m.stake += stakeOf(b);
    m.profit += profitOf(b);
    byMarket.set(k, m);
  }
  return {
    records: bets.length,
    settled: settled.length,
    wins,
    losses: settled.length - wins,
    pending: bets.length - settled.length,
    stake,
    profit,
    roi: stake > 0 ? (profit / stake) * 100 : null,
    winrate: settled.length ? (wins / settled.length) * 100 : null,
    breakeven: odds.length
      ? (odds.reduce((s, o) => s + 1 / o, 0) / odds.length) * 100
      : null,
    drawdown: Math.round(dd),
    last5: sorted
      .slice(-5)
      .map((b) => (b.result === "Win" ? "W" : b.result === "Loss" ? "L" : "P")),
    curve,
    markets: [...byMarket.entries()]
      .map(([label, m]) => ({
        label,
        settled: m.n,
        roi: m.stake > 0 ? (m.profit / m.stake) * 100 : 0,
      }))
      .sort((a, b) => b.settled - a.settled)
      .slice(0, 4),
  };
}

export const pct = (v: number | null, digits = 0) =>
  v == null
    ? "—"
    : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(digits)}%`;
const num = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 });
export const uah = (v: number) =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${num.format(Math.abs(Math.round(v)))} ₴`;
export const plainUah = (v: number) => `${num.format(Math.round(v))} ₴`;
export const words = (n: number, one: string, few: string, many: string) => {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
};
export const recWord = (n: number) => words(n, "запис", "записи", "записів");
