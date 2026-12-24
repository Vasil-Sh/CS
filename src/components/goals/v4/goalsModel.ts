// Цілі v4 — розрахунки для екрана (макети GlDark / GlMobile / GlEmpty).
import type { Goal, GoalType } from "@/hooks/useGoals";
import { ofGoal } from "@/hooks/useGoals";
import type { Bet } from "@/types/betting";
import { betAmountIn, betProfitIn } from "@/components/mybets/journalModel";
import {
  checkBet,
  involves,
  migrateStatus,
  readRiskStatuses,
  type RiskStatus,
} from "@/components/risk/v4/riskModel";

/* ── Formatting ── */
const int = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 });
const dec = (n: number, d = 2) =>
  n.toLocaleString("uk-UA", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
export const num = (n: number) => int.format(Math.round(n)).replace(/\s/g, " ");
export const uah = (n: number) => `${n < 0 ? "−" : ""}${num(Math.abs(n))} ₴`;
export type Cur = "₴" | "$";
export const curOf = (g: { currency?: string }): Cur =>
  g.currency === "USD" ? "$" : "₴";
export const money = (n: number, c: Cur = "₴") =>
  `${n < 0 ? "−" : ""}${num(Math.abs(n))} ${c}`;
export const odds = (n: number) => dec(n, 2);
export const pct = (n: number) =>
  `${n < 0 ? "−" : ""}${Math.abs(n) >= 10 || Number.isInteger(n) ? Math.round(Math.abs(n)) : dec(Math.abs(n), 1)}%`;
export const mult = (n: number) => `×${dec(n, 1)}`;

const plural = (n: number, a: string, b: string, c: string) => {
  const x = Math.abs(n) % 10,
    y = Math.abs(n) % 100;
  if (x === 1 && y !== 11) return a;
  if (x >= 2 && x <= 4 && (y < 12 || y > 14)) return b;
  return c;
};
export const recWord = (n: number) => plural(n, "запис", "записи", "записів");
export const stepWord = (n: number) => plural(n, "крок", "кроки", "кроків");
export const winWord = (n: number) =>
  plural(n, "виграш", "виграші", "виграшів");
export const dayWord = (n: number) => plural(n, "день", "дні", "днів");
export const devWord = (n: number) =>
  plural(n, "відхилення", "відхилення", "відхилень");
export const goalWord = (n: number) => plural(n, "ціль", "цілі", "цілей");

export const dayMonth = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("uk-UA", { day: "numeric", month: "short" });
};
/** Local calendar day, YYYY-MM-DD. */
export const dayKey = (d: Date | string) => {
  const x = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(x.getTime())) return "";
  const m = String(x.getMonth() + 1).padStart(2, "0");
  const dd = String(x.getDate()).padStart(2, "0");
  return `${x.getFullYear()}-${m}-${dd}`;
};
const betDay = (b: Bet) => dayKey(b.date || b.createdAt || "");

/* ── Types ── */
export const TYPE_LABEL: Record<GoalType, string> = {
  amount: "Сума",
  roi: "ROI",
  winrate: "Відсоток перемог",
  ladder: "Прогресія",
};
export const TYPES: GoalType[] = ["amount", "roi", "winrate", "ladder"];
export const TYPE_CARD: Record<
  GoalType,
  { title: string; desc: string; short: string; ex: string }
> = {
  amount: {
    title: "Сума",
    desc: "Дійти до суми прибутку за прив’язаними записами",
    short: "Дійти до суми прибутку",
    ex: "Напр.: Банк 100 000 ₴",
  },
  roi: {
    title: "ROI",
    desc: "Тримати прибутковість на рівні, можна з дедлайном",
    short: "Тримати прибутковість",
    ex: "Напр.: ROI 15% до кінця року",
  },
  winrate: {
    title: "Відсоток перемог",
    desc: "Частка виграних серед прив’язаних ставок",
    short: "Частка виграних ставок",
    ex: "Напр.: Вінрейт 60% на CS2",
  },
  ladder: {
    title: "Прогресія",
    desc: "Від старту до цілі кроками — всім банком кроку",
    short: "Від старту до цілі кроками",
    ex: "Напр.: 1 000 → 100 000 ₴",
  },
};

export const isDone = (g: Goal) => g.status !== "active";
/** The minimum of settled records before a ROI / win-rate goal is judged. */
export const MIN_SAMPLE = 30;

/* ── Linked records ── */
const settledOf = (bs: Bet[]) =>
  bs.filter((b) => b.result === "Win" || b.result === "Loss");
type BetCur = "USD" | "UAH";
/** Stake in the goal's currency: a $ goal counts a $ record in its own dollars. */
export const stakeOf = (b: Bet, cur: BetCur = "UAH") => betAmountIn(b, cur);
const profitOf = (b: Bet, cur: BetCur = "UAH") =>
  b.result === "Win"
    ? (betProfitIn(b, cur) ?? 0) || (Number(b.odds) - 1) * stakeOf(b, cur)
    : b.result === "Loss"
      ? -stakeOf(b, cur)
      : 0;

export interface Linked {
  all: Bet[];
  settled: number;
  wins: number;
  profit: number;
  staked: number;
  avgOdds: number;
}
export function linkedOf(goal: Goal, bets: Bet[]): Linked {
  const all = bets.filter((b) => ofGoal(goal, b));
  const gc: BetCur = goal.currency === "USD" ? "USD" : "UAH";
  const st = settledOf(all);
  const wins = st.filter((b) => b.result === "Win").length;
  return {
    all,
    settled: st.length,
    wins,
    profit: st.reduce((s, b) => s + profitOf(b, gc), 0),
    staked: st.reduce((s, b) => s + stakeOf(b, gc), 0),
    avgOdds: st.length
      ? st.reduce((s, b) => s + (Number(b.odds) || 0), 0) / st.length
      : 0,
  };
}

/* ── Ladder ── */
export interface LadderBar {
  n: number;
  from: number;
  to: number;
  state: "done" | "cur" | "plan";
  odds?: number;
  at?: string;
  mark?: string;
  /** won above the goal's max odds — counted, flagged «!» */
  over?: boolean;
  /** what the step was on */
  pick?: string;
  pickGame?: string;
  /** closed early (cash-out) */
  cashout?: boolean;
  /** restarted from a smaller bank after a cash-out */
  afterCashout?: boolean;
}
export interface Milestone {
  label: string;
  value: number;
  step: number;
  next: boolean;
  reached: boolean;
  target: boolean;
}
export interface LadderVm {
  cur: Cur;
  start: number;
  target: number;
  bank: number;
  done: number;
  total: number;
  min: number;
  max: number;
  stake: number;
  afterMin: number;
  afterMax: number;
  mult: number;
  left: number;
  bars: LadderBar[];
  milestones: Milestone[];
  nextMs: Milestone | null;
  winsToNext: number;
  /** Estimated chance (0..1) to reach the target / the next milestone. */
  chance: number;
  chanceNext: number | null;
  estOdds: number;
  /** User's own records in the goal's odds range. */
  ownN: number;
  ownWr: number | null;
  strict: boolean;
}
const MULTS = [2, 4, 10, 20, 50, 100];
/** Bookmaker margin: a fair price is a bit lower than the odds say. */
const MARGIN = 0.95;

export function ladderVm(goal: Goal, allBets: Bet[]): LadderVm {
  const start = goal.startAmount || 0;
  const target = goal.targetLadderAmount || 0;
  const min = goal.minOdds || 1.3;
  const max = goal.maxOdds || 2;
  const steps = goal.steps || [];
  const done = Math.min(goal.currentStep || 0, steps.length || Infinity);
  const total = Math.max(goal.totalSteps || steps.length || 0, done);
  const bank = goal.currentBank ?? steps[done]?.startAmount ?? start;
  const est = goal.avgOdds || min;
  // bars: each step from its stake to the next step's stake (the last one — to the target)
  const bars: LadderBar[] = [];
  for (let i = 0; i < total; i++) {
    const s = steps[i];
    const from = s?.startAmount ?? (bars[i - 1]?.to || start);
    const to =
      steps[i + 1]?.startAmount ?? (i === total - 1 ? target : from * est);
    bars.push({
      n: i + 1,
      from,
      to: Math.min(to, Math.max(target, to)),
      state: i < done ? "done" : i === done ? "cur" : "plan",
      odds: s?.actualOdds,
      pick: i < done ? s?.pick : undefined,
      pickGame: i < done ? s?.pickGame : undefined,
      cashout: i < done ? !!s?.cashout : undefined,
      afterCashout: i === done ? !!s?.afterCashout : undefined,
      at: s?.completedAt,
      over:
        i < done &&
        (!!s?.overOdds || (!!s?.actualOdds && s.actualOdds > max + 1e-9)),
    });
  }
  const ms: Milestone[] = [];
  for (const m of MULTS) {
    const v = start * m;
    if (v >= target * 0.98) break;
    const i = bars.findIndex((b) => b.to >= v);
    if (i < 0) continue;
    ms.push({
      label: `×${m}`,
      value: bars[i].to,
      step: i + 1,
      next: false,
      reached: i < done,
      target: false,
    });
    bars[i].mark = `×${m}`;
  }
  ms.push({
    label: "Ціль",
    value: target,
    step: total,
    next: false,
    reached: bank >= target,
    target: true,
  });
  if (bars.length) bars[bars.length - 1].mark = "★";
  const nextMs = ms.find((m) => !m.reached) || null;
  if (nextMs) nextMs.next = true;
  const cur = steps[done];
  const stake = cur?.startAmount ?? bank;
  // the user's own win rate in the goal's odds range, once there is enough of it
  const own = settledOf(allBets).filter(
    (b) => Number(b.odds) >= min && Number(b.odds) <= max,
  );
  const ownWins = own.filter((b) => b.result === "Win").length;
  const ownWr = own.length >= MIN_SAMPLE ? ownWins / own.length : null;
  const p = ownWr ?? Math.min(0.97, MARGIN / est);
  const left = Math.max(total - done, 0);
  return {
    cur: curOf(goal),
    start,
    target,
    bank,
    done,
    total,
    min,
    max,
    stake,
    afterMin: cur?.minPlannedAmount ?? stake * min,
    afterMax: cur?.maxPlannedAmount ?? stake * max,
    mult: start ? bank / start : 1,
    left: Math.max(target - bank, 0),
    bars,
    milestones: ms,
    nextMs,
    winsToNext: nextMs ? Math.max(nextMs.step - done, 0) : 0,
    chance: Math.pow(p, left),
    chanceNext:
      nextMs && !nextMs.target
        ? Math.pow(p, Math.max(nextMs.step - done, 0))
        : null,
    estOdds: est,
    ownN: own.length,
    ownWr,
    strict: true,
  };
}
/** «≈6» of 100: whole numbers, «<1» below one. */
export const of100 = (p: number) =>
  p * 100 < 1 ? "<1" : `≈${Math.round(p * 100)}`;

/* ── Today's limit ── */
export function todayCount(goal: Goal, bets: Bet[]) {
  const t = dayKey(new Date());
  return bets.filter((b) => ofGoal(goal, b) && betDay(b) === t).length;
}

/* ── Pace ── */
const daysLeft = (iso?: string) => {
  if (!iso) return null;
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return null;
  return Math.ceil((d - Date.now()) / 86_400_000);
};

export type Tone = "green" | "amber" | "red" | "blue" | "plain" | "dark";
export interface CardVm {
  goal: Goal;
  kind: string;
  name: string;
  val: string;
  valRed: boolean;
  of: string;
  sub: string;
  ring: { p: number; label: string; color: string; aria: string };
  pace: { icon: string; text: string; tone: Tone };
  next: string | null;
  recs: number;
  /** linked records still waiting for a result, newest first */
  pending: Bet[];
  devs: number;
  ladder?: LadderVm;
}

const ringColor = (p: number, behind: boolean) =>
  behind ? "#e2a514" : p >= 1 ? "#3ddc84" : "#3ddc84";

export function cardVm(goal: Goal, bets: Bet[], devs: number): CardVm {
  const L = linkedOf(goal, bets);
  const M = (n: number) => money(n, curOf(goal));
  const kind = TYPE_LABEL[goal.type];
  const left = daysLeft(goal.deadline);
  const term = goal.deadline ? `до ${dayMonth(goal.deadline)}` : "без терміну";
  const pending = L.all
    .filter((b) => b.result === "Pending")
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const base = {
    goal,
    kind,
    name: goal.name,
    recs: L.all.length,
    pending,
    devs,
  };
  const paused = goal.paused
    ? {
        icon: "❚❚",
        text: `На паузі з ${dayMonth(goal.pausedAt) || "—"}${goal.pauseUntil ? ` до ${dayMonth(goal.pauseUntil)}` : ""} · ліміти й темп не рахуються`,
        tone: "plain" as Tone,
      }
    : null;

  if (goal.type === "ladder") {
    const l = ladderVm(goal, bets);
    const p = l.total ? l.done / l.total : 0;
    return {
      ...base,
      ladder: l,
      val: M(l.bank),
      valRed: false,
      of: `із ${M(l.target)}`,
      sub:
        l.done === 0 && !L.all.length
          ? `Крок 1 з ${l.total} · ще не почата`
          : `Крок ${Math.min(l.done + 1, l.total)} з ${l.total} · ${term}`,
      ring: {
        p,
        label: `${l.done}/${l.total}`,
        color: "#3ddc84",
        aria: `Виконано ${l.done} ${stepWord(l.done)} з ${l.total}`,
      },
      pace:
        paused ||
        (l.nextMs && !l.nextMs.target
          ? {
              icon: "↑",
              text: `До ${l.nextMs.label} — ${l.winsToNext} ${winWord(l.winsToNext)}`,
              tone: "plain",
            }
          : {
              icon: "★",
              text: `До цілі — ${l.left > 0 ? `${l.total - l.done} ${winWord(l.total - l.done)}` : "досягнуто"}`,
              tone: "plain",
            }),
      next: null,
    };
  }

  if (goal.type === "amount") {
    const cur = goal.currentAmount ?? L.profit;
    const target = goal.targetAmount || 0;
    const p = target > 0 ? Math.max(0, Math.min(cur / target, 1)) : 0;
    const rest = Math.max(target - cur, 0);
    const startedDays = Math.max(
      1,
      (Date.now() - new Date(goal.createdAt || Date.now()).getTime()) /
        86_400_000,
    );
    const perDay = cur > 0 ? cur / startedDays : 0;
    const eta = perDay > 0 ? Math.ceil(rest / perDay) : null;
    const behind = left != null && eta != null && eta > left;
    let pace: CardVm["pace"];
    if (p >= 1) pace = { icon: "✓", text: "Ціль досягнуто", tone: "green" };
    else if (left != null && left < 0)
      pace = { icon: "!", text: "Термін минув", tone: "red" };
    else if (behind)
      pace = {
        icon: "↘",
        text: `Не встигаєте: за темпом ≈ ${eta} ${dayWord(eta!)}, лишилось ${left}`,
        tone: "red",
      };
    else if (eta != null)
      pace = {
        icon: "↗",
        text: `За поточним темпом ≈ ${eta < 14 ? `${eta} ${dayWord(eta)}` : `${Math.round(eta / 7)} тижн.`}`,
        tone: "green",
      };
    else
      pace = {
        icon: "i",
        text: L.settled
          ? "Прибуток поки в мінусі — темп порахуємо з плюсом"
          : "Прив’яжіть записи — порахуємо темп",
        tone: "blue",
      };
    return {
      ...base,
      val: M(cur),
      valRed: cur < 0,
      of: `із ${M(target)}`,
      sub: goal.deadline ? `До ${dayMonth(goal.deadline)}` : "Без терміну",
      ring: {
        p,
        label: `${Math.round(p * 100)}%`,
        color: ringColor(p, behind),
        aria: `Виконано ${Math.round(p * 100)}%`,
      },
      pace: paused || pace,
      next: rest > 0 ? `Далі: до цілі ${M(rest)}` : null,
    };
  }

  // ROI / win rate
  const isRoi = goal.type === "roi";
  const cur = isRoi
    ? L.staked
      ? (L.profit / L.staked) * 100
      : (goal.currentROI ?? 0)
    : L.settled
      ? (L.wins / L.settled) * 100
      : (goal.currentWinRate ?? 0);
  const target = (isRoi ? goal.targetROI : goal.targetWinRate) || 0;
  const few = L.settled < MIN_SAMPLE;
  const gap = target - cur;
  const p = target > 0 ? Math.max(0, Math.min(cur / target, 1)) : 0;
  let pace: CardVm["pace"];
  let next: string | null = null;
  if (few) {
    const be = L.avgOdds > 1 ? Math.round(100 / L.avgOdds) : null;
    pace = {
      icon: "i",
      text: `Рахуємо з ${MIN_SAMPLE} записів${!isRoi && be ? `. На коеф. ${odds(L.avgOdds)} беззбитковість — ${be}%` : ""}`,
      tone: "blue",
    };
    next = `Далі: ще ${MIN_SAMPLE - L.settled} ${recWord(MIN_SAMPLE - L.settled)} до першої оцінки`;
  } else if (gap <= 0)
    pace = { icon: "✓", text: "Тримаєте ціль", tone: "green" };
  else if (left != null && left > 0) {
    pace = {
      icon: "↘",
      text: `Відстаєте на ${Math.round(gap)} в.п. · лишилось ${left} ${dayWord(left)}`,
      tone: "red",
    };
    next = `Потрібно +${odds(gap / left).replace(/,?0+$/, "")} п.п. щодня`;
  } else
    pace = {
      icon: "↘",
      text: `Нижче цілі на ${Math.round(gap)} в.п.`,
      tone: "amber",
    };
  return {
    ...base,
    val: pct(cur),
    valRed: isRoi && cur < 0,
    of: `ціль ${isRoi && target > 0 ? "+" : ""}${pct(target)}`,
    sub: isRoi
      ? `${L.settled} ${L.settled === 1 ? "розрахований" : "розрахованих"} · оцінка з ${MIN_SAMPLE}`
      : `${goal.minOdds ? `Коеф. від ${odds(goal.minOdds)} · ` : ""}${L.settled} з ${MIN_SAMPLE} записів`,
    ring: few
      ? {
          p: L.settled / MIN_SAMPLE,
          label: `${L.settled}/${MIN_SAMPLE}`,
          color: "#aab0bd",
          aria: `Розраховано ${L.settled} з ${MIN_SAMPLE} потрібних`,
        }
      : {
          p,
          label: `${Math.round(p * 100)}%`,
          color: gap > 0 ? "#ff8a7a" : "#3ddc84",
          aria: `Виконано ${Math.round(p * 100)}%`,
        },
    pace: paused || pace,
    next,
  };
}

/* ── Discipline: 14 days of the goals' rules ── */
export type RuleKey = "limit" | "odds" | "risk";
export interface RuleRow {
  key: RuleKey;
  title: string;
  ok: number;
  of: number;
  note: string;
  last?: { day: string; bet: Bet; goal: Goal; text: string };
}
export interface Discipline {
  days: {
    key: string;
    d: number;
    state: "ok" | "bad" | "none";
    today: boolean;
  }[];
  devs: number;
  activeDays: number;
  rules: RuleRow[];
  /** Deviations per goal id, for the cards. */
  perGoal: Map<string, number>;
}

interface RiskyTeamLite {
  name: string;
  status?: string;
}
const readRiskyTeams = (): RiskyTeamLite[] => {
  try {
    const v = JSON.parse(localStorage.getItem("admin_risky_teams") || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

export function discipline(goals: Goal[], bets: Bet[]): Discipline {
  // by the local id or the backend one, always as text: a stored id can be a
  // number, and looking it up by its text form used to crash the screen
  const byId = new Map<string, Goal>();
  for (const g of goals) {
    if (g._backendId) byId.set(String(g._backendId), g);
  }
  for (const g of goals) byId.set(String(g.id), g);
  const goalFor = (b: Bet) =>
    b.goalId ? byId.get(String(b.goalId)) : undefined;
  const today = new Date();
  const keys: string[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    keys.push(dayKey(d));
  }
  const inWin = new Set(keys);
  const linked = bets.filter((b) => {
    const g = goalFor(b);
    return g && !g.paused && inWin.has(betDay(b));
  });
  const statuses = readRiskStatuses();
  const teams = readRiskyTeams();
  const statusOf = (t: RiskyTeamLite): RiskStatus | undefined => {
    const n = migrateStatus(t.status, statuses);
    return statuses.find((s) => s.name === n);
  };
  const bad = new Map<string, Set<RuleKey>>();
  const mark = (day: string, k: RuleKey) =>
    (bad.get(day) || bad.set(day, new Set()).get(day)!).add(k);
  const perGoal = new Map<string, number>();
  const last: Partial<Record<RuleKey, RuleRow["last"]>> = {};
  let devs = 0;
  const hit = (k: RuleKey, b: Bet, g: Goal, text: string) => {
    const day = betDay(b);
    mark(day, k);
    devs++;
    perGoal.set(g.id, (perGoal.get(g.id) || 0) + 1);
    const prev = last[k];
    if (!prev || prev.day <= day) last[k] = { day, bet: b, goal: g, text };
  };
  // the daily limit: the bets past the limit on a day are the deviations
  const perDayGoal = new Map<string, { g: Goal; list: Bet[] }>();
  for (const b of linked) {
    const g = goalFor(b);
    if (!g) continue;
    const k = `${g.id}|${betDay(b)}`;
    const slot = perDayGoal.get(k);
    if (slot) slot.list.push(b);
    else perDayGoal.set(k, { g, list: [b] });
  }
  for (const { g, list } of perDayGoal.values()) {
    const lim = g.betsPerDay || 0;
    if (lim > 0 && list.length > lim)
      list
        .slice(lim)
        .forEach((b) =>
          hit("limit", b, g, `${list.length} при ліміті ${lim} · ${g.name}`),
        );
  }
  for (const b of linked) {
    const g = goalFor(b);
    if (!g) continue;
    const o = Number(b.odds) || 0;
    const lo = g.minOdds,
      hi = g.type === "ladder" || g.type === "winrate" ? g.maxOdds : undefined;
    if (
      (g.type === "ladder" || g.type === "winrate") &&
      o > 0 &&
      ((lo && o < lo) || (hi && o > hi))
    )
      hit(
        "odds",
        b,
        g,
        `${odds(o)} при ${lo && o < lo ? `мінімумі ${odds(lo)}` : `максимумі ${odds(hi!)}`} · ${g.name}`,
      );
    for (const t of teams) {
      if (!involves(b, t)) continue;
      const s = statusOf(t);
      if (s && checkBet(s, b, t) === "violate") {
        hit("risk", b, g, `${t.name} — «${s.name}» · ${g.name}`);
        break;
      }
    }
  }
  const betDays = new Set(linked.map(betDay));
  const tKey = dayKey(today);
  const days = keys.map((k) => ({
    key: k,
    d: Number(k.slice(8)),
    state: (bad.has(k) ? "bad" : betDays.has(k) ? "ok" : "none") as
      "ok" | "bad" | "none",
    today: k === tKey,
  }));
  const of = betDays.size;
  const okFor = (k: RuleKey) =>
    of - [...bad.values()].filter((s) => s.has(k)).length;
  const limGoals = goals.filter((g) => !isDone(g) && g.betsPerDay);
  const lims = [...new Set(limGoals.map((g) => g.betsPerDay!))];
  const noteOf = (k: RuleKey, fallback: string) => {
    const l = last[k];
    return l ? `${dayMonth(l.day)}: ${l.text}` : fallback;
  };
  const names = (gs: Goal[]) =>
    gs
      .slice(0, 2)
      .map((g) => TYPE_LABEL[g.type])
      .join(", ");
  const rules: RuleRow[] = [
    {
      key: "limit",
      title:
        lims.length === 1
          ? `До ${lims[0]} ставок на день`
          : "Ліміт ставок на день",
      ok: okFor("limit"),
      of,
      note: noteOf(
        "limit",
        limGoals.length
          ? `без порушень · ${names(limGoals)}`
          : "ліміт не задано",
      ),
      last: last.limit,
    },
    {
      key: "odds",
      title: "Коефіцієнти з правил",
      ok: okFor("odds"),
      of,
      note: noteOf("odds", "усі записи в діапазоні"),
      last: last.odds,
    },
    {
      key: "risk",
      title: "Статуси команд у «Ризиках»",
      ok: okFor("risk"),
      of,
      note: noteOf(
        "risk",
        teams.length ? "без порушень" : "реєстр команд порожній",
      ),
      last: last.risk,
    },
  ];
  return { days, devs, activeDays: of, rules, perGoal };
}

/* ── Sorting ── */
export type SortKey = "main" | "risk" | "progress" | "deadline";
export const SORTS: { k: SortKey; l: string }[] = [
  { k: "main", l: "Спершу основна" },
  { k: "risk", l: "Під загрозою" },
  { k: "progress", l: "За прогресом" },
  { k: "deadline", l: "Ближчий дедлайн" },
];
export function sortCards(list: CardVm[], k: SortKey) {
  const threat = (c: CardVm) =>
    (c.pace.tone === "red" ? 2 : c.pace.tone === "amber" ? 1 : 0) +
    (c.devs ? 1 : 0);
  const arr = [...list];
  arr.sort((a, b) => {
    if (k === "risk") return threat(b) - threat(a);
    if (k === "progress") return b.ring.p - a.ring.p;
    if (k === "deadline") {
      const da = a.goal.deadline ? Date.parse(a.goal.deadline) : Infinity;
      const db = b.goal.deadline ? Date.parse(b.goal.deadline) : Infinity;
      return da - db;
    }
    return (
      Number(!!b.goal.isPrimary) - Number(!!a.goal.isPrimary) ||
      Number(!!a.goal.paused) - Number(!!b.goal.paused)
    );
  });
  return arr;
}

/**
 * Round sums for the guide lines behind the ladder chart: up to two, in the
 * upper part where they stay clear of «ви тут» on the first steps.
 * `at` is the place between the first bar (0) and the last one (1).
 */
export function ladderLevels(
  bars: Pick<LadderBar, "to">[],
): { value: number; at: number }[] {
  const N = bars.length;
  if (N < 4) return [];
  const out: { value: number; at: number }[] = [];
  const top = bars[N - 1].to;
  for (let p = Math.floor(Math.log10(top)); p >= 0; p--)
    for (const k of [5, 2, 1]) {
      const value = k * 10 ** p;
      const i = bars.findIndex((b) => b.to >= value);
      if (i < 1 || value >= top) continue;
      const a = bars[i - 1].to;
      const b = bars[i].to;
      const at = (i - 1 + (b > a ? (value - a) / (b - a) : 1)) / (N - 1);
      const last = out[out.length - 1];
      if (at < 0.6 || at > 0.88 || (last && last.at - at < 0.13)) continue;
      out.push({ value, at });
      if (out.length === 2) return out;
    }
  return out;
}
