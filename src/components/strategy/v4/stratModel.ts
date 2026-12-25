// Стратегії v4 — розрахунки для екрана (StDark / StMobile / StEmpty).
import type { ActionMode, CS2Strategy } from "@/types/strategy";
import type { Bet } from "@/types/betting";
import { activeCur } from "@/components/shell/account";
import {
  curOf,
  profitOf,
  type Cur,
} from "@/components/journal/v4/journalV4Model";
import {
  LOW_DATA,
  betTime,
  checkRecord,
  isSettled,
  recordInput,
  recordsOf,
  rulesOf,
  statsOf,
  violationLabel,
  odds2,
  type StrategyRules,
  type ViolationCode,
} from "../strategyView";

const int = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 });
export const num = (n: number) => int.format(Math.round(n)).replace(/\s/g, " ");
export const sPct = (n: number) =>
  `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.round(Math.abs(n))}%`;
export { odds2, LOW_DATA };

const plural = (n: number, a: string, b: string, c: string) => {
  const x = Math.abs(n) % 10,
    y = Math.abs(n) % 100;
  if (x === 1 && y !== 11) return a;
  if (x >= 2 && x <= 4 && (y < 12 || y > 14)) return b;
  return c;
};
export const recW = (n: number) => plural(n, "запис", "записи", "записів");
export const betW = (n: number) => plural(n, "ставка", "ставки", "ставок");
export const lossW = (n: number) =>
  plural(n, "програш", "програші", "програшів");
export const stratW = (n: number) =>
  plural(n, "стратегія", "стратегії", "стратегій");

export const RISK: Record<
  CS2Strategy["riskLevel"],
  { label: string; n: number; cls: string }
> = {
  Low: { label: "Низький ризик", n: 1, cls: "is-low" },
  Medium: { label: "Середній ризик", n: 2, cls: "is-mid" },
  High: { label: "Високий ризик", n: 3, cls: "is-high" },
};

export const keyOf = (s: CS2Strategy) => s.id || s.name;
const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};
export const dayMonth = (t: number) =>
  new Date(t).toLocaleDateString("uk-UA", { day: "numeric", month: "short" });
export const ddmm = (t: number) => {
  const d = new Date(t);
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`;
};

/* ── Rules as rows ── */
export type RuleKey =
  "odds" | "formats" | "types" | "limit" | "tilt" | `c${number}`;
export type RuleMode = ActionMode | "remind";
export interface RuleRow {
  key: RuleKey;
  title: string;
  sub: string;
  mode: RuleMode;
  /** Records that broke this rule. */
  broken: number;
}
const codesOf: Record<string, ViolationCode[]> = {
  odds: ["oddsLow", "oddsHigh"],
  formats: ["format"],
  types: ["type", "events"],
  limit: ["limit"],
};

export interface RecordCheck {
  b: Bet;
  codes: ViolationCode[];
}
/** Each record of the strategy with the rules it broke (the daily limit too). */
export function checkAll(r: StrategyRules, recs: Bet[]): RecordCheck[] {
  const out = recs.map((b) => ({ b, codes: checkRecord(r, recordInput(b)) }));
  if (r.limit) {
    const byDay = new Map<string, RecordCheck[]>();
    for (const x of out) {
      const k = dayKey(betTime(x.b));
      byDay.set(k, [...(byDay.get(k) || []), x]);
    }
    for (const list of byDay.values())
      list
        .sort((a, b) => betTime(a.b) - betTime(b.b))
        .slice(r.limit.perDay)
        .forEach((x) => x.codes.push("limit"));
  }
  return out;
}

/** Old rules say "warn"; everything that is not "block" warns. */
const norm = (m?: string): ActionMode => (m === "block" ? "block" : "warning");

export function ruleRows(r: StrategyRules, checks: RecordCheck[]): RuleRow[] {
  const broken = (k: string) =>
    checks.filter((x) => x.codes.some((c) => codesOf[k]?.includes(c))).length;
  const sub = (k: string, ok: string) => {
    const n = broken(k);
    return n ? `${n} ${n === 1 ? "порушення" : "порушень"}` : ok;
  };
  const rows: RuleRow[] = [];
  if (r.odds)
    rows.push({
      key: "odds",
      title: `Коефіцієнт ${r.odds.min ? odds2(r.odds.min) : "…"} – ${r.odds.max ? odds2(r.odds.max) : "…"}`,
      sub: sub("odds", "перевірка перед ставкою · без порушень"),
      mode: norm(r.odds.mode),
      broken: broken("odds"),
    });
  if (r.formats)
    rows.push({
      key: "formats",
      title: `Лише ${r.formats.list.join(" · ")}`,
      sub: sub("formats", "без порушень"),
      mode: norm(r.formats.mode),
      broken: broken("formats"),
    });
  if (r.types)
    rows.push({
      key: "types",
      title:
        r.types.list.length === 1
          ? r.types.list[0] === "Ординар"
            ? "Лише ординари"
            : "Лише експреси"
          : r.types.list.join(" і "),
      sub: sub(
        "types",
        r.types.maxEvents
          ? `до ${r.types.maxEvents} подій в експресі`
          : "без порушень",
      ),
      mode: norm(r.types.mode),
      broken: broken("types"),
    });
  if (r.limit)
    rows.push({
      key: "limit",
      title: `До ${r.limit.perDay} ${betW(r.limit.perDay)} на день`,
      sub: sub("limit", "без порушень"),
      mode: norm(r.limit.mode),
      broken: broken("limit"),
    });
  if (r.tilt)
    rows.push({
      key: "tilt",
      title: `Тільт: ${r.tilt.losses} ${lossW(r.tilt.losses)} → пауза ${r.tilt.minutes} хв`,
      sub: "попередимо, якщо записуєте під час паузи",
      mode: "block",
      broken: 0,
    });
  r.custom.forEach((c, i) =>
    rows.push({
      key: `c${i}`,
      title: c,
      sub: "власний критерій · нагадування у формі",
      mode: "remind",
      broken: 0,
    }),
  );
  return rows;
}

/** A copy of the strategy with one rule's mode changed (saved as rules v2). */
export function withMode(
  s: CS2Strategy,
  key: RuleKey,
  mode: ActionMode,
): CS2Strategy {
  const r = rulesOf(s);
  const m = (k: RuleKey, cur?: ActionMode): ActionMode =>
    k === key ? mode : cur === "block" ? "block" : "warning";
  const next: CS2Strategy = {
    ...s,
    rulesVersion: 2,
    oddsControl: {
      ...(s.oddsControl || {}),
      enabled: !!r.odds,
      minOdds: r.odds?.min,
      maxOdds: r.odds?.max,
      actionMode: m("odds", r.odds?.mode),
    },
    matchFormatRules: {
      enabled: !!r.formats,
      allowedFormats: r.formats?.list || [],
      actionMode: m("formats", r.formats?.mode),
    },
    betTypeRules: {
      ...(s.betTypeRules || {}),
      enabled: !!r.types,
      allowedTypes: r.types?.list || [],
      maxEventsInExpress: r.types?.maxEvents,
      actionMode: m("types", r.types?.mode),
    },
    dailyLimit: r.limit
      ? {
          enabled: true,
          maxBetsPerDay: r.limit.perDay,
          actionMode: m("limit", r.limit.mode),
        }
      : s.dailyLimit,
    customRules: r.custom,
  };
  return next;
}

/* ── One strategy for the screen ── */
export interface StratVm {
  s: CS2Strategy;
  key: string;
  primary: boolean;
  rules: StrategyRules;
  rows: RuleRow[];
  recs: Bet[];
  checks: RecordCheck[];
  st: ReturnType<typeof statsOf>;
  okN: number;
  badN: number;
  today: number;
  streak: number;
  tiltOn: boolean;
  month: { bets: Bet[]; ok: number; pending: number; bad: number };
  early: boolean;
  plan: number;
}

export function stratVm(
  s: CS2Strategy,
  bets: Bet[],
  primary: boolean,
): StratVm {
  const rules = rulesOf(s);
  const recs = recordsOf(s, bets).sort((a, b) => betTime(b) - betTime(a));
  const checks = checkAll(rules, recs);
  const badN = checks.filter((x) => x.codes.length).length;
  const st = statsOf(recs);
  const now = Date.now();
  const tk = dayKey(now);
  const today = recs.filter((b) => dayKey(betTime(b)) === tk).length;
  let streak = 0;
  for (const b of recs.filter(isSettled)) {
    if (b.result !== "Loss") break;
    streak++;
  }
  const lastLoss = recs.find((b) => b.result === "Loss");
  const tiltOn =
    !!rules.tilt &&
    streak >= rules.tilt.losses &&
    !!lastLoss &&
    now - betTime(lastLoss) < rules.tilt.minutes * 60_000;
  const d = new Date(now);
  const mStart = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const mChecks = checks.filter((x) => betTime(x.b) >= mStart);
  const month = {
    bets: mChecks.map((x) => x.b),
    ok: mChecks.filter((x) => !x.codes.length && isSettled(x.b)).length,
    pending: mChecks.filter((x) => !isSettled(x.b)).length,
    bad: mChecks.filter((x) => x.codes.length).length,
  };
  return {
    s,
    key: keyOf(s),
    primary,
    rules,
    rows: ruleRows(rules, checks),
    recs,
    checks,
    st,
    okN: recs.length - badN,
    badN,
    today,
    streak,
    tiltOn,
    month,
    early: st.settled < LOW_DATA,
    plan: s.expectedROI || 0,
  };
}

/** The profit of settled records by currency, the one with more records first.
 *  Never empty: with no settled records it is 0 in the currency of the rest. */
export function sumsOf(bets: Bet[]): { cur: Cur; sum: number }[] {
  const done = bets.filter(isSettled);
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

export const resultLetter = (b: Bet) =>
  b.result === "Win" ? "В" : b.result === "Loss" ? "П" : "…";
export const pickOf = (b: Bet) =>
  (
    b.selection ||
    (b.betType || "").split(" - ").slice(1).join(" - ") ||
    b.betType ||
    ""
  ).trim();
export const matchShort = (b: Bet) =>
  b.team1 && b.team2 ? `${b.team1} vs ${b.team2}` : b.match || "";
export const codeLabel = (c: ViolationCode, r: StrategyRules) =>
  violationLabel(c, r);

export type SortKey = "profit" | "roi" | "count";
export const SORTS: { k: SortKey; l: string }[] = [
  { k: "profit", l: "За прибутком" },
  { k: "roi", l: "За ROI" },
  { k: "count", l: "За кількістю ставок" },
];
export function sortVms(list: StratVm[], k: SortKey) {
  return [...list].sort(
    (a, b) =>
      Number(b.primary) - Number(a.primary) ||
      (k === "roi"
        ? (b.st.roi ?? -1e9) - (a.st.roi ?? -1e9)
        : k === "count"
          ? b.recs.length - a.recs.length
          : b.st.profit - a.st.profit),
  );
}

export const TEMPLATES = [
  {
    risk: "Low" as const,
    title: "Консервативна",
    desc: "Невеликі коефіцієнти й мінімум сюрпризів",
    plan: 8,
    chips: ["1,30 – 1,80", "BO3", "ординари", "до 4 на день"],
  },
  {
    risk: "Medium" as const,
    title: "Збалансована",
    desc: "Середні коефіцієнти, фіксований відсоток банку",
    plan: 15,
    chips: ["1,50 – 2,50", "BO1 · BO3", "2–3% банку", "тільт-пауза"],
  },
  {
    risk: "High" as const,
    title: "Агресивна",
    desc: "Андердоги й експреси з жорстким тільт-захистом",
    plan: 25,
    chips: ["від 2,00", "експреси", "андердоги", "тільт-пауза"],
  },
];
