// «Додати запис» v4: pure helpers (markets, stakes, checks, history, header stats).
import type { Bet } from "@/types/betting";
import { journalProfit } from "@/components/mybets/journalModel";
import type { CS2Strategy } from "@/types/strategy";
import { rulesOf } from "@/components/strategy/strategyView";
import { getBetTypeLabel } from "@/lib/utils/betTypeOptions";
import type { Trust } from "@/components/telegram/v4/tgModel";

const nf = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2 });
export const num = (n: number) => nf.format(Math.round(n)).replace(/\s/g, " ");
export const cur = (c: string) => (c === "USD" ? "$" : "₴");
export const money = (n: number, c = "UAH") =>
  `${n < 0 ? "−" : ""}${nf2.format(Math.abs(n)).replace(/\s/g, " ")} ${cur(c)}`;
export const moneyR = (n: number, c = "UAH") =>
  `${n < 0 ? "−" : ""}${num(Math.abs(n))} ${cur(c)}`;
export const signed = (n: number, c = "UAH") =>
  `${n > 0 ? "+" : n < 0 ? "−" : ""}${num(Math.abs(n))} ${cur(c)}`;
export const o2 = (n: number) => n.toFixed(2).replace(".", ",");
export const pct = (n: number, d = 1) =>
  `${n.toFixed(d).replace(".", ",").replace(/,0$/, "")}%`;
export const parseNum = (v: string) => parseFloat(String(v).replace(",", "."));

/** «NAVI», «EF» — for tight places. */
export function shortTeam(name: string) {
  const map: Record<string, string> = {
    "natus vincere": "NAVI",
    "eternal fire": "EF",
    "team spirit": "Spirit",
    "virtus pro": "VP",
    "virtus.pro": "VP",
  };
  return map[(name || "").toLowerCase()] || name;
}
export function initials(name: string) {
  const w = (name || "?")
    .replace(/^team\s+/i, "")
    .split(/\s+/)
    .filter(Boolean);
  return (
    w.length > 1 ? w[0][0] + w[1][0] : (w[0] || "?").slice(0, 2)
  ).toUpperCase();
}

/* ── ринки ── */
export type MarketKey = "win" | "hc" | "tot" | "map1" | "map2" | "map3";
export const isMapMarket = (k: MarketKey) => k.startsWith("map");
export function quickMarkets(format: string, game: string) {
  const maps =
    format === "BO1" ? 0 : format === "BO5" ? 3 : format === "BO2" ? 2 : 3;
  const list: { k: MarketKey; l: string }[] = [
    { k: "win", l: "Перемога в матчі" },
  ];
  if (format !== "BO1") {
    list.push({ k: "hc", l: "Фора" });
    list.push({ k: "tot", l: "Тотал карт" });
  }
  if (game !== "Dota2")
    for (let i = 1; i <= maps; i++)
      list.push({ k: `map${i}` as MarketKey, l: `Карта ${i}` });
  return list;
}
export function marketOf(betType: string): MarketKey | "other" | "" {
  if (!betType) return "";
  if (betType === "Match Winner") return "win";
  if (/^Handicap [+-]\d\.5$/.test(betType)) return "hc";
  if (/^Total Maps (Over|Under) 2\.5$/.test(betType)) return "tot";
  const m = betType.match(/^Map([123])_MapWinner$/);
  if (m) return `map${m[1]}` as MarketKey;
  return "other";
}
export const HC_LINES = ["-1.5", "+1.5", "-2.5", "+2.5"];
export const lineLabel = (l: string) => l.replace("-", "−");

/** «Natus Vincere — перемога в матчі», «Тотал карт: більше 2.5». */
export function pickText(betType: string, selection: string, format = "BO3") {
  if (!betType) return "";
  const t = betType;
  if (t === "Match Winner") return `${selection} — перемога в матчі`;
  const hc = t.match(/^Handicap ([+-]\d\.5)$/);
  if (hc) return `${selection} — фора ${lineLabel(hc[1])}`;
  const tot = t.match(/^Total Maps (Over|Under) 2\.5$/);
  if (tot) return `Тотал карт: ${tot[1] === "Over" ? "більше" : "менше"} 2.5`;
  const mw = t.match(/^Map(\d)_MapWinner$/);
  if (mw) return `Карта ${mw[1]}: ${selection} — перемога`;
  const fb = t.match(/^Map(\d)_First Blood$/);
  if (fb) return `Карта ${fb[1]}: ${selection} — перша кров`;
  const ro = t.match(/^Map(\d)_Roshan$/);
  if (ro) return `Карта ${ro[1]}: ${selection} — перший Рошан`;
  const nt = t.match(/^Map(\d)_MapW_NoOT$/);
  if (nt) return `Карта ${nt[1]}: ${selection} — перемога без ОТ`;
  const mhc = t.match(/^Map(\d)_HC_T([12])([+-]\d\.5)$/);
  if (mhc)
    return `Карта ${mhc[1]}: ${selection} — фора ${lineLabel(mhc[3])} раунду`;
  const mtot = t.match(/^Map(\d)_TOT_([UO])(\d+\.5)$/);
  if (mtot)
    return `Карта ${mtot[1]}: тотал раундів ${mtot[2] === "O" ? "більше" : "менше"} ${mtot[3]}`;
  const label = getBetTypeLabel(t, format);
  return /тотал|менше|більше/i.test(label)
    ? label
    : `${selection} — ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}
/** Short label for express rows: «П1 NAVI», «ТБ 2,5 карти». */
export function pickShort(betType: string, selection: string) {
  if (betType === "Match Winner") return `П ${shortTeam(selection)}`;
  const hc = betType.match(/^Handicap ([+-]\d\.5)$/);
  if (hc) return `${shortTeam(selection)} ${lineLabel(hc[1])}`;
  const tot = betType.match(/^Total Maps (Over|Under) 2\.5$/);
  if (tot) return `${tot[1] === "Over" ? "ТБ" : "ТМ"} 2,5 карти`;
  return pickText(betType, selection);
}

/* ── сума ── */
export interface QuickStake {
  v: number;
  l: string;
  hint: string;
}
export function quickStakes(
  last: number,
  bank: number,
  halfKelly: number,
): QuickStake[] {
  const out: QuickStake[] = [];
  if (last > 0) out.push({ v: last, l: num(last), hint: "як минулого разу" });
  if (bank > 0)
    for (const p of [1, 2, 3]) {
      const v = Math.round((bank * p) / 100);
      if (v > 0 && !out.some((o) => o.v === v))
        out.push({ v, l: num(v), hint: `${p}% банку` });
    }
  if (halfKelly > 0 && !out.some((o) => o.v === Math.round(halfKelly)))
    out.push({ v: Math.round(halfKelly), l: num(halfKelly), hint: "Келлі ½" });
  return out;
}
/** Express: 0,8% / 1,7% / 2,5% / 4,2% steps around a round sum. */
export function expressStakes(bank: number): QuickStake[] {
  if (bank <= 0) return [];
  const raw = [0.008, 0.017, 0.025, 0.042].map((p) => bank * p);
  const step = bank > 20000 ? 100 : bank > 2000 ? 50 : 10;
  const vals = [
    ...new Set(raw.map((v) => Math.max(step, Math.round(v / step) * step))),
  ];
  return vals.map((v, i) => ({
    v,
    l: num(v),
    hint: `${pct((v / bank) * 100)}${i === 1 ? " · рекомендовано" : ""}`,
  }));
}
export function lastStake(bets: Bet[]) {
  const b = [...bets]
    .filter((x) => (x.originalAmount ?? x.amount) > 0)
    .sort((a, b) => stamp(b) - stamp(a))[0];
  return b ? Number(b.originalAmount ?? b.amount) : 0;
}

/* ── час і дати ── */
export const stamp = (b: Bet) => {
  const t = new Date(b.createdAt || b.date).getTime();
  return Number.isFinite(t) ? t : 0;
};
export const dd = (t: number) => {
  const d = new Date(t);
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`;
};
export function whenText(date: string, time?: string, now = new Date()) {
  if (!date) return "";
  const d = new Date(`${date.split("T")[0]}T00:00:00`);
  const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((d.getTime() - t0.getTime()) / 86400000);
  const day =
    diff === 0
      ? "сьогодні"
      : diff === 1
        ? "завтра"
        : diff === -1
          ? "вчора"
          : `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`;
  return time ? `${day} ${time}` : day;
}
export const profitOf = (b: Bet) =>
  b.result === "Win"
    ? Number(b.profit ?? (b.amount || 0) * ((b.odds || 1) - 1))
    : b.result === "Loss"
      ? -Math.abs(Number(b.profit ?? b.amount ?? 0)) || -(b.amount || 0)
      : 0;
const settledOf = (bets: Bet[]) =>
  bets
    .filter((b) => b.result === "Win" || b.result === "Loss")
    .sort((a, b) => stamp(b) - stamp(a));

/* ── шапка: чотири плитки ── */
export interface HeadStats {
  today: number;
  limit: number | null;
  strategy: string;
  month: number;
  pending: number;
  last7: ("W" | "L")[];
  streak: { n: number; win: boolean };
  plus7: number;
}
export function headStats(
  bets: Bet[],
  strategy: CS2Strategy | null,
  now = Date.now(),
  /** the money figures count only records of this currency, in it */
  c: "UAH" | "USD" = "UAH",
): HeadStats {
  const own = bets.filter((b) => (b.currency === "USD") === (c === "USD"));
  const today = new Date(now).toDateString();
  const sName = strategy?.name.trim() || "";
  const todayList = bets.filter(
    (b) =>
      new Date(b.createdAt || b.date).toDateString() === today &&
      (!sName || (b.strategy || "").trim() === sName),
  );
  const limit = strategy ? (rulesOf(strategy).limit?.perDay ?? null) : null;
  const month = own
    .filter((b) => now - stamp(b) <= 30 * 86400000)
    .reduce((s, b) => s + (journalProfit(b) ?? 0), 0);
  const pending = own
    .filter((b) => b.result === "Pending")
    .reduce(
      (s, b) =>
        s +
        (c === "USD"
          ? (b.originalAmount ??
            (b.amount || 0) / (Number(b.exchangeRate) || Infinity))
          : b.amount || 0),
      0,
    );
  const settled = settledOf(bets);
  const last7 = settled
    .slice(0, 7)
    .reverse()
    .map((b) => (b.result === "Win" ? "W" : "L")) as ("W" | "L")[];
  let n = 0;
  const first = settled[0]?.result;
  for (const b of settled) {
    if (b.result !== first) break;
    n++;
  }
  return {
    today: todayList.length,
    limit,
    strategy: sName,
    month,
    pending,
    last7,
    streak: { n, win: first === "Win" },
    plus7: last7.filter((x) => x === "W").length,
  };
}
export const ordinal = (n: number) => `${n}-й`;
export function streakText(s: HeadStats["streak"]) {
  if (!s.n) return "ще немає";
  return s.win
    ? `${s.n} поспіль`
    : `${s.n} ${s.n === 1 ? "мінус" : "мінуси"} поспіль`;
}

/* ── історія з командою ── */
export interface TeamHist {
  rows: { when: string; vs: string; p: number }[];
  wins: number;
  total: number;
  sum: number;
}
export function teamHistory(bets: Bet[], team: string): TeamHist | null {
  if (!team) return null;
  const low = team.toLowerCase();
  const list = settledOf(bets).filter((b) => {
    if (/^експрес/i.test(b.betType || "")) return false;
    const sel = (b.betType || "").split(" - ").pop()?.trim().toLowerCase();
    return sel === low;
  });
  if (!list.length) return null;
  const top = list.slice(0, 4);
  return {
    rows: top.map((b) => ({
      when: dd(stamp(b)),
      vs: shortTeam(
        (b.team1 || "").toLowerCase() === low ? b.team2 || "" : b.team1 || "",
      ),
      p: profitOf(b),
    })),
    wins: list.filter((b) => b.result === "Win").length,
    total: list.length,
    sum: list.reduce((s, b) => s + profitOf(b), 0),
  };
}

/* ── перевірки перед збереженням ── */
export type Tone = "ok" | "warn" | "bad";
export interface Check {
  tone: Tone;
  t: string;
  s: string;
}
export const TONE_COLOR: Record<Tone, string> = {
  ok: "#3ddc84",
  warn: "#f3d58a",
  bad: "#ff8a7a",
};
export interface CheckInput {
  strategy: CS2Strategy | null;
  violations: { message: string; mode?: "warn" | "block" }[];
  odds: number;
  format: string;
  todayN: number;
  express: boolean;
  risky: { name: string; status: string; level: string; notes: string }[];
  selection: string;
  tilt: { blocked: boolean; minutesLeft?: number; losses?: number };
  last3: ("W" | "L")[];
  source: { name: string; trust?: Trust; roi?: string } | null;
}
const TRUST_TXT: Record<Trust, string> = {
  trust: "Довіряю",
  careful: "Обережно",
  skip: "Не беру",
};
export function checksOf(x: CheckInput): Check[] {
  const out: Check[] = [];
  if (x.source && x.source.trust)
    out.push({
      tone:
        x.source.trust === "trust"
          ? "ok"
          : x.source.trust === "careful"
            ? "warn"
            : "bad",
      t:
        x.source.trust === "skip"
          ? `Ви позначили групу «Не беру»`
          : `Джерело: ${x.source.name} — «${TRUST_TXT[x.source.trust]}»`,
      s: x.source.roi || "позначка з екрана Telegram",
    });
  if (x.strategy) {
    const r = rulesOf(x.strategy);
    if (x.violations.length)
      for (const v of x.violations)
        out.push({
          tone: v.mode === "block" ? "bad" : "warn",
          t: `${x.strategy.name} — ${v.mode === "block" ? "поза стратегією" : "відхилення"}`,
          s: v.message,
        });
    else {
      const parts: string[] = [];
      if (r.odds)
        parts.push(
          `Коеф. ${r.odds.min != null ? o2(r.odds.min) : "…"}–${r.odds.max != null ? o2(r.odds.max) : "…"}`,
        );
      if (r.formats) parts.push(r.formats.list.join(", "));
      else if (x.format && !x.express) parts.push(x.format);
      if (r.limit)
        parts.push(
          `${ordinal(x.todayN + 1)} запис із ${r.limit.perDay} сьогодні`,
        );
      out.push({
        tone: "ok",
        t: `${x.strategy.name} — у межах`,
        s: parts.join(" · ") || "правила стратегії виконано",
      });
    }
  }
  const sel = x.selection.toLowerCase();
  for (const t of x.risky) {
    const mine = t.name.toLowerCase() === sel;
    const lvl = t.level;
    out.push({
      tone: mine
        ? lvl === "block"
          ? "bad"
          : lvl === "warn"
            ? "warn"
            : "ok"
        : "ok",
      t: mine
        ? `${t.name} — «${t.status}»`
        : `Суперник ${shortTeam(t.name)} — «${t.status}»`,
      s: mine
        ? t.notes
          ? `«${t.notes}»`
          : "ваше правило з реєстру"
        : "Нагадування з реєстру, на запис не впливає",
    });
  }
  if (x.strategy && rulesOf(x.strategy).tilt) {
    const word = (r: "W" | "L") => (r === "W" ? "виграш" : "програш");
    out.push(
      x.tilt.blocked
        ? {
            tone: "bad",
            t: "Тілт-захист активовано",
            s: `${x.tilt.losses ?? 3} програші поспіль · пауза ще ${x.tilt.minutesLeft ?? 0} хв`,
          }
        : {
            tone: "ok",
            t: "Тілт-захист",
            s: x.last3.length
              ? `Останні ${x.last3.length}: ${x.last3.map(word).join(" · ")} — пауза не потрібна`
              : "пауза не потрібна",
          },
    );
  }
  return out;
}
export const worst = (list: Check[]): Tone =>
  list.some((c) => c.tone === "bad")
    ? "bad"
    : list.some((c) => c.tone === "warn")
      ? "warn"
      : "ok";

/* ── впевненість 1–10 ↔ ймовірність ── */
export const confOfLevel = (n: number) => 24 + 5 * n;
export const levelOfConf = (c: string) => {
  const v = parseFloat(c);
  if (!Number.isFinite(v)) return 0;
  return Math.max(1, Math.min(10, Math.round((v - 24) / 5)));
};
