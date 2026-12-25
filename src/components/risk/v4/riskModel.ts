// Ризиковані команди v4 — статуси, умови, теги, тимчасові статуси, статистика з журналу.
import { journalProfit } from "@/components/mybets/journalModel";
import type { Bet } from "@/types/betting";
import type { RiskyTeam as BaseTeam } from "@/data/riskyTeams";
import { teamNamesMatch } from "@/lib/riskyTeamsMatcher";

export type Level = "block" | "warn" | "remind" | "good";
export type When = "on" | "against" | "any";
export type CondKind = "market" | "odds" | "role" | "stage" | "tournament";
export interface Cond {
  kind: CondKind;
  /** market: text the bet type must contain («+1.5»); role: favorite|underdog;
   *  stage: group|playoff; tournament: text (LAN) */
  value: string;
  min?: number;
  max?: number;
}
export interface RiskStatus {
  name: string;
  desc: string;
  color: string;
  level: Level;
  when: When;
  conds: Cond[];
  custom: boolean;
}
export interface HistoryItem {
  at: string;
  from: string | null;
  to: string;
  reason?: string;
}
export interface Team extends BaseTeam {
  tags?: string[];
  /** ISO date: a temporary status ends that day */
  until?: string | null;
  /** status to fall back to when `until` passes */
  untilNext?: string | null;
  /** ISO: when the current status was set */
  since?: string | null;
  addedAt?: string | null;
  history?: HistoryItem[];
}

export const LEVEL: Record<
  Level,
  { label: string; icon: string; chip: string; effect: string }
> = {
  block: {
    label: "Блокує",
    icon: "⛔",
    chip: "Блокує",
    effect: "запис лише з підтвердженням",
  },
  warn: {
    label: "Попереджає",
    icon: "⚠",
    chip: "Попереджає",
    effect: "жовта перевірка",
  },
  remind: {
    label: "Нагадує",
    icon: "•",
    chip: "Нагадує",
    effect: "нагадати про форму й склад",
  },
  good: {
    label: "Позитивна",
    icon: "✓",
    chip: "Позитивна",
    effect: "без попереджень",
  },
};
export const LEVEL_HINT: Record<Level, string> = {
  block: "Червоне попередження й підтвердження перед ставкою",
  warn: "Жовта плашка з вашою нотаткою",
  remind: "Сіра позначка без попередження",
  good: "Зелена позначка — команді можна довіряти",
};
export const WHEN_LABEL: Record<When, string> = {
  on: "Ставлю на них",
  against: "Ставлю проти",
  any: "Будь-який матч",
};
const WHEN_TEXT: Record<When, string> = {
  on: "Коли ставите на них",
  against: "Коли ставите проти них",
  any: "Будь-який матч з ними",
};

export const COLORS = [
  "#ff6a4d",
  "#ff8a4d",
  "#f3d58a",
  "#3ddc84",
  "#2fb36a",
  "#4fd1c5",
  "#8fb0ff",
  "#b18cff",
  "#e59ad2",
  "#9aa0ad",
];

export const DEFAULT_STATUSES: RiskStatus[] = [
  {
    name: "Не ставити",
    desc: "Не розглядати для ставки",
    color: "#ff6a4d",
    level: "block",
    when: "on",
    conds: [],
    custom: false,
  },
  {
    name: "Обережно",
    desc: "Лише за чітким сценарієм",
    color: "#ff8a4d",
    level: "warn",
    when: "on",
    conds: [],
    custom: false,
  },
  {
    name: "Тільки +1.5",
    desc: "Ставити лише фору +1.5",
    color: "#f3d58a",
    level: "warn",
    when: "on",
    conds: [{ kind: "market", value: "+1.5" }],
    custom: true,
  },
  {
    name: "Тільки LAN",
    desc: "Онлайн-турніри — пропускати",
    color: "#e59ad2",
    level: "warn",
    when: "any",
    conds: [{ kind: "tournament", value: "LAN" }],
    custom: true,
  },
  {
    name: "Перевірити",
    desc: "Перевірити форму перед ставкою",
    color: "#9aa0ad",
    level: "remind",
    when: "any",
    conds: [],
    custom: false,
  },
  {
    name: "Надійні",
    desc: "Підтверджена динаміка",
    color: "#3ddc84",
    level: "good",
    when: "on",
    conds: [],
    custom: false,
  },
  {
    name: "Андердоги",
    desc: "Лише як андердог або тотал карт",
    color: "#8fb0ff",
    level: "good",
    when: "on",
    conds: [{ kind: "role", value: "underdog" }],
    custom: true,
  },
];
export const FALLBACK = "Перевірити";

/** Old 8-step scale → new statuses. */
const LEGACY: Record<string, string> = {
  БАН: "Не ставити",
  Ризиковані: "Обережно",
  Нестабільні: "Обережно",
  Обережно: "Обережно",
  "Під питанням": "Перевірити",
  Неоцінена: "Перевірити",
  Стабільні: "Надійні",
  Надійна: "Надійні",
};
export const migrateStatus = (
  s: string | undefined,
  statuses: RiskStatus[],
) => {
  if (s && statuses.some((x) => x.name === s)) return s;
  const m = s ? LEGACY[s] : undefined;
  if (m && statuses.some((x) => x.name === m)) return m;
  return statuses.some((x) => x.name === FALLBACK)
    ? FALLBACK
    : statuses[statuses.length - 1]?.name || FALLBACK;
};

export function condText(c: Cond): string {
  if (c.kind === "market")
    return `ринок лише «Фора ${c.value}»`.replace("Фора Фора", "Фора");
  if (c.kind === "odds")
    return c.min != null && c.max != null
      ? `коефіцієнт ${c.min}–${c.max}`
      : c.min != null
        ? `коефіцієнт від ${c.min}`
        : `коефіцієнт до ${c.max}`;
  if (c.kind === "role")
    return c.value === "favorite" ? "лише як фаворит" : "лише як андердог";
  if (c.kind === "stage")
    return c.value === "playoff" ? "лише плей-оф" : "лише групова стадія";
  return `турнір ${c.value}`;
}
/** Column subtitle: «Коли ставите на них · запис лише з підтвердженням», «Умова: …». */
export function statusLine(s: RiskStatus) {
  if (s.conds.length)
    return `Умова: ${s.conds.map(condText).join(", ")}${s.when === "any" ? " · будь-який матч з ними" : ""}`;
  return `${WHEN_TEXT[s.when]} · ${LEVEL[s.level].effect}`;
}

// ── Bets with a team ──
const splitMatch = (m: string) =>
  (m || "").split(/\s+(?:vs\.?|v|—|–|-)\s+/i).map((x) => x.trim());
/** NAVI in CS2 and NAVI in Dota 2 are two teams: a record counts for its own
 *  game only (one saved without a game — for both). */
export function involves(b: Bet, t: { name: string; game?: string }) {
  if (b.game && t.game && gameKey(b.game) !== gameKey(t.game)) return false;
  const sides = [b.team1, b.team2].filter(Boolean) as string[];
  const names = sides.length ? sides : splitMatch(b.match);
  return names.some((n) => teamNamesMatch(n, t.name));
}
/** Did the bet back this team (on) or the other side (against)? */
export function sideOf(b: Bet, t: { name: string }): "on" | "against" {
  const raw =
    b.selection || (b.betType || "").split(" - ").slice(1).join(" - ");
  const pick = raw
    .replace(/[+-]?\d+([.,]\d+)?/g, " ")
    .replace(/\(.*?\)/g, " ")
    .trim();
  if (!pick) return "against";
  return teamNamesMatch(pick, t.name) ||
    pick.toLowerCase().includes(t.name.trim().toLowerCase())
    ? "on"
    : "against";
}
const settled = (b: Bet) => b.result === "Win" || b.result === "Loss";
const profitOf = (b: Bet) => (settled(b) ? Number(b.profit) || 0 : 0);

export interface TeamStats {
  bets: Bet[];
  n: number;
  settled: number;
  wins: number;
  profit: number;
  /** the result in each record's own currency: $ records in dollars, ₴ in hryvnias */
  byCur: { UAH: number; USD: number; hasUSD: boolean; hasUAH: boolean };
  winrate: number | null;
  on: Bet[];
  onProfit: number;
  after: Bet[];
  afterWins: number;
  afterLosses: number;
  afterOn: number;
  last: ("W" | "L" | "P")[];
  lastAt: string | null;
}
/** «+12 $», «+847 ₴» or «+847 ₴ · +12 $» — never $ bets shown as hryvnias */
export function curSum(st: TeamStats): { text: string; sign: number } {
  const f = (v: number, u: string) =>
    `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(
      Math.round(v * (u === "$" ? 100 : 1)) / (u === "$" ? 100 : 1),
    ).toLocaleString("uk-UA")} ${u}`;
  const parts: string[] = [];
  if (st.byCur.hasUAH || !st.byCur.hasUSD) parts.push(f(st.byCur.UAH, "₴"));
  if (st.byCur.hasUSD) parts.push(f(st.byCur.USD, "$"));
  const sign = Math.sign(st.byCur.UAH || st.byCur.USD);
  return { text: parts.join(" · "), sign };
}

export function teamStats(t: Team, all: Bet[]): TeamStats {
  const bets = all
    .filter((b) => involves(b, t))
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const st = bets.filter(settled);
  const wins = st.filter((b) => b.result === "Win").length;
  const on = bets.filter((b) => sideOf(b, t) === "on");
  const since = t.since ? t.since.slice(0, 10) : null;
  const after = since ? bets.filter((b) => (b.date || "") >= since) : [];
  return {
    bets,
    n: bets.length,
    settled: st.length,
    wins,
    profit: st.reduce((s, b) => s + profitOf(b), 0),
    byCur: {
      UAH: st
        .filter((b) => b.currency !== "USD")
        .reduce((s, b) => s + profitOf(b), 0),
      USD: st
        .filter((b) => b.currency === "USD")
        .reduce((s, b) => s + (journalProfit(b) ?? 0), 0),
      hasUSD: st.some((b) => b.currency === "USD"),
      hasUAH: st.some((b) => b.currency !== "USD"),
    },
    winrate: st.length ? Math.round((wins / st.length) * 100) : null,
    on,
    onProfit: on.reduce((s, b) => s + profitOf(b), 0),
    after,
    afterWins: after.filter((b) => b.result === "Win").length,
    afterLosses: after.filter((b) => b.result === "Loss").length,
    afterOn: after.filter((b) => sideOf(b, t) === "on").length,
    last: bets
      .slice(-5)
      .map((b) => (b.result === "Win" ? "W" : b.result === "Loss" ? "L" : "P")),
    lastAt: bets.length ? bets[bets.length - 1].date || null : null,
  };
}

/** Does a bet break the status's conditions? "unknown" when we cannot tell (LAN, stage). */
export function checkBet(
  s: RiskStatus,
  b: Bet,
  t: { name: string },
): "ok" | "violate" | "unknown" | "na" {
  const side = sideOf(b, t);
  if (s.when !== "any" && s.when !== side) return "na";
  // Without conditions only «block» statuses forbid a bet; the others just remind.
  if (!s.conds.length) return s.level === "block" ? "violate" : "ok";
  let unknown = false;
  for (const c of s.conds) {
    if (c.kind === "market") {
      const txt = `${b.betType} ${b.selection || ""}`.replace(/\s/g, "");
      if (!txt.includes(c.value.replace(/\s/g, ""))) return "violate";
    } else if (c.kind === "odds") {
      const o = Number(b.odds) || 0;
      if ((c.min != null && o < c.min) || (c.max != null && o > c.max))
        return "violate";
    } else if (c.kind === "role") {
      const o = Number(b.odds) || 0;
      const under = side === "on" ? o >= 2 : o < 2;
      if ((c.value === "underdog") !== under) return "violate";
    } else if (c.kind === "tournament") {
      const tn = (b.tournament || "").toLowerCase();
      if (!tn) unknown = true;
      else if (!tn.includes(c.value.toLowerCase())) unknown = true;
    } else unknown = true;
  }
  return unknown ? "unknown" : "ok";
}

// ── Dates ──
const MONTHS = [
  "січ.",
  "лют.",
  "берез.",
  "квіт.",
  "трав.",
  "черв.",
  "лип.",
  "серп.",
  "верес.",
  "жовт.",
  "листоп.",
  "груд.",
];
export const dayMonth = (iso: string | null | undefined) => {
  if (!iso) return "";
  const d = new Date(iso.length <= 10 ? `${iso}T12:00:00` : iso);
  return Number.isNaN(d.getTime())
    ? ""
    : `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
export const todayIso = () => new Date().toISOString().slice(0, 10);
export const addDays = (n: number) =>
  new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

export const gameKey = (g: string) =>
  /дота|dota/i.test(g || "") ? "dota2" : "cs2";
export const gameLabel = (g: string) =>
  gameKey(g) === "dota2" ? "Dota 2" : "CS2";
export const teamKey = (t: { name: string; game: string }) =>
  `${gameKey(t.game)}:${t.name.trim().toLowerCase()}`;

export function initials(name: string) {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return (
    words.length > 1 ? words[0][0] + words[1][0] : (words[0] || "?").slice(0, 2)
  ).toUpperCase();
}
export const words = (n: number, one: string, few: string, many: string) => {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
};
export const teamWord = (n: number) => words(n, "команда", "команди", "команд");
export const betWord = (n: number) => words(n, "ставка", "ставки", "ставок");
const num = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 });
export const uah = (v: number) =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${num.format(Math.abs(Math.round(v)))} ₴`;

/** Current statuses from the device (the registry screen keeps them there). */
export function readRiskStatuses(): RiskStatus[] {
  try {
    const v = JSON.parse(localStorage.getItem("risk_statuses") || "null");
    if (Array.isArray(v) && v.length) return v as RiskStatus[];
  } catch {
    /* ignore */
  }
  return DEFAULT_STATUSES;
}
/** Level of a status by name; old names map to the new scale. */
/** The status's own colour (as set in «Ризики»), or null if unknown. */
export function colorOfStatus(name: string | undefined): string | null {
  const st = readRiskStatuses();
  const n = migrateStatus(name, st);
  return st.find((s) => s.name === n)?.color || null;
}

export function levelOfStatus(name: string | undefined): Level {
  const st = readRiskStatuses();
  const n = migrateStatus(name, st);
  return st.find((s) => s.name === n)?.level || "remind";
}
