// Журнал v4 — розрахунки для макетів JournalWide / JournalMobile.
import type { Bet } from "@/types/betting";
import {
  isCashout,
  journalAmount,
  journalExpress,
  journalKey,
  journalMarket,
  journalProfit,
  journalSelection,
} from "@/components/mybets/journalModel";

export type Cur = "UAH" | "USD";
export const curOf = (b: Bet): Cur => (b.currency === "USD" ? "USD" : "UAH");
export const sym = (c: Cur) => (c === "USD" ? "$" : "₴");

const nf0 = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2 });
/** «2 712 ₴», «−150 $», «+90 ₴». */
export function money(n: number, c: Cur, signed = false) {
  const abs = Math.abs(n);
  const s = (abs >= 100 || Number.isInteger(abs) ? nf0 : nf2).format(abs);
  const sign = n < 0 ? "−" : signed && n > 0 ? "+" : "";
  return `${sign}${s} ${sym(c)}`;
}
export const odds2 = (n: number) =>
  Number.isFinite(n) && n > 0 ? n.toFixed(2).replace(".", ",") : "—";
export const pct = (n: number) => `${Math.round(n)}%`;

export const keyOf = (b: Bet) => String(journalKey(b));
export const isExpress = journalExpress;
export const amountOf = (b: Bet) => journalAmount(b) ?? (Number(b.amount) || 0);
export const profitOf = (b: Bet) => journalProfit(b);
export const pickOf = (b: Bet) => journalSelection(b);
export const marketOf = (b: Bet) => journalMarket(b);
export const settled = (b: Bet) => b.result === "Win" || b.result === "Loss";

export function tsOf(b: Bet): number {
  const t = new Date(b.date).getTime();
  if (Number.isFinite(t)) return t;
  const c = new Date(b.createdAt || "").getTime();
  return Number.isFinite(c) ? c : 0;
}
export function createdOf(b: Bet): number {
  const c = new Date(b.createdAt || "").getTime();
  return Number.isFinite(c) ? c : tsOf(b);
}
/**
 * Oldest first. Most records keep only a day, so records of one day go by when
 * they were added — otherwise «Форма» and the streak mix them up.
 */
export const byOld = (a: Bet, b: Bet) =>
  tsOf(a) - tsOf(b) || createdOf(a) - createdOf(b);
export const ddmm = (t: number) => {
  const d = new Date(t);
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`;
};
export const hhmm = (t: number) =>
  new Date(t).toLocaleTimeString("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
  });
/** Did the raw date carry a time? «2026-11-07» has none. */
export const hasTime = (b: Bet) => /T\d{2}:\d{2}/.test(b.date);

/** «сьогодні 19:00», «завтра 17:00», «04.11». */
export function whenOf(b: Bet, now = Date.now()): string {
  const t = tsOf(b);
  const d = new Date(t);
  const day = (x: Date) =>
    new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(new Date(now))) / 864e5);
  const time = hasTime(b) ? ` ${hhmm(t)}` : "";
  if (diff === 0) return `сьогодні${time}`;
  if (diff === 1) return `завтра${time}`;
  if (diff === -1) return `вчора${time}`;
  return `${ddmm(t)}${time}`;
}

export function teamsOf(b: Bet): [string, string] {
  if (b.team1 && b.team2 && !isExpress(b)) return [b.team1, b.team2];
  const m = (b.match || "").split(/\s+vs\.?\s+/i);
  return [m[0] || b.match || "—", m[1] || ""];
}
export const matchTitle = (b: Bet) => {
  if (isExpress(b)) return `Експрес · ${eventsN(b)} ${eventsW(eventsN(b))}`;
  const [a, c] = teamsOf(b);
  return c ? `${a} vs ${c}` : a;
};
export function eventsN(b: Bet): number {
  const m =
    /Експрес\s+(\d+)x/i.exec(b.betType) || /(\d+)x/.exec(b.format || "");
  return m ? Number(m[1]) : 2;
}
export const eventsW = (n: number) => plural(n, "подія", "події", "подій");

export function plural(n: number, a: string, b: string, c: string) {
  const m10 = n % 10,
    m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return a;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return b;
  return c;
}
export const recW = (n: number) => plural(n, "запис", "записи", "записів");
export const winsW = (n: number) => plural(n, "виграш", "виграші", "виграшів");

/* ── Summary (in the chosen currency) ── */
export interface Summary {
  cur: Cur;
  total: number;
  pending: number;
  settledN: number;
  profit: number;
  turnover: number;
  roi: number | null;
  wins: number;
  losses: number;
  winsSum: number;
  lossSum: number;
  winrate: number | null;
  avgOdds: number | null;
  breakeven: number | null;
  /** «Без запису 20.10 … ви були б у −212 ₴» — the outsized loss. */
  outlier: { b: Bet; profit: number; without: number } | null;
  form: { b: Bet; profit: number }[];
  streak: { n: number; win: boolean } | null;
}

export function summary(all: Bet[], cur: Cur): Summary {
  const bets = all.filter((b) => curOf(b) === cur);
  const done = bets.filter(settled).sort(byOld);
  const profit = done.reduce((s, b) => s + (profitOf(b) ?? 0), 0);
  const turnover = done.reduce((s, b) => s + amountOf(b), 0);
  const wins = done.filter((b) => b.result === "Win");
  const losses = done.filter((b) => b.result === "Loss");
  const avgOdds = done.length
    ? done.reduce((s, b) => s + (Number(b.odds) || 0), 0) / done.length
    : null;
  // outlier: the biggest loss with a stake at least twice the median
  let outlier: Summary["outlier"] = null;
  if (losses.length && done.length >= 4) {
    const stakes = done.map(amountOf).sort((a, b) => a - b);
    const med = stakes[Math.floor(stakes.length / 2)];
    const big = [...losses].sort(
      (a, b) => (profitOf(a) ?? 0) - (profitOf(b) ?? 0),
    )[0];
    const bp = profitOf(big) ?? 0;
    if (amountOf(big) >= med * 2 && bp < 0)
      outlier = { b: big, profit: bp, without: profit - bp };
  }
  const form = done.slice(-9).map((b) => ({ b, profit: profitOf(b) ?? 0 }));
  let streak: Summary["streak"] = null;
  if (done.length) {
    const last = done[done.length - 1].result === "Win";
    let n = 0;
    for (let i = done.length - 1; i >= 0; i--) {
      if ((done[i].result === "Win") === last) n++;
      else break;
    }
    if (n >= 2) streak = { n, win: last };
  }
  return {
    cur,
    total: bets.length,
    pending: bets.filter((b) => b.result === "Pending").length,
    settledN: done.length,
    profit,
    turnover,
    roi: turnover > 0 ? (profit / turnover) * 100 : null,
    wins: wins.length,
    losses: losses.length,
    winsSum: wins.reduce((s, b) => s + (profitOf(b) ?? 0), 0),
    lossSum: losses.reduce((s, b) => s + (profitOf(b) ?? 0), 0),
    winrate: done.length ? (wins.length / done.length) * 100 : null,
    avgOdds,
    breakeven: avgOdds ? 100 / avgOdds : null,
    outlier,
    form,
    streak,
  };
}

/* ── Grouping: this week, last week, then months ── */
export interface Group {
  key: string;
  title: string;
  rows: Bet[];
  sums: Partial<Record<Cur, number>>;
}
const MONTHS = [
  "Січень",
  "Лютий",
  "Березень",
  "Квітень",
  "Травень",
  "Червень",
  "Липень",
  "Серпень",
  "Вересень",
  "Жовтень",
  "Листопад",
  "Грудень",
];
const MONTHS_GEN = [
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
function mondayOf(t: number) {
  const d = new Date(t);
  const day = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day).getTime();
}
const range = (a: number, b: number) => {
  const x = new Date(a),
    y = new Date(b);
  return x.getMonth() === y.getMonth()
    ? `${x.getDate()}–${y.getDate()} ${MONTHS_GEN[y.getMonth()]}`
    : `${x.getDate()}.${String(x.getMonth() + 1).padStart(2, "0")}–${y.getDate()}.${String(y.getMonth() + 1).padStart(2, "0")}`;
};

export function groupRows(
  rows: Bet[],
  now = Date.now(),
  phone = false,
): Group[] {
  const thisMon = mondayOf(now);
  const lastMon = thisMon - 7 * 864e5;
  const out = new Map<string, Group>();
  for (const b of rows) {
    const t = tsOf(b);
    let key: string;
    let title: string;
    if (t >= thisMon) {
      key = "w0";
      title = phone
        ? "Цей тиждень"
        : `Цей тиждень · ${range(thisMon, thisMon + 6 * 864e5)}`;
    } else if (t >= lastMon) {
      key = "w1";
      title = phone
        ? "Минулий тиждень"
        : `Минулий тиждень · ${range(lastMon, lastMon + 6 * 864e5)}`;
    } else {
      const d = new Date(t);
      key = `m${d.getFullYear()}-${d.getMonth()}`;
      title =
        MONTHS[d.getMonth()] +
        (d.getFullYear() !== new Date(now).getFullYear()
          ? ` ${d.getFullYear()}`
          : "");
    }
    if (!out.has(key)) out.set(key, { key, title, rows: [], sums: {} });
    const g = out.get(key)!;
    g.rows.push(b);
    const p = profitOf(b);
    if (p != null) g.sums[curOf(b)] = (g.sums[curOf(b)] ?? 0) + p;
  }
  return [...out.values()];
}

/** Records of the same strategy, oldest first — for the dots in the details. */
export function strategyTrail(all: Bet[], b: Bet) {
  const name = (b.strategy || "").trim();
  if (!name) return null;
  const list = all
    .filter((x) => (x.strategy || "").trim() === name)
    .sort((x, y) => tsOf(x) - tsOf(y));
  const done = list.filter(settled);
  const wins = done.filter((x) => x.result === "Win").length;
  const profit = done
    .filter((x) => curOf(x) === curOf(b))
    .reduce((s, x) => s + (profitOf(x) ?? 0), 0);
  const i = list.findIndex((x) => keyOf(x) === keyOf(b));
  const from = Math.max(0, Math.min(i - 2, list.length - 5));
  return {
    name,
    n: list.length,
    wins,
    settled: done.length,
    profit,
    dots: list.slice(from, from + 5).map((x) => ({
      r: x.result,
      me: keyOf(x) === keyOf(b),
    })),
  };
}

/** Other records with either of these teams. */
export function sameTeams(all: Bet[], b: Bet, max = 3): Bet[] {
  if (isExpress(b)) return [];
  const [a, c] = teamsOf(b).map((x) => x.trim().toLowerCase());
  return all
    .filter((x) => keyOf(x) !== keyOf(b) && !isExpress(x))
    .filter((x) => {
      const [p, q] = teamsOf(x).map((y) => y.trim().toLowerCase());
      return [p, q].some((t) => t && (t === a || t === c));
    })
    .sort((x, y) => tsOf(y) - tsOf(x))
    .slice(0, max);
}

/** Notes written by the app, kept apart from the user's own note. */
export function splitNotes(notes?: string) {
  const lines = (notes || "").split("\n");
  const tags = lines.filter((l) =>
    /^\[(Поза стратегією|Всупереч правилам|Під час паузи)/.test(l),
  );
  const own = lines
    .filter((l) => !tags.includes(l))
    .join("\n")
    .replace(/^Notes:\s*/m, "")
    .trim();
  return { tags, own };
}

/** Closed by a cash-out (a record back in «Очікує» is not). */
export const cashedOut = (b: Bet) => b.result !== "Pending" && isCashout(b);

/** What the bookmaker paid (or may pay) back; a cash-out returns its own sum. */
export function payoutOf(b: Bet): number {
  if (cashedOut(b)) return Math.max(0, amountOf(b) + (profitOf(b) ?? 0));
  return b.result === "Loss" ? 0 : Number(b.odds) * amountOf(b);
}

/** «П1 · Vitality», «Фора +1.5» — short market for phone rows. */
/** «Карта 1: Переможець карти» → "1"; null for any other market. */
export function mapWinner(b: Bet): string | null {
  if (isExpress(b)) return null;
  const m = marketOf(b) || "";
  const n = /(?:карта|map)\s*(\d)/i.exec(m)?.[1];
  return n && /переможець|winner/i.test(m) ? n : null;
}

export function marketShort(b: Bet): string {
  if (isExpress(b)) return "Експрес";
  const m = marketOf(b) || "";
  const pick = pickOf(b);
  const map = mapWinner(b);
  if (map && pick && pick !== "—") return `Карта ${map} · ${pick}`;
  if (/переможець матчу|match winner/i.test(m) || /^winner$/i.test(m)) {
    const [t1, t2] = teamsOf(b);
    const side = pick === t1 ? "П1" : pick === t2 ? "П2" : "";
    return side ? `${side} · ${pick}` : pick;
  }
  return pick && !m.toLowerCase().includes(pick.toLowerCase()) && m.length < 18
    ? `${m} · ${pick}`
    : m || pick;
}
/** «Team Spirit — фора +1.5». */
export function forecastOf(b: Bet): string {
  const m = marketOf(b) || "";
  const pick = pickOf(b);
  if (!m || /переможець матчу|match winner/i.test(m)) return pick;
  return `${pick} — ${m.charAt(0).toLowerCase()}${m.slice(1)}`;
}
