// «Аналітика» v4 — розрахунки (AnDark / AnMobile / AnOdds / AnPeriods).
// Лише розраховані записи; ₴ і $ рахуються окремо, кожна у своїй валюті.
import type { Bet } from "@/types/betting";
import {
  amountOf,
  curOf,
  isExpress,
  profitOf,
  settled,
  splitNotes,
  tsOf,
  type Cur,
} from "@/components/journal/v4/journalV4Model";

export type { Cur };
export type Game = "all" | "cs2" | "dota2";
export type PeriodKey = "7" | "30" | "90" | "year" | "all" | "custom";
export interface Range {
  from: number; // inclusive, ms
  to: number; // exclusive, ms
}
export interface Filters {
  period: PeriodKey;
  custom?: Range;
  game: Game;
  cur: Cur;
}

export const DAY = 86_400_000;
export const startOfDay = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
export const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const PERIODS: [PeriodKey, string, string][] = [
  ["7", "7 днів", "Останні 7 днів"],
  ["30", "30 днів", "Останні 30 днів"],
  ["90", "90 днів", "Останні 90 днів"],
  ["year", "Цей рік", "Цей рік"],
  ["all", "Весь час", "Весь час"],
  ["custom", "Свій…", "Свій період"],
];

const MON = [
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
export const MONTH_SHORT = [
  "Січ.",
  "Лют.",
  "Бер.",
  "Квіт.",
  "Трав.",
  "Черв.",
  "Лип.",
  "Серп.",
  "Вер.",
  "Жовт.",
  "Лист.",
  "Груд.",
];
export const MONTH_NAME = [
  "січень",
  "лютий",
  "березень",
  "квітень",
  "травень",
  "червень",
  "липень",
  "серпень",
  "вересень",
  "жовтень",
  "листопад",
  "грудень",
];
/** «18 жовт.» */
export const dm = (t: number) => {
  const d = new Date(t);
  return `${d.getDate()} ${MON[d.getMonth()]}`;
};
/** «01.10.2026» */
export const dmy = (t: number) => {
  const d = new Date(t);
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
};

export function rangeOf(f: Filters, now = Date.now(), first?: number): Range {
  const end = startOfDay(now) + DAY;
  switch (f.period) {
    case "7":
    case "30":
    case "90":
      return { from: end - Number(f.period) * DAY, to: end };
    case "year":
      return {
        from: new Date(new Date(now).getFullYear(), 0, 1).getTime(),
        to: end,
      };
    case "custom":
      return f.custom || { from: end - 90 * DAY, to: end };
    default:
      return {
        from: first != null ? startOfDay(first) : end - 90 * DAY,
        to: end,
      };
  }
}
export const daysIn = (r: Range) =>
  Math.max(1, Math.round((r.to - r.from) / DAY));
export const periodLabel = (f: Filters) =>
  f.period === "custom" && f.custom
    ? `${dm(f.custom.from)} – ${dm(f.custom.to - DAY)}`
    : (PERIODS.find((p) => p[0] === f.period)?.[2] ?? "");
export const periodShort = (f: Filters) =>
  f.period === "custom" && f.custom
    ? `${daysIn(f.custom)} дн.`
    : f.period === "7" || f.period === "30" || f.period === "90"
      ? `${f.period} днів`
      : (PERIODS.find((p) => p[0] === f.period)?.[1] ?? "");

export const gameOf = (b: Bet): "cs2" | "dota2" =>
  /dota|дота/i.test(b.game || "") ? "dota2" : "cs2";
export const GAME_LABEL: Record<Game, string> = {
  all: "Усі ігри",
  cs2: "CS2",
  dota2: "Dota 2",
};

/** Settled records of the currency and game (any date). */
export function pool(bets: Bet[], f: Pick<Filters, "cur" | "game">) {
  return bets.filter(
    (b) =>
      settled(b) &&
      curOf(b) === f.cur &&
      (f.game === "all" || gameOf(b) === f.game),
  );
}
export const within = (list: Bet[], r: Range) =>
  list.filter((b) => tsOf(b) >= r.from && tsOf(b) < r.to);

/** The currency with more settled records under these filters (₴ on a tie). */
export function mainCur(bets: Bet[], f: Omit<Filters, "cur">): Cur {
  const n = (cur: Cur) => {
    const list = pool(bets, { ...f, cur });
    const first = list.length ? Math.min(...list.map(tsOf)) : undefined;
    return within(list, rangeOf({ ...f, cur }, Date.now(), first)).length;
  };
  return n("USD") > n("UAH") ? "USD" : "UAH";
}

export interface Totals {
  n: number;
  wins: number;
  losses: number;
  profit: number;
  turnover: number;
  roi: number | null;
  winrate: number | null;
  avgOdds: number | null;
  need: number | null;
  avgStake: number | null;
}
export function totals(list: Bet[]): Totals {
  const n = list.length;
  const wins = list.filter((b) => b.result === "Win").length;
  const profit = list.reduce((s, b) => s + (profitOf(b) ?? 0), 0);
  const turnover = list.reduce((s, b) => s + amountOf(b), 0);
  const avgOdds = n
    ? list.reduce((s, b) => s + (Number(b.odds) || 0), 0) / n
    : null;
  return {
    n,
    wins,
    losses: n - wins,
    profit,
    turnover,
    roi: turnover > 0 ? (profit / turnover) * 100 : null,
    winrate: n ? (wins / n) * 100 : null,
    avgOdds,
    need: avgOdds ? 100 / avgOdds : null,
    avgStake: n ? turnover / n : null,
  };
}

/* ── Банк ── */
export interface Move {
  date: string;
  amount: number;
  kind: "in" | "out";
  currency?: "UAH" | "USD";
}
const signed = (m: Move) => (m.kind === "in" ? m.amount : -m.amount);
const moveCur = (m: Move): Cur => (m.currency === "USD" ? "USD" : "UAH");

/**
 * The start of the bank and the money moves to add to it.
 * A $ move is already inside the stored $ bank (the profile adds it there), so
 * it is taken out of the start — otherwise the chart would count it twice.
 */
export function bankBase(stored: number, moves: Move[], cur: Cur) {
  if (cur !== "USD") return { start: stored, moves };
  const moved = moves
    .filter((m) => moveCur(m) === "USD")
    .reduce((s, m) => s + signed(m), 0);
  // the bank was re-entered by hand later: the moves no longer fit it
  if (stored - moved < 0)
    return { start: stored, moves: moves.filter((m) => moveCur(m) !== "USD") };
  return { start: stored - moved, moves };
}

export interface BankModel {
  start: number;
  moved: number;
  result: number;
  current: number;
  points: { t: number; v: number }[];
  peak: { t: number; v: number } | null;
  fromPeak: number | null; // %
  drawdown: {
    from: number;
    to: number;
    /** the bank before the fall and at its lowest */
    high: number;
    low: number;
    pct: number;
    back: number | null;
  } | null;
  deposits: { t: number; v: number }[];
}
/** Bank by day over the range: start + every settled record + money moves. */
export function bankModel(
  bets: Bet[],
  moves: Move[],
  start: number,
  cur: Cur,
  r: Range,
): BankModel {
  const all = bets.filter((b) => settled(b) && curOf(b) === cur);
  const mv = moves.filter((m) => moveCur(m) === cur);
  const result = all.reduce((s, b) => s + (profitOf(b) ?? 0), 0);
  const moved = mv.reduce((s, m) => s + signed(m), 0);
  const delta = new Map<number, number>();
  const add = (t: number, v: number) => {
    const d = startOfDay(t);
    delta.set(d, (delta.get(d) || 0) + v);
  };
  all.forEach((b) => add(tsOf(b), profitOf(b) ?? 0));
  mv.forEach((m) => add(new Date(`${m.date}T12:00:00`).getTime(), signed(m)));
  // bank before the range
  let v = start;
  delta.forEach((d, t) => {
    if (t < r.from) v += d;
  });
  const points: { t: number; v: number }[] = [];
  // calendar days (a DST change makes some days 23 or 25 hours long)
  const d0 = new Date(startOfDay(r.from));
  for (let i = 0; ; i++) {
    const t = new Date(
      d0.getFullYear(),
      d0.getMonth(),
      d0.getDate() + i,
    ).getTime();
    if (t >= r.to) break;
    v += delta.get(t) || 0;
    points.push({ t, v });
  }
  let peak: BankModel["peak"] = null;
  points.forEach((p) => {
    if (!peak || p.v > peak.v) peak = { ...p };
  });
  const last = points[points.length - 1];
  const pk = peak as BankModel["peak"];
  const fromPeak =
    pk && last && pk.v > 0 && last.v < pk.v
      ? ((last.v - pk.v) / pk.v) * 100
      : null;
  // The deepest fall from a running peak, and how long it took to win it back.
  // Money put in or taken out moves the peak with it: a withdrawal is not a
  // fall and a deposit does not win anything back.
  const moveOn = new Map<number, number>();
  mv.forEach((m) => {
    const d = startOfDay(new Date(`${m.date}T12:00:00`).getTime());
    moveOn.set(d, (moveOn.get(d) || 0) + signed(m));
  });
  let ddv: BankModel["drawdown"] = null;
  let top = points[0] ? { ...points[0] } : null;
  for (const p of points.slice(1)) {
    if (!top) break;
    top.v += moveOn.get(p.t) || 0;
    if (p.v >= top.v - 0.005) {
      if (ddv && ddv.back == null && ddv.from === top.t)
        ddv.back = Math.round((p.t - ddv.to) / DAY);
      top = { ...p };
      continue;
    }
    const pct: number = top.v > 0 ? ((p.v - top.v) / top.v) * 100 : 0;
    if (pct < -0.5 && (!ddv || pct < ddv.pct))
      ddv = {
        from: top.t,
        to: p.t,
        high: top.v,
        low: p.v,
        pct,
        back: null,
      };
  }
  const deposits = mv
    .map((m) => ({
      t: startOfDay(new Date(`${m.date}T12:00:00`).getTime()),
      v: signed(m),
    }))
    .filter((m) => m.t >= r.from && m.t < r.to);
  return {
    start,
    moved,
    result,
    current: start + moved + result,
    points,
    peak: pk,
    fromPeak,
    drawdown: ddv,
    deposits,
  };
}

/* ── Прибуток за місяцями ── */
export interface MonthBar {
  key: string;
  label: string;
  name: string;
  profit: number;
  n: number;
  roi: number | null;
  now: boolean;
}
export function months(list: Bet[], count = 7, now = Date.now()): MonthBar[] {
  const d = new Date(now);
  const out: MonthBar[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
    const from = m.getTime();
    const to = new Date(m.getFullYear(), m.getMonth() + 1, 1).getTime();
    const t = totals(within(list, { from, to }));
    out.push({
      key: `${m.getFullYear()}-${m.getMonth()}`,
      label: MONTH_SHORT[m.getMonth()],
      name: MONTH_NAME[m.getMonth()],
      profit: t.profit,
      n: t.n,
      roi: t.roi,
      now: i === 0,
    });
  }
  return out;
}

/* ── Звідки прибуток ── */
export interface Part {
  key: string;
  label: string;
  n: number;
  profit: number;
  roi: number | null;
}
const part = (key: string, label: string, list: Bet[]): Part => {
  const t = totals(list);
  return { key, label, n: t.n, profit: t.profit, roi: t.roi };
};
export function sources(list: Bet[]) {
  return {
    games: [
      part(
        "cs2",
        "CS2",
        list.filter((b) => gameOf(b) === "cs2"),
      ),
      part(
        "dota2",
        "Dota 2",
        list.filter((b) => gameOf(b) === "dota2"),
      ),
    ].filter((p) => p.n > 0),
    kinds: [
      part(
        "single",
        "Ординари",
        list.filter((b) => !isExpress(b)),
      ),
      part("express", "Експреси", list.filter(isExpress)),
    ].filter((p) => p.n > 0),
  };
}

/* ── Що впливає на результат ── */
export const NO_STRATEGY = "Без стратегії";
export function byStrategy(list: Bet[]): Part[] {
  const m = new Map<string, Bet[]>();
  list.forEach((b) => {
    const k = (b.strategy || "").trim() || NO_STRATEGY;
    m.set(k, [...(m.get(k) || []), b]);
  });
  return [...m.entries()]
    .map(([k, l]) => part(k, k, l))
    .sort((a, b) =>
      a.key === NO_STRATEGY ? 1 : b.key === NO_STRATEGY ? -1 : b.n - a.n,
    );
}
export const broke = (b: Bet) => splitNotes(b.notes).tags.length > 0;
export function discipline(list: Bet[]) {
  return {
    ok: part(
      "ok",
      "За правилами",
      list.filter((b) => !broke(b)),
    ),
    bad: part("bad", "Усупереч правилам", list.filter(broke)),
  };
}
/** Stake as a share of the bank on the day before the record. */
export function stakeSize(
  list: Bet[],
  bankBefore: (t: number) => number,
  limit = 3,
) {
  const share = (b: Bet) => {
    const bank = bankBefore(tsOf(b));
    return bank > 0 ? (amountOf(b) / bank) * 100 : 0;
  };
  return {
    limit,
    small: part(
      "small",
      `До ${limit}% банку`,
      list.filter((b) => share(b) <= limit),
    ),
    big: part(
      "big",
      `Понад ${limit}% банку`,
      list.filter((b) => share(b) > limit),
    ),
  };
}
/** Bank at the start of the day of t (for stake shares). */
export function bankBefore(
  bets: Bet[],
  moves: Move[],
  start: number,
  cur: Cur,
) {
  const all = bets
    .filter((b) => settled(b) && curOf(b) === cur)
    .map((b) => ({ t: startOfDay(tsOf(b)), v: profitOf(b) ?? 0 }));
  const mv = moves
    .filter((m) => moveCur(m) === cur)
    .map((m) => ({
      t: startOfDay(new Date(`${m.date}T12:00:00`).getTime()),
      v: signed(m),
    }));
  const ev = [...all, ...mv];
  return (t: number) => {
    const d = startOfDay(t);
    return start + ev.filter((e) => e.t < d).reduce((s, e) => s + e.v, 0);
  };
}

/** «Головне за період»: the strategy that cost the most. */
export function headline(list: Bet[]) {
  const all = totals(list);
  const worst = byStrategy(list)
    .filter((p) => p.key !== NO_STRATEGY && p.n >= 5 && p.profit < 0)
    .sort((a, b) => a.profit - b.profit)[0];
  if (!worst) return null;
  const rest = totals(
    list.filter(
      (b) => ((b.strategy || "").trim() || NO_STRATEGY) !== worst.key,
    ),
  );
  return {
    name: worst.key,
    n: worst.n,
    profit: worst.profit,
    without: rest.profit,
    roiWithout: rest.roi,
    roi: all.roi,
  };
}

/* ── Коефіцієнти ── */
export interface Bucket {
  key: string;
  label: string;
  from: number;
  to: number;
  n: number;
  wins: number;
  winrate: number | null;
  need: number;
  margin: number | null;
  profit: number;
  few: boolean;
}
export const BUCKETS: [number, number][] = [
  [0, 1.4],
  [1.4, 1.6],
  [1.6, 1.8],
  [1.8, 2.0],
  [2.0, 2.5],
  [2.5, 3.0],
  [3.0, Infinity],
];
const o2 = (n: number) => n.toFixed(2).replace(".", ",");
export const bucketLabel = ([a, z]: [number, number]) =>
  z === Infinity ? `${o2(a)}+` : `${o2(a || 1.2)}–${o2(z)}`;
export function buckets(list: Bet[], minN = 10): Bucket[] {
  return BUCKETS.map(([a, z]) => {
    const l = list.filter((b) => {
      const o = Number(b.odds) || 0;
      return o >= a && o < z;
    });
    const t = totals(l);
    // the win share needed to break even with these odds
    const mid = z === Infinity ? a + 0.5 : ((a || 1.2) + z) / 2;
    const need = l.length
      ? (l.reduce((s, b) => s + 1 / (Number(b.odds) || mid), 0) / l.length) *
        100
      : 100 / mid;
    return {
      key: `${a}`,
      label: bucketLabel([a, z]),
      from: a,
      to: z,
      n: l.length,
      wins: t.wins,
      winrate: t.winrate,
      need,
      margin: t.winrate != null ? t.winrate - need : null,
      profit: t.profit,
      few: l.length < minN,
    };
  });
}
export function oddsInsights(bs: Bucket[]) {
  const ok = bs.filter((b) => !b.few && b.margin != null);
  const best =
    [...ok]
      .filter((b) => b.profit > 0)
      .sort((a, b) => b.profit - a.profit)[0] || null;
  // the high-odds tail that loses money
  let i = bs.length;
  while (i > 0 && bs[i - 1].n > 0 && bs[i - 1].profit < 0) i--;
  const tail = bs.slice(i).filter((b) => b.n > 0);
  const tailN = tail.reduce((s, b) => s + b.n, 0);
  const worst =
    tail.length && i > 0 && tailN >= 5
      ? {
          from: tail[0].from,
          n: tailN,
          profit: tail.reduce((s, b) => s + b.profit, 0),
        }
      : null;
  return { best, worst };
}

/* ── Періоди ── */
export function lastMonths(now = Date.now()): [Range, Range] {
  const d = new Date(now);
  const a = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime();
  const b = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const c = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
  return [
    { from: b, to: c },
    { from: a, to: b },
  ];
}
export function quickPairs(
  now = Date.now(),
  lastTwo = false,
): { key: string; label: string; p: [Range, Range] }[] {
  const end = startOfDay(now) + DAY;
  const d = new Date(now);
  const wk = startOfDay(now) - ((d.getDay() + 6) % 7) * DAY;
  const y0 = new Date(d.getFullYear(), 0, 1).getTime();
  const y1 = new Date(d.getFullYear() - 1, 0, 1).getTime();
  const m1 = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime();
  const m2 = new Date(d.getFullYear(), d.getMonth() - 2, 1).getTime();
  const m0 = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const nm = (t: number) => {
    const n = MONTH_NAME[new Date(t).getMonth()];
    return n.charAt(0).toUpperCase() + n.slice(1);
  };
  const two = {
    key: "two",
    label: `${nm(m1)} і ${MONTH_NAME[new Date(m2).getMonth()]}`,
    p: [
      { from: m1, to: m0 },
      { from: m2, to: m1 },
    ] as [Range, Range],
  };
  return [
    { key: "month", label: "Цей місяць і минулий", p: lastMonths(now) },
    {
      key: "30",
      label: "30 днів і попередні 30",
      p: [
        { from: end - 30 * DAY, to: end },
        { from: end - 60 * DAY, to: end - 30 * DAY },
      ],
    },
    {
      key: "week",
      label: "Цей тиждень і минулий",
      p: [
        { from: wk, to: wk + 7 * DAY },
        { from: wk - 7 * DAY, to: wk },
      ],
    },
    {
      key: "year",
      label: "Цей рік і минулий",
      p: [
        { from: y0, to: new Date(d.getFullYear() + 1, 0, 1).getTime() },
        { from: y1, to: y0 },
      ],
    },
    ...(lastTwo ? [two] : []),
  ];
}
/** «1–31 жовт.», «1 вер. – 3 жовт.» */
export function rangeText(r: Range) {
  const a = new Date(r.from);
  const z = new Date(r.to - DAY);
  if (a.getMonth() === z.getMonth() && a.getFullYear() === z.getFullYear())
    return `${a.getDate()}–${z.getDate()} ${MON[z.getMonth()]}`;
  return `${dm(r.from)} – ${dm(r.to - DAY)}`;
}
/** «жовт.» for a whole month, else «період 1». */
export function rangeShort(r: Range, i: number) {
  const a = new Date(r.from);
  const z = new Date(r.to);
  const whole =
    a.getDate() === 1 &&
    z.getDate() === 1 &&
    (z.getMonth() - a.getMonth() + 12) % 12 === 1;
  return whole ? MON[a.getMonth()] : `період ${i + 1}`;
}
export function monthName(r: Range) {
  const a = new Date(r.from);
  const z = new Date(r.to);
  const whole =
    a.getDate() === 1 &&
    z.getDate() === 1 &&
    (z.getMonth() - a.getMonth() + 12) % 12 === 1;
  return whole ? MONTH_NAME[a.getMonth()] : null;
}
/** Running total by day number from each period's start. */
export function cumulative(list: Bet[], r: Range, now = Date.now()) {
  // a period that is still going stops at today
  const n = Math.max(
    1,
    Math.min(daysIn(r), Math.ceil((startOfDay(now) + DAY - r.from) / DAY)),
  );
  const out: number[] = [];
  let v = 0;
  const d0 = new Date(r.from);
  const at = (i: number) =>
    new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i).getTime();
  for (let i = 0; i < n; i++) {
    const a = at(i);
    v += within(list, { from: a, to: at(i + 1) }).reduce(
      (s, b) => s + (profitOf(b) ?? 0),
      0,
    );
    out.push(v);
  }
  return out;
}
export interface Change {
  up: boolean | null;
  title: string;
  text: string;
}
export function changes(
  a: Bet[],
  b: Bet[],
  names: [string, string],
  cur: Cur,
  money: (n: number, c: Cur, s?: boolean) => string,
): Change[] {
  const ta = totals(a);
  const tb = totals(b);
  const out: Change[] = [];
  if (ta.winrate != null && tb.winrate != null) {
    const d = Math.round(ta.winrate - tb.winrate);
    if (d !== 0) {
      const ba = buckets(a, 1);
      const bb = buckets(b, 1);
      const gain = ba
        .map((x, i) => ({
          x,
          d: (x.winrate ?? 0) - (bb[i].winrate ?? 0),
          y: bb[i],
        }))
        .filter((g) => g.x.n >= 3 && g.y.n >= 3)
        .sort((p, q) => (d > 0 ? q.d - p.d : p.d - q.d))[0];
      out.push({
        up: d > 0,
        title: `Вінрейт ${d > 0 ? "+" : "−"}${Math.abs(d)} в.п.`,
        text: gain
          ? `${d > 0 ? "Більше" : "Менше"} виграшів на коеф. ${gain.x.label}: ${gain.x.wins} з ${gain.x.n} проти ${gain.y.wins} з ${gain.y.n}.`
          : `${Math.round(ta.winrate)}% проти ${Math.round(tb.winrate)}%.`,
      });
    }
  }
  if (ta.avgOdds && tb.avgOdds && Math.abs(ta.avgOdds - tb.avgOdds) >= 0.03) {
    const lower = ta.avgOdds < tb.avgOdds;
    out.push({
      up: null,
      title: lower ? "Коефіцієнти нижчі" : "Коефіцієнти вищі",
      text: `Середній ${o2(ta.avgOdds)} проти ${o2(tb.avgOdds)} — ${lower ? "менше ризику" : "більше ризику"}.`,
    });
  }
  (["cs2", "dota2"] as const).forEach((g) => {
    const pa = totals(a.filter((x) => gameOf(x) === g)).profit;
    const pb = totals(b.filter((x) => gameOf(x) === g)).profit;
    const na = a.some((x) => gameOf(x) === g);
    const nb = b.some((x) => gameOf(x) === g);
    if (!na || !nb) return;
    if (pa > 0 && pb < 0)
      out.push({
        up: true,
        title: `${GAME_LABEL[g]} вийшла в плюс`,
        text: `${money(pa, cur, true)} проти ${money(pb, cur, true)} у ${names[1]}.`,
      });
    else if (pa < 0 && pb > 0)
      out.push({
        up: false,
        title: `${GAME_LABEL[g]} пішла в мінус`,
        text: `${money(pa, cur, true)} проти ${money(pb, cur, true)} у ${names[1]}.`,
      });
  });
  if (
    ta.turnover &&
    tb.turnover &&
    Math.abs(ta.turnover - tb.turnover) / tb.turnover > 0.1
  ) {
    const more = ta.turnover > tb.turnover;
    const dn = ta.n - tb.n;
    out.push({
      up: null,
      title: more ? "Ставили більше" : "Ставили менше",
      text: `Оборот ${money(ta.turnover, cur)} проти ${money(tb.turnover, cur)}${dn ? ` — на ${Math.abs(dn)} ${recW(Math.abs(dn))} ${dn > 0 ? "більше" : "менше"}` : ""}.`,
    });
  }
  return out.slice(0, 4);
}

export const recW = (n: number) => {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return "запис";
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return "записи";
  return "записів";
};
export const stW = (n: number) => {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return "ставка";
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return "ставки";
  return "ставок";
};
export const pct = (n: number | null, d = 0) =>
  n == null || !Number.isFinite(n)
    ? "—"
    : `${n < 0 ? "−" : ""}${Math.abs(n).toFixed(d).replace(".", ",")}%`;
export const spct = (n: number | null, d = 1) =>
  n == null || !Number.isFinite(n) ? "—" : `${n > 0 ? "+" : ""}${pct(n, d)}`;
export const odds = (n: number | null) => (n == null ? "—" : o2(n));

/** Round axis steps: 1, 2, 5 × 10ⁿ. */
export function niceTicks(lo: number, hi: number, count = 3) {
  const raw = Math.max(1, (hi - lo) / count);
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * p).find((x) => x >= raw) || raw;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step)
    out.push(v || 0);
  return out;
}
