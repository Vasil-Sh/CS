// «Матчі» v4 — розрахунки для списку (MtDark / MtMobile).
import type { Match } from "@/hooks/useMatches";
import type { Bet } from "@/types/betting";
import { readRiskStatuses } from "@/components/risk/v4/riskModel";
import { teamNamesMatch } from "@/lib/riskyTeamsMatcher";

export type Game = "all" | "CS2" | "Dota2";
export type Fmt = "Bo1" | "Bo2" | "Bo3" | "Bo5";
export type Sort = "time" | "odds" | "mine";
export interface Filters {
  game: Game;
  fmts: Fmt[];
  tours: string[];
  mine: boolean;
  tg: boolean;
  hideBan: boolean;
  sort: Sort;
}
export const NO_FILTERS: Filters = {
  game: "all",
  fmts: [],
  tours: [],
  mine: false,
  tg: false,
  hideBan: false,
  sort: "time",
};
export const filterCount = (f: Filters) =>
  (f.game !== "all" ? 1 : 0) +
  (f.fmts.length ? 1 : 0) +
  (f.tours.length ? 1 : 0) +
  (f.mine ? 1 : 0) +
  (f.tg ? 1 : 0) +
  (f.hideBan ? 1 : 0) +
  (f.sort !== "time" ? 1 : 0);

/* ── дати ── */
export const DAY = 86_400_000;
export const dayKey = (t: number | string | Date) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const MON_GEN = [
  "січня",
  "лютого",
  "березня",
  "квітня",
  "травня",
  "червня",
  "липня",
  "серпня",
  "вересня",
  "жовтня",
  "листопада",
  "грудня",
];
const MON_S = [
  "січ.",
  "лют.",
  "бер.",
  "квіт.",
  "трав.",
  "черв.",
  "лип.",
  "серп.",
  "вер.",
  "жовт.",
  "лист.",
  "груд.",
];
const WD = ["Нд", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
export const dayLong = (t: number) => {
  const d = new Date(t);
  return `${d.getDate()} ${MON_GEN[d.getMonth()]}`;
};
export const dayShort = (t: number) => {
  const d = new Date(t);
  return `${d.getDate()} ${MON_S[d.getMonth()]}`;
};
export const hhmm = (t: number) => {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
export const tsOf = (m: Match) => {
  const t = new Date(m.date).getTime();
  return Number.isFinite(t) ? t : 0;
};
/** Chips: today, tomorrow and the next three days. */
export function dayChips(now = Date.now()) {
  const d0 = new Date(now);
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i);
    const t = d.getTime();
    return {
      key: dayKey(t),
      t,
      top: i === 0 ? "Сьогодні" : i === 1 ? "Завтра" : WD[d.getDay()],
      sub: i < 2 ? dayShort(t) : String(d.getDate()),
    };
  });
}
/** «через 50 хв», «через 2 год 20 хв», «через 1 д». */
export function countdown(t: number, now = Date.now()) {
  const m = Math.round((t - now) / 60000);
  if (m <= 0) return "зараз";
  if (m < 60) return `через ${m} хв`;
  const h = Math.floor(m / 60);
  if (h >= 24) return `через ${Math.floor(h / 24)} д`;
  return `через ${h} год${m % 60 ? ` ${m % 60} хв` : ""}`;
}
export const clock = (t: number, now = Date.now()) => {
  const s = Math.max(0, Math.round((t - now) / 1000));
  const h = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h
    ? `${h}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`
    : `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
};

/* ── позначки з «Ризиків» ── */
export interface Mark {
  team: string;
  status: string;
  color: string;
  level: "block" | "warn" | "remind" | "good";
  notes: string;
}
export function markOf(
  info: { status: string; notes: string } | null,
  team: string,
): Mark | null {
  if (!info || !info.status) return null;
  const st = readRiskStatuses().find(
    (s) => s.name.toLowerCase() === info.status.toLowerCase(),
  );
  const l = info.status.toLowerCase();
  const level =
    st?.level ||
    (/бан|не ставити/.test(l)
      ? "block"
      : /обережно|ризик|нестаб|лише|тільки/.test(l)
        ? "warn"
        : /надійн|стабіл/.test(l)
          ? "good"
          : "remind");
  const color =
    st?.color ||
    (level === "block"
      ? "#ff6a4d"
      : level === "warn"
        ? "#f3d58a"
        : level === "good"
          ? "#3ddc84"
          : "#9aa0ad");
  return {
    team,
    status: info.status,
    color,
    level,
    notes: info.notes || "",
  };
}

/* ── рух коефіцієнтів (знімки на цьому пристрої) ── */
const ODDS_KEY = "mt_odds_v1";
type Snap = {
  a: number;
  b: number;
  t: number;
  a0: number;
  b0: number;
  t0: number;
};
let oddsCache: Record<string, Snap> | null = null;
const readOdds = () => {
  if (oddsCache) return oddsCache;
  try {
    oddsCache = JSON.parse(localStorage.getItem(ODDS_KEY) || "{}");
  } catch {
    oddsCache = {};
  }
  return oddsCache!;
};
/** Remember the odds; keep the first value of the last day for arrows. */
export function trackOdds(list: Match[], now = Date.now()) {
  const s = readOdds();
  let changed = false;
  list.forEach((m) => {
    const a = m.odds.team1;
    const b = m.odds.team2;
    if (!(a > 1 && b > 1)) return;
    const cur = s[m.id];
    if (!cur || now - cur.t0 > 2 * DAY) {
      s[m.id] = { a, b, t: now, a0: a, b0: b, t0: now };
      changed = true;
    } else if (cur.a !== a || cur.b !== b) {
      s[m.id] = { ...cur, a, b, t: now };
      changed = true;
    }
  });
  // forget matches older than 3 days
  Object.keys(s).forEach((k) => {
    if (now - s[k].t > 3 * DAY) {
      delete s[k];
      changed = true;
    }
  });
  if (changed)
    try {
      localStorage.setItem(ODDS_KEY, JSON.stringify(s));
    } catch {
      /* full */
    }
}
/** −1 down, 1 up, 0 same/unknown — for each side. */
export function oddsMove(m: Match): [number, number, Snap | null] {
  const s = readOdds()[m.id];
  if (!s) return [0, 0, null];
  const d = (x: number, y: number) =>
    Math.abs(x - y) < 0.005 ? 0 : x > y ? 1 : -1;
  return [d(m.odds.team1, s.a0), d(m.odds.team2, s.b0), s];
}

/* ── закріплені ── */
const PIN_KEY = "mt_pins_v1";
export function readPins(user: string): string[] {
  try {
    const v = JSON.parse(
      localStorage.getItem(`user_${user}_${PIN_KEY}`) || "[]",
    );
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
export function writePins(user: string, ids: string[]) {
  try {
    localStorage.setItem(`user_${user}_${PIN_KEY}`, JSON.stringify(ids));
  } catch {
    /* full */
  }
}

/* ── записи журналу й прогнози Telegram для матчу ── */
const sidesOf = (d: { match?: unknown; team1?: unknown; team2?: unknown }) => {
  const t = [d.team1, d.team2]
    .filter((x) => x != null && x !== "")
    .map((x) => String(x));
  return t.length === 2
    ? t
    : String(d.match || "")
        .split(/\s+(?:vs\.?|—|-|–)\s+/i)
        .map((x) => x.trim())
        .filter(Boolean);
};
const safeMatch = (a: unknown, b: unknown) => {
  const x = typeof a === "string" ? a : a == null ? "" : String(a);
  const y = typeof b === "string" ? b : b == null ? "" : String(b);
  return !!x && !!y && teamNamesMatch(x, y);
};
const sameMatch = (names: string[], m: Match) =>
  names.some((n) => safeMatch(n, m.team1)) &&
  names.some((n) => safeMatch(n, m.team2));
export function recordsFor(m: Match, bets: Bet[]) {
  return bets.filter((b) => sameMatch(sidesOf(b), m));
}
export interface TgPick {
  group: string;
  pick: string;
  odds: number | null;
}
export function tgFor(
  m: Match,
  tg: { betData?: Record<string, unknown> }[],
): TgPick[] {
  return tg
    .map((x) => x.betData || {})
    .filter((d) => sameMatch(sidesOf(d), m))
    .map((d) => ({
      group: String(d.source || d.group || d.channel || "Telegram"),
      pick: String(d.prediction || d.selection || d.betType || ""),
      odds: Number(d.odds) || null,
    }));
}

/* ── групи списку ── */
export interface Groups {
  pinned: Match[];
  live: Match[];
  day: Match[];
  next: Match[];
  done: Match[];
}
export function groupMatches(
  list: Match[],
  day: string,
  pins: string[],
  now = Date.now(),
): Groups {
  const today = dayKey(now);
  const isLive = (m: Match) => m.matchStatus === "live";
  const isDone = (m: Match) =>
    m.matchStatus === "finished" ||
    m.matchStatus === "cancelled" ||
    m.matchStatus === "postponed";
  const pinned = list.filter(
    (m) => pins.includes(m.id) && !isDone(m) && !isLive(m),
  );
  const rest = list.filter((m) => !pins.includes(m.id) || isLive(m));
  const live = day === today ? rest.filter(isLive) : [];
  const onDay = rest.filter(
    (m) => !isLive(m) && !isDone(m) && dayKey(tsOf(m)) === day,
  );
  const nextKey = dayKey(new Date(day).getTime() + DAY + 3600_000);
  const next = rest.filter(
    (m) => !isLive(m) && !isDone(m) && dayKey(tsOf(m)) === nextKey,
  );
  const done = list.filter((m) => isDone(m) && dayKey(tsOf(m)) === day);
  return { pinned, live, day: onDay, next, done };
}

export const matchesW = (n: number) => {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return "матч";
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return "матчі";
  return "матчів";
};
export const o2 = (n: number | null | undefined) =>
  n && n > 1 ? n.toFixed(2).replace(".", ",") : "—";
export function initials(name: string) {
  const w = (name || "?")
    .replace(/^team\s+/i, "")
    .split(/\s+/)
    .filter(Boolean);
  return (
    w.length > 1 ? w[0][0] + w[1][0] : (w[0] || "?").slice(0, 2)
  ).toUpperCase();
}
/** Short team name for tight places: «NAVI», «EF». */
export function shortName(name: string) {
  const map: Record<string, string> = {
    "natus vincere": "NAVI",
    "eternal fire": "EF",
    "team spirit": "Spirit",
    "virtus pro": "VP",
    "virtus.pro": "VP",
  };
  return map[name.toLowerCase()] || name;
}
