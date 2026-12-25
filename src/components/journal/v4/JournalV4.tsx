import { GameMark } from "@/components/risk/v4/GameTag";
import { gameLabel } from "@/components/risk/v4/riskModel";
// Журнал v4 — макети JournalWide (веб) і JournalMobile (телефон).
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { Bet } from "@/types/betting";
import type { ResultHint } from "@/components/mybets/JournalTable";
import {
  groupRows,
  hhmm,
  isExpress,
  keyOf,
  money,
  odds2,
  pct,
  recW,
  summary,
  teamsOf,
  tsOf,
  byOld,
  whenOf,
  winsW,
  amountOf,
  curOf,
  ddmm,
  marketOf,
  marketShort,
  eventsN,
  eventsW,
  matchTitle,
  pickOf,
  profitOf,
  type Cur,
} from "./journalV4Model";
import {
  JournalDetail,
  JournalDeleteDialog,
  JournalDetailSheet,
  MarkAllSheet,
  Logos,
  Status,
} from "./JournalV4Parts";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { openFeedback } from "@/components/shell/FeedbackDialog";
import { UserDataService } from "@/lib/userDataService";
import { csvCell } from "@/components/mybets/journalModel";
import { JournalCompactDialog } from "./JournalCompact";
import { JournalShareDialog } from "./JournalShare";
import "@/components/profile/v4/ProfileV4.css";
import "@/components/telegram/v4/TelegramV4.css";
import "./JournalV4.css";
import { LogoVersion, useTeamLogos } from "./teamLogos";

const PHONE = "(max-width: 640px)";
function useIsPhone() {
  const [p, setP] = useState(
    () => typeof window !== "undefined" && !!window.matchMedia?.(PHONE).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia?.(PHONE);
    if (!mq) return;
    const on = () => setP(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return p;
}

type Tab = "all" | "Pending" | "Win" | "Loss";
const TABS: [Tab, string, string][] = [
  ["all", "Усі", "Усі"],
  ["Pending", "Очікують", "Очікують"],
  ["Win", "Виграші", "Виграші"],
  ["Loss", "Програші", "Програші"],
];
const SIZES = [10, 20, 50];
const FOOT =
  "₴ і $ не підсумовуються; статистика вгорі — у вибраній валюті. MatchIQ — інструмент обліку, не букмекер: не приймає ставки. 21+ · Відповідальна гра: ліміти в Профілі.";

/* ── Filters, columns, search helpers ── */
interface Filters {
  period: "all" | "7" | "30" | "90";
  game: "all" | "CS2" | "Dota2";
  cur: "all" | "UAH" | "USD";
  cat: "all" | "single" | "express";
  big?: boolean;
}
const NO_FILTERS: Filters = {
  period: "all",
  game: "all",
  cur: "all",
  cat: "all",
};
const PERIOD_OPTS = [
  ["all", "Увесь час"],
  ["7", "Останні 7 днів"],
  ["30", "Останні 30 днів"],
  ["90", "Останні 3 місяці"],
] as const;
const GAME_OPTS = [
  ["all", "Усі ігри"],
  ["CS2", "CS2"],
  ["Dota2", "Dota 2"],
] as const;
const CUR_OPTS = [
  ["all", "Усі валюти"],
  ["UAH", "₴ UAH"],
  ["USD", "$ USD"],
] as const;
const CAT_OPTS = [
  ["all", "Усі записи"],
  ["single", "Ординари"],
  ["express", "Експреси"],
] as const;
const activeFilters = (f: Filters) =>
  (["period", "game", "cur", "cat"] as const).filter((k) => f[k] !== "all")
    .length + (f.big ? 1 : 0);
function passFilters(b: Bet, f: Filters) {
  if (f.period !== "all" && tsOf(b) < Date.now() - Number(f.period) * 864e5)
    return false;
  if (f.game !== "all" && (b.game === "Dota2" ? "Dota2" : "CS2") !== f.game)
    return false;
  if (f.cur !== "all" && curOf(b) !== f.cur) return false;
  if (f.cat === "express" && !isExpress(b)) return false;
  if (f.cat === "single" && isExpress(b)) return false;
  if (f.big && amountOf(b) <= 500) return false;
  return true;
}
const filterLabel = (f: Filters, cur: Cur) =>
  [
    f.cat === "express" ? "Експреси" : f.cat === "single" ? "Ординари" : "",
    f.big ? `Ставки > 500 ${cur === "USD" ? "$" : "₴"}` : "",
    f.period === "7"
      ? "Цей тиждень"
      : f.period !== "all"
        ? `${f.period} днів`
        : "",
    f.game !== "all" ? (f.game === "Dota2" ? "Dota 2" : "CS2") : "",
    f.cur !== "all" ? f.cur : "",
  ]
    .filter(Boolean)
    .join(" · ");
function matchQuery(b: Bet, q: string) {
  if (!q) return true;
  return [
    b.match,
    b.team1,
    b.team2,
    b.betType,
    b.selection,
    b.tournament,
    String(b.amount),
  ]
    .filter(Boolean)
    .some((x) => String(x).toLowerCase().includes(q));
}
/** Highlights the search match in a title. */
function Hl({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const i = text.toLowerCase().indexOf(q);
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="mq4j-hl">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}
type Col = "market" | "amount" | "status" | "profit" | "date" | "goal";
const COLS: [Col, string][] = [
  ["market", "Ринок"],
  ["amount", "Сума × коеф."],
  ["status", "Статус"],
  ["date", "Дата"],
  ["goal", "Ціль"],
  ["profit", "Прибуток"],
];
const DEFAULT_COLS: Col[] = ["market", "amount", "status", "profit"];
const WIDTH: Record<Col, string> = {
  market: "minmax(0, 1.1fr)",
  amount: "84px",
  status: "92px",
  date: "84px",
  goal: "minmax(0, 0.9fr)",
  profit: "96px",
};
function gridOf(cols: Set<Col>) {
  return [
    "56px",
    "minmax(0, 1.6fr)",
    ...COLS.filter(([c]) => cols.has(c)).map(([c]) => WIDTH[c]),
  ].join(" ");
}
function readCols(user: string): Set<Col> {
  const saved = UserDataService.getUserData<Col[]>(
    user,
    "journal_cols",
    DEFAULT_COLS,
  );
  return new Set(Array.isArray(saved) && saved.length ? saved : DEFAULT_COLS);
}
const writeCols = (user: string, c: Set<Col>) =>
  UserDataService.setUserDataSync(user, "journal_cols", [...c]);
const readRecent = (user: string) =>
  UserDataService.getUserData<string[]>(user, "journal_recent", []) || [];
const writeRecent = (user: string, r: string[]) =>
  UserDataService.setUserDataSync(user, "journal_recent", r);
function goalName(id?: string) {
  if (!id) return "";
  try {
    const user = localStorage.getItem("username") || "";
    const goals =
      UserDataService.getUserData<{ id: string; name: string }[]>(
        user,
        "goals",
        [],
      ) || [];
    return goals.find((g) => String(g.id) === String(id))?.name || "";
  } catch {
    return "";
  }
}
function useOffline() {
  const [off, setOff] = useState(
    () => typeof navigator !== "undefined" && navigator.onLine === false,
  );
  useEffect(() => {
    const on = () => setOff(false);
    const offF = () => setOff(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", offF);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", offF);
    };
  }, []);
  return off;
}

export interface JournalV4Props {
  bets: Bet[];
  currency: Cur;
  onCurrency: (c: Cur) => void;
  bank: number;
  username: string;
  resultHints: Record<string, ResultHint>;
  /** Filter from the URL: a goal or a strategy. */
  scope: { label: string; onClear: () => void } | null;
  onAdd: () => void;
  onMark: (b: Bet, r: "Win" | "Loss" | "Pending") => Promise<boolean>;
  onCashout: (b: Bet, returned: number) => Promise<Bet | null>;
  onDelete: (b: Bet) => Promise<void> | void;
  onShare: (b: Bet) => void;
  onRepeat: (b: Bet) => void;
  onNote: (b: Bet, note: string) => Promise<boolean>;
  loading?: boolean;
  /** Error code when the journal could not be loaded and nothing is cached. */
  error?: string;
  loadedAt?: number;
  onRetry?: () => void;
}

/** The game of a record, in front of its pick. */
const PickGame = ({ b }: { b: Bet }) =>
  b.game ? (
    <>
      <GameMark game={b.game} />
      <span className="mq4t-sr">{gameLabel(b.game)}: </span>
    </>
  ) : null;

export default function JournalV4(p: JournalV4Props) {
  const logos = useTeamLogos(p.bets);
  return (
    <LogoVersion.Provider value={logos}>
      <JournalV4Body {...p} />
    </LogoVersion.Provider>
  );
}

function JournalV4Body(p: JournalV4Props) {
  const phone = useIsPhone();
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [size, setSize] = useState(10);
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [markAll, setMarkAll] = useState(false);
  const [del, setDel] = useState<Bet | null>(null);
  const [share, setShare] = useState<Bet | null>(null);
  const [compact, setCompact] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const [cols, setCols] = useState<Set<Col>>(() => readCols(p.username));
  const [focus, setFocus] = useState(false);
  const [recent, setRecent] = useState<string[]>(() => readRecent(p.username));
  const offline = useOffline();
  const [busy, setBusy] = useState<string | null>(null);
  const cur = p.currency;

  const sum = useMemo(() => summary(p.bets, cur), [p.bets, cur]);
  const pending = useMemo(
    () => p.bets.filter((b) => b.result === "Pending").sort(byOld),
    [p.bets],
  );
  // the newest settled record — shown in the empty «Очікують результату» block
  const lastDone = useMemo(
    () =>
      p.bets
        .filter((b) => b.result === "Win" || b.result === "Loss")
        .sort((a, b) => byOld(b, a))[0],
    [p.bets],
  );
  const lastP = lastDone ? profitOf(lastDone) : null;

  const counts: Record<Tab, number> = {
    all: p.bets.length,
    Pending: pending.length,
    Win: p.bets.filter((b) => b.result === "Win").length,
    Loss: p.bets.filter((b) => b.result === "Loss").length,
  };
  const ql = q.trim().toLowerCase();
  const filtered = useMemo(() => {
    const byTab = p.bets.filter((b) =>
      tab === "all" ? b.result !== "Pending" : b.result === tab,
    );
    return byTab
      .filter((b) => matchQuery(b, ql) && passFilters(b, f))
      .sort((a, b) => byOld(b, a));
  }, [p.bets, tab, ql, f]);
  const nF = activeFilters(f);
  useEffect(() => setPage(1), [tab, ql, size, f]);
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const shown = filtered.slice((page - 1) * size, page * size);
  const groups = groupRows(shown, Date.now(), phone);
  const selBet =
    p.bets.find((b) => keyOf(b) === sel) || (!phone ? shown[0] : null) || null;
  const sheetBet = p.bets.find((b) => keyOf(b) === sheet) || null;

  const mark = async (b: Bet, r: "Win" | "Loss") => {
    if (offline) {
      toast.error("Немає мережі", {
        description: "Позначити результат можна, коли повернеться мережа.",
      });
      return;
    }
    setBusy(`${keyOf(b)}:${r}`);
    const ok = await p.onMark(b, r);
    setBusy(null);
    if (!ok) return;
    const profit =
      r === "Win" ? (Number(b.odds) - 1) * amountOf(b) : -amountOf(b);
    toast.success(`Записано: ${r === "Win" ? "виграш" : "програш"}`, {
      description: `${matchTitle(b)} · ${money(profit, curOf(b), true)}`,
      action: {
        label: "Скасувати",
        onClick: () => void p.onMark({ ...b, result: r }, "Pending"),
      },
      duration: 6000,
    });
  };

  const cashout = async (b: Bet, returned: number): Promise<boolean> => {
    if (offline) {
      toast.error("Немає мережі", {
        description: "Записати кешаут можна, коли повернеться мережа.",
      });
      return false;
    }
    const closed = await p.onCashout(b, returned);
    if (!closed) return false;
    toast.success("Кешаут записано", {
      description: `${matchTitle(b)} · ${money(returned - amountOf(b), curOf(b), true)}`,
      action: {
        label: "Скасувати",
        onClick: () => void p.onMark(closed, "Pending"),
      },
      duration: 6000,
    });
    return true;
  };

  /* ── Pieces ── */
  const curSeg = (
    <span className="mq4j-cur" role="group" aria-label="Валюта статистики">
      {(["UAH", "USD"] as Cur[]).map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={cur === c}
          onClick={() => p.onCurrency(c)}
        >
          {c === "UAH" ? "₴" : "$"}
        </button>
      ))}
    </span>
  );

  const formStrip = (
    <div className="mq4j-form">
      <span className="mq4j-row">
        <span className="mq4j-lab">
          Форма · розраховані{phone ? "" : " записи, старі ліворуч"}
        </span>
        {sum.streak && (
          <span className={`mq4j-streak${sum.streak.win ? " is-g" : " is-r"}`}>
            {!phone && <i />}
            Серія: {sum.streak.n}{" "}
            {sum.streak.win ? winsW(sum.streak.n) : "програші"}
            {phone ? "" : " поспіль"}
          </span>
        )}
      </span>
      {sum.form.length === 0 && (
        <span className="mq4j-fempty">
          Тут з’являться останні 9 розрахованих записів — позначте результат
          першого.
        </span>
      )}
      <span className="mq4j-fbars">
        {sum.form.map(({ b, profit }) => (
          <button
            key={keyOf(b)}
            type="button"
            className={b.result === "Win" ? "is-g" : "is-r"}
            title={`${matchTitle(b)} · ${money(profit, cur, true)}`}
            onClick={() => open(b)}
          >
            <b>{money(profit, cur, true).replace(/ [₴$]$/, "")}</b>
            <span>{ddmm(tsOf(b))}</span>
          </button>
        ))}
      </span>
    </div>
  );

  const wl = (
    <div className="mq4j-wl">
      <span className="mq4j-row">
        <span className="mq4j-lab">
          {phone ? (
            <>
              <b>Вінрейт {sum.winrate != null ? pct(sum.winrate) : "—"}</b>
              <span className="mq4j-mut">
                {" "}
                · {sum.wins} з {sum.settledN}
                {sum.breakeven != null ? ` · треба ${pct(sum.breakeven)}` : ""}
              </span>
            </>
          ) : (
            "Виграші й програші"
          )}
        </span>
        <span className="mq4j-mut">
          сер. коеф. {sum.avgOdds != null ? odds2(sum.avgOdds) : "—"}
        </span>
      </span>
      <span className="mq4j-wlbar" aria-hidden="true">
        <i
          className="is-g"
          style={{ flexGrow: Math.max(sum.wins, sum.settledN ? 0 : 1) }}
        />
        <i
          className="is-r"
          style={{ flexGrow: Math.max(sum.losses, sum.settledN ? 0 : 1) }}
        />
      </span>
      <span className="mq4j-row mq4j-xs">
        <span className="is-g">
          {sum.wins} · {money(sum.winsSum, cur, true)}
        </span>
        <span className="is-r">
          {sum.losses} · {money(sum.lossSum, cur)}
        </span>
      </span>
      {sum.outlier && (
        <span className="mq4j-insight">
          Без запису {ddmm(tsOf(sum.outlier.b))} з найбільшою сумою (
          <b>{money(sum.outlier.profit, cur)}</b>) ви були б у{" "}
          <b
            className={
              sum.outlier.without > 0
                ? "is-g"
                : sum.outlier.without < 0
                  ? "is-r"
                  : ""
            }
          >
            {money(sum.outlier.without, cur, true)}
          </b>
        </span>
      )}
    </div>
  );

  const summaryCard = (
    <section className="mq4t-card mq4j-sum" aria-label="Підсумок журналу">
      <div className="mq4j-sum-top">
        <span className="mq4j-sum-p">
          <span className="mq4j-lab">Прибуток · усі записи</span>
          <b
            className={`mq4j-big${sum.profit < 0 ? " is-r" : sum.profit > 0 ? " is-g" : ""}`}
          >
            {money(sum.profit, cur, true)}
          </b>
          <span className="mq4j-mut">
            ROI{" "}
            {sum.roi != null
              ? `${sum.roi > 0 ? "+" : sum.roi < 0 ? "−" : ""}${Math.abs(Math.round(sum.roi))}%`
              : "—"}{" "}
            · обіг {money(sum.turnover, cur)}
            {phone ? ` · ${sum.total} ${recW(sum.total)}` : ""}
          </span>
          {!phone && (
            <span className="mq4j-mut">
              {sum.total} {recW(sum.total)}
              {sum.pending ? (
                <>
                  {" "}
                  · <b className="mq4j-gold">{sum.pending} очікують</b>
                </>
              ) : null}{" "}
              · {sum.settledN} розраховано
            </span>
          )}
        </span>
        {!phone && (
          <span className="mq4j-wr">
            <b>{sum.winrate != null ? pct(sum.winrate) : "—"}</b>
            <span className="mq4j-mut">вінрейт</span>
          </span>
        )}
        {!phone && (
          <span className="mq4j-wrtxt">
            <span className="mq4j-lab">Вінрейт</span>
            <b>
              {sum.wins} {winsW(sum.wins)} з {sum.settledN}
            </b>
            {sum.breakeven != null && (
              <span className="mq4j-mut">
                <i className="mq4j-be" /> Беззбитковість {pct(sum.breakeven)}{" "}
                при сер. коеф. {odds2(sum.avgOdds ?? 0)}
              </span>
            )}
            {sum.winrate != null && sum.breakeven != null && (
              <span className={sum.winrate >= sum.breakeven ? "is-g" : "is-r"}>
                {Math.round(sum.winrate - sum.breakeven) === 0
                  ? "На рівні беззбитковості"
                  : sum.winrate > sum.breakeven
                    ? `На ${Math.round(sum.winrate - sum.breakeven)} п.п. вище — у плюсі`
                    : `На ${Math.round(sum.breakeven - sum.winrate)} п.п. нижче — поки в мінусі`}
              </span>
            )}
          </span>
        )}
        {!phone && wl}
      </div>
      {phone && wl}
      {formStrip}
    </section>
  );

  const pendingCard = (
    <section className="mq4t-card mq4j-pend" aria-label="Очікують результату">
      <span className="mq4j-row">
        <span className="mq4j-h">Очікують результату</span>
        {pending.length > 0 ? (
          <span className="mq4j-chip is-pend">
            {pending.length} ·{" "}
            {(["UAH", "USD"] as const)
              .map((c) => ({
                c,
                v: pending
                  .filter((b) => curOf(b) === c)
                  .reduce((s, b) => s + amountOf(b), 0),
              }))
              // the chosen currency first, then the other one if it has records
              .sort((a, b) => (a.c === cur ? -1 : b.c === cur ? 1 : 0))
              .filter((x) => x.v > 0)
              .map((x) => money(x.v, x.c))
              .join(" + ") || money(0, cur)}
            {phone ? "" : " у грі"}
          </span>
        ) : (
          <span className="mq4j-chip is-pend is-zero">0</span>
        )}
      </span>
      {pending.length === 0 ? (
        // like the matches' empty state: icon, title, the last result, one main
        // action and two quieter ones
        <div className="mq4j-none is-done is-full" role="status">
          <span className="mq4j-none-i" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="m5 12.5 4.5 4.5L19 7.5"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <b>Усі результати позначено</b>
          <span>
            Нові записи з’являться тут, поки матч не завершиться.
            {lastDone && (
              <>
                {" "}
                Останній: {lastDone.match}
                {lastP != null && (
                  <>
                    {" · "}
                    <em
                      className={lastP > 0 ? "is-g" : lastP < 0 ? "is-r" : ""}
                    >
                      {money(lastP, curOf(lastDone), true)}
                    </em>
                  </>
                )}
              </>
            )}
          </span>
          <Link to="/app/my-bets?tab=add" className="mq4j-none-main">
            + Новий запис
          </Link>
          <span className="mq4j-none-two">
            <Link to="/app/matches">Матчі сьогодні →</Link>
            <Link to="/app/matches?view=results">Результати</Link>
          </span>
        </div>
      ) : (
        // light card like the empty state, rows white on it
        <div className="mq4j-pbox">
          <div className="mq4j-plist">
            {pending.slice(0, 3).map((b) => {
              const hint = b.id ? p.resultHints[String(b.id)] : undefined;
              return (
                <div key={keyOf(b)} className="mq4j-prow">
                  <button
                    type="button"
                    className="mq4j-pinfo"
                    onClick={() => open(b)}
                  >
                    <Logos b={b} />
                    <span>
                      <b>{matchTitle(b)}</b>
                      {/* two records on one match differ only by the pick */}
                      {phone && !isExpress(b) && (
                        <span className="mq4j-ppick">
                          <PickGame b={b} />
                          {marketShort(b)}
                        </span>
                      )}
                      <span className="mq4j-mut">
                        {phone
                          ? `${whenOf(b)} · ${money(amountOf(b), curOf(b))} × ${odds2(Number(b.odds))}`
                          : `${pickOf(b)} · ${whenOf(b)}`}
                      </span>
                      {hint && (
                        <span className="mq4j-hint">
                          Рахунок {hint.score} —{" "}
                          {hint.result === "Win"
                            ? "схоже на виграш"
                            : "схоже на програш"}
                        </span>
                      )}
                    </span>
                  </button>
                  <span className="mq4j-pact">
                    <button
                      type="button"
                      className={`is-win${hint?.result === "Win" ? " is-hint" : ""}`}
                      aria-label={`${matchTitle(b)}: виграш`}
                      disabled={!!busy}
                      onClick={() => void mark(b, "Win")}
                    >
                      {busy === `${keyOf(b)}:Win` ? (
                        <i className="mq4j-spin" />
                      ) : phone ? (
                        "✓"
                      ) : (
                        "Виграш"
                      )}
                    </button>
                    <button
                      type="button"
                      className={`is-loss${hint?.result === "Loss" ? " is-hint" : ""}`}
                      aria-label={`${matchTitle(b)}: програш`}
                      disabled={!!busy}
                      onClick={() => void mark(b, "Loss")}
                    >
                      {busy === `${keyOf(b)}:Loss` ? (
                        <i className="mq4j-spin" />
                      ) : phone ? (
                        "✕"
                      ) : (
                        "Програш"
                      )}
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
          <span className="mq4j-pfoot">
            {!phone && (
              <button
                type="button"
                className="mq4p-btn is-outline"
                onClick={() => {
                  setTab("Pending");
                  document
                    .getElementById("mq4j-board")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                {pending.length > 3
                  ? `Ще ${pending.length - 3} · показати в списку`
                  : "Показати в списку"}
              </button>
            )}
            <button
              type="button"
              className="mq4p-btn is-white"
              onClick={() => setMarkAll(true)}
            >
              Позначити всі
            </button>
          </span>
        </div>
      )}
    </section>
  );

  function open(b: Bet) {
    if (phone) setSheet(keyOf(b));
    else {
      setSel(keyOf(b));
      if (b.result === "Pending" && tab !== "Pending" && tab !== "all")
        setTab("Pending");
    }
  }

  const profitCell = (b: Bet) => {
    const pr = profitOf(b);
    if (b.result === "Pending")
      return <span className="mq4j-chip is-gold is-sm">очікує</span>;
    return (
      <b className={pr != null && pr < 0 ? "is-r" : pr ? "is-g" : ""}>
        {pr == null ? "—" : money(pr, curOf(b), true)}
      </b>
    );
  };

  const grid = gridOf(cols);
  const row = (b: Bet) => {
    const k = keyOf(b);
    const on = !phone && selBet && keyOf(selBet) === k;
    const [t1] = teamsOf(b);
    const ex = isExpress(b);
    const title = matchTitle(b);
    return (
      <button
        key={k}
        type="button"
        className={`mq4j-r${on ? " is-on" : ""}`}
        style={phone ? undefined : { gridTemplateColumns: grid }}
        aria-pressed={phone ? undefined : !!on}
        onClick={() => open(b)}
      >
        <Logos b={b} />
        <span className="mq4j-r-m">
          <b>
            <Hl text={title} q={ql} />
          </b>
          {phone ? (
            <span className="mq4j-r-sub">
              <i className="mq4j-tag">
                <PickGame b={b} />
                {marketShort(b)}
              </i>
              <span>
                {ql
                  ? `${money(amountOf(b), curOf(b))} × ${odds2(Number(b.odds))}`
                  : ddmm(tsOf(b))}
              </span>
            </span>
          ) : (
            <span className="mq4j-mut">
              {ex
                ? `${eventsN(b)} ${eventsW(eventsN(b))} · ${ddmm(tsOf(b))}`
                : `${pickOf(b) || t1} · ${ddmm(tsOf(b))}`}
            </span>
          )}
        </span>
        {!phone && (
          <>
            {cols.has("market") && (
              <span className="mq4j-r-k">
                <i className="mq4j-tag">
                  {ex ? "Експрес" : marketOf(b) || pickOf(b)}
                </i>
                <span className="mq4j-mut">
                  {ex
                    ? `${eventsN(b)} ${eventsW(eventsN(b))}`
                    : [b.game === "Dota2" ? "Dota 2" : b.game || "", b.format]
                        .filter(Boolean)
                        .join(" · ")}
                </span>
              </span>
            )}
            {cols.has("amount") && (
              <span className="mq4j-r-a">
                <b>{money(amountOf(b), curOf(b))}</b>
                <span className="mq4j-mut">× {odds2(Number(b.odds))}</span>
              </span>
            )}
            {cols.has("status") && (
              <span>
                <Status b={b} />
              </span>
            )}
            {cols.has("date") && (
              <span className="mq4j-r-d">
                {new Date(tsOf(b)).toLocaleDateString("uk-UA")}
              </span>
            )}
            {cols.has("goal") && (
              <span className="mq4j-r-d mq4j-ell">
                {goalName(b.goalId) || "—"}
              </span>
            )}
          </>
        )}
        {(phone || cols.has("profit")) && (
          <span className="mq4j-r-p">{profitCell(b)}</span>
        )}
      </button>
    );
  };

  const list = (
    <div className="mq4j-list">
      {!phone && (
        <span
          className="mq4j-thead"
          aria-hidden="true"
          style={{ gridTemplateColumns: grid }}
        >
          <span />
          <span>Матч і вибір</span>
          {COLS.filter(([c]) => c !== "profit" && cols.has(c)).map(([c, l]) => (
            <span key={c}>{l}</span>
          ))}
          {cols.has("profit") && <span>Прибуток</span>}
        </span>
      )}
      {tab === "all" && pending.length > 0 && !ql && (
        <span className="mq4j-pnote">
          <i />
          {pending.length} {recW(pending.length)}{" "}
          {pending.length === 1 ? "очікує" : "очікують"} результату —{" "}
          {phone ? "вгорі" : "позначте у блоці вгорі"}
          <button type="button" onClick={() => setTab("Pending")}>
            Показати{phone ? "" : " ↑"}
          </button>
        </span>
      )}
      <div className="mq4j-rows">
        {groups.map((g) => (
          <div key={g.key} className="mq4j-g">
            <span className="mq4j-gh">
              <b>
                {g.title}
                {phone
                  ? ` · ${g.rows.length}`
                  : ` · ${g.rows.length} ${recW(g.rows.length)}`}
              </b>
              {/* each currency in its own colour: «+2,85 $» green, «−7 500 ₴» red */}
              <b className="mq4j-gh-s">
                {(Object.entries(g.sums) as [Cur, number][]).map(
                  ([c, v], i) => (
                    <span key={c}>
                      {i > 0 && <span className="mq4j-gh-dot"> · </span>}
                      <span className={v < 0 ? "is-r" : v > 0 ? "is-g" : ""}>
                        {money(v, c, true)}
                      </span>
                    </span>
                  ),
                )}
              </b>
            </span>
            {g.rows.map(row)}
          </div>
        ))}
        {!shown.length && (
          <div className="mq4j-nf" role="status">
            <span className="mq4j-nf-i" aria-hidden="true">
              ?
            </span>
            <b>
              {ql || nF
                ? "Нічого не знайдено"
                : tab === "Loss"
                  ? "Програних записів немає"
                  : tab === "Win"
                    ? "Виграних записів ще немає"
                    : tab === "Pending"
                      ? "Нічого не очікує результату"
                      : "Тут поки порожньо"}
            </b>
            <span className="mq4j-mut">
              {ql || nF
                ? "Спробуйте інший пошук або змініть фільтри."
                : tab === "Loss"
                  ? "Усі розраховані записи — виграші. Так тримати."
                  : tab === "Pending"
                    ? "Усі результати позначено."
                    : "Додайте запис — він з’явиться тут."}
            </span>
            {(ql || tab !== "all" || nF > 0) && (
              <button
                type="button"
                className="mq4p-btn is-outline"
                onClick={() => {
                  setQ("");
                  setTab("all");
                  setF(NO_FILTERS);
                }}
              >
                {ql || nF ? "Скинути фільтри" : "Показати всі"}
              </button>
            )}
          </div>
        )}
      </div>
      {filtered.length > 0 && (
        <span className="mq4j-pager">
          <span className="mq4j-mut">
            Показано {shown.length} із {filtered.length}
          </span>
          {!phone && (
            <span className="mq4j-pg">
              <span className="mq4j-mut">На сторінці</span>
              <select
                value={size}
                aria-label="Записів на сторінці"
                onChange={(e) => setSize(Number(e.target.value))}
              >
                {SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label="Попередня сторінка"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                ‹
              </button>
              <span className="mq4j-mut">
                {page} / {pages}
              </span>
              <button
                type="button"
                aria-label="Наступна сторінка"
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
              >
                ›
              </button>
            </span>
          )}
          {phone && page < pages && (
            <button
              type="button"
              className="mq4p-btn is-outline"
              onClick={() => setSize(size + 10)}
            >
              Показати ще
            </button>
          )}
        </span>
      )}
    </div>
  );

  const commitRecent = (v: string) => {
    const t = v.trim();
    if (t.length < 2) return;
    const next = [
      t,
      ...recent.filter((x) => x.toLowerCase() !== t.toLowerCase()),
    ].slice(0, 6);
    setRecent(next);
    writeRecent(p.username, next);
  };
  const search = (
    <span className={`mq4j-sbox${focus && phone ? " is-focus" : ""}`}>
      <label className="mq4t-search mq4j-search">
        <svg
          className="mq4j-sico"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className="mq4t-sr">Пошук записів</span>
        <input
          type="search"
          placeholder={phone ? "Матч, команда, ринок" : "Матч або команда"}
          value={q}
          onFocus={() => setFocus(true)}
          onBlur={() => {
            commitRecent(q);
            window.setTimeout(() => setFocus(false), 150);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              commitRecent(q);
              (e.target as HTMLInputElement).blur();
            }
          }}
          onChange={(e) => setQ(e.target.value)}
        />
        {q && (
          <button
            type="button"
            className="mq4j-sclear"
            aria-label="Очистити пошук"
            onClick={() => setQ("")}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M6 6l12 12M18 6 6 18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )}
      </label>
      {phone && focus && (
        <button
          type="button"
          className="mq4j-scancel"
          onClick={() => {
            setQ("");
            setFocus(false);
          }}
        >
          Скасувати
        </button>
      )}
    </span>
  );
  const suggest = phone && focus && !q && recent.length > 0 && (
    <div className="mq4j-suggest">
      {
        <>
          <span className="mq4j-row">
            <span className="mq4j-mut">Нещодавні</span>
            <button
              type="button"
              className="mq4j-lnk"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setRecent([]);
                writeRecent(p.username, []);
              }}
            >
              Очистити
            </button>
          </span>
          <span className="mq4j-chips">
            {recent.map((r) => (
              <button
                key={r}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setQ(r)}
              >
                {r}
              </button>
            ))}
          </span>
        </>
      }
    </div>
  );

  const filtersBtn = (
    <button
      type="button"
      className={`mq4j-tool${filtersOpen || nF ? " is-on" : ""}`}
      aria-expanded={filtersOpen}
      onClick={() => setFiltersOpen(!filtersOpen)}
    >
      Фільтри{nF ? ` · ${nF}` : ""}
    </button>
  );
  const filtersPanel = filtersOpen && (
    <div className="mq4j-filters">
      <div className="mq4j-fgrid">
        {(
          [
            ["period", "Період", PERIOD_OPTS],
            ["game", "Гра", GAME_OPTS],
            ["cur", "Валюта", CUR_OPTS],
            ["cat", "Категорія", CAT_OPTS],
          ] as const
        ).map(([k, l, opts]) => (
          <label key={k} className="mq4j-fsel">
            <span className="mq4j-mut">{l}</span>
            <select
              value={f[k]}
              onChange={(e) => setF({ ...f, [k]: e.target.value })}
            >
              {opts.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <span className="mq4j-row">
        <span className="mq4j-mut">
          Знайдено {filtered.length} {recW(filtered.length)}
        </span>
        {nF > 0 && (
          <button
            type="button"
            className="mq4j-lnk"
            onClick={() => setF(NO_FILTERS)}
          >
            Скинути фільтри
          </button>
        )}
      </span>
    </div>
  );
  const exportCsv = () => {
    const head = [
      "Дата",
      "Матч",
      "Вибір",
      "Ринок",
      "Сума",
      "Валюта",
      "Коефіцієнт",
      "Статус",
      "Прибуток",
      "Стратегія",
    ];
    const lines = filtered.map((b) =>
      [
        new Date(tsOf(b)).toLocaleDateString("uk-UA"),
        matchTitle(b),
        pickOf(b),
        isExpress(b) ? "Експрес" : marketOf(b),
        amountOf(b),
        curOf(b),
        Number(b.odds),
        b.result === "Win"
          ? "Виграш"
          : b.result === "Loss"
            ? "Програш"
            : "Очікує",
        profitOf(b) ?? "",
        b.strategy || "",
      ]
        .map(csvCell)
        .join(","),
    );
    const blob = new Blob(
      ["\ufeff" + [head.map(csvCell).join(","), ...lines].join("\n")],
      {
        type: "text/csv;charset=utf-8",
      },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `matchiq-journal-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast.success("CSV збережено", {
      description: `${filtered.length} ${recW(filtered.length)}`,
    });
  };
  const colsMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger className="mq4j-tool">Колонки</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="mq4j-cmenu">
        <DropdownMenuCheckboxItem checked disabled>
          Матч і вибір <span className="mq4j-always">завжди</span>
        </DropdownMenuCheckboxItem>
        {COLS.map(([c, l]) => (
          <DropdownMenuCheckboxItem
            key={c}
            checked={cols.has(c)}
            onSelect={(e) => e.preventDefault()}
            onCheckedChange={(v) => {
              const next = new Set(cols);
              if (v) next.add(c);
              else next.delete(c);
              setCols(next);
              writeCols(p.username, next);
            }}
          >
            {l}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={exportCsv}>Експорт CSV</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const detailProps = (b: Bet) => ({
    b,
    all: p.bets,
    bank: p.bank,
    username: p.username,
    busy,
    onMark: (x: Bet, r: "Win" | "Loss") => void mark(x, r),
    onCashout: cashout,
    onUnmark: (x: Bet) => void p.onMark(x, "Pending"),
    onShare: (x: Bet) => setShare(x),
    onRepeat: p.onRepeat,
    onDelete: (x: Bet) => setDel(x),
    onNote: p.onNote,
    onOpen: (x: Bet) => open(x),
  });

  const dialogs = (
    <>
      <JournalDetailSheet
        {...(sheetBet
          ? detailProps(sheetBet)
          : detailProps(p.bets[0] || ({} as Bet)))}
        open={!!sheetBet}
        onClose={() => setSheet(null)}
      />
      <JournalCompactDialog
        open={compact}
        bets={p.bets}
        cur={cur}
        phone={phone}
        onClose={() => setCompact(false)}
      />
      <JournalShareDialog
        b={share}
        phone={phone}
        onClose={() => setShare(null)}
      />
      <MarkAllSheet
        phone={phone}
        open={markAll}
        bets={pending}
        onClose={() => setMarkAll(false)}
        onSave={async (pairs) => {
          setMarkAll(false);
          let ok = 0;
          for (const [b, r] of pairs) if (await p.onMark(b, r)) ok++;
          if (ok)
            toast.success(`Позначено ${ok} ${recW(ok)}`, {
              description: "Підсумки й банк оновлено.",
            });
        }}
      />
      <JournalDeleteDialog
        b={del}
        onClose={() => setDel(null)}
        onConfirm={async (b) => {
          setDel(null);
          setSheet(null);
          if (sel === keyOf(b)) setSel(null);
          await p.onDelete(b);
        }}
      />
    </>
  );

  const scopeBar = p.scope && (
    <div className="mq4j-scope">
      <span>{p.scope.label}</span>
      <button type="button" onClick={p.scope.onClear}>
        Показати всі записи
      </button>
    </div>
  );

  const empty = !p.loading && p.bets.length === 0;
  const offlineBar = offline && (
    <div className="mq4j-offline" role="status">
      Немає мережі · показуємо дані на {hhmm(p.loadedAt || Date.now())}
    </div>
  );
  const state =
    p.loading && p.bets.length === 0 ? (
      <div
        className="mq4j-skel"
        aria-busy="true"
        aria-label="Завантажуємо журнал"
      >
        <span className="mq4j-skel-c is-big">
          <i className="is-ring" />
          <span>
            <i style={{ width: "40%" }} />
            <i style={{ width: "60%", height: 26 }} />
            <i style={{ width: "80%" }} />
          </span>
        </span>
        <span className="mq4j-skel-c">
          <i style={{ width: "35%" }} />
          <i style={{ height: 44 }} />
          <i style={{ height: 44 }} />
        </span>
      </div>
    ) : p.error && p.bets.length === 0 ? (
      <div className="mq4j-err" role="alert">
        <span className="mq4j-err-i" aria-hidden="true">
          !
        </span>
        <b>Не вдалося завантажити журнал</b>
        <span className="mq4j-mut is-lh">
          Записи збережені — це збій з’єднання з сервером. Спробуйте ще раз за
          хвилину.
        </span>
        <span className="mq4j-err-b">
          <button
            type="button"
            className="mq4p-btn is-green"
            onClick={p.onRetry}
          >
            Спробувати ще раз
          </button>
          <button
            type="button"
            className="mq4p-btn is-outline"
            onClick={() => openFeedback("problem")}
          >
            Написати в підтримку
          </button>
        </span>
        <span className="mq4j-code">
          Код: JRN-{p.error} · {hhmm(Date.now())}
        </span>
      </div>
    ) : null;

  /* ── Phone ── */
  if (phone)
    return (
      <div className="mq4p mq4m mq4t mq4j">
        <header className="mq4j-mtop">
          <span className="mq4j-mtop-r">
            <h1>Журнал</h1>
            {curSeg}
          </span>
          <p>Ваші рішення й результати</p>
        </header>
        {scopeBar}
        {offlineBar}
        {state ? (
          state
        ) : empty ? (
          <EmptyJournal phone onAdd={p.onAdd} />
        ) : (
          <>
            {summaryCard}
            {pendingCard}
            <div className="mq4j-mtabs" role="group" aria-label="Записи">
              {TABS.map(([k, , l]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={tab === k}
                  onClick={() => setTab(k)}
                >
                  {l}
                  <i>{counts[k]}</i>
                </button>
              ))}
            </div>
            <div className="mq4j-msearch">
              {search}
              {!(focus && phone) && (
                <button
                  type="button"
                  className="mq4j-mcompact"
                  onClick={() => setCompact(true)}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M10 6h10M10 12h10M10 18h10M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />
                  </svg>
                  Стислий
                </button>
              )}
            </div>
            {suggest}
            {nF > 0 && (
              <span className="mq4j-mf">
                <span>
                  {filterLabel(f, cur)} · {filtered.length}{" "}
                  {recW(filtered.length)}
                </span>
                <button type="button" onClick={() => setF(NO_FILTERS)}>
                  ✕
                </button>
              </span>
            )}
            <section className="mq4j-mboard" id="mq4j-board">
              {list}
            </section>
          </>
        )}
        <p className="mq4t-foot">{FOOT}</p>
        {dialogs}
      </div>
    );

  /* ── Web ── */
  return (
    <div className="mq4p mq4t mq4j">
      <div className="mq4t-head mq4j-head">
        <span>
          <h1>Журнал</h1>
          <span className="mq4t-cap">
            Ваші рішення, результати та висновки. Суми — у валюті запису.
          </span>
        </span>
        <span className="mq4j-head-r">
          {!empty && curSeg}
          <button
            type="button"
            className="mq4p-btn is-green mq4t-addbtn"
            onClick={p.onAdd}
          >
            Новий запис
          </button>
        </span>
      </div>
      {scopeBar}
      {offlineBar}
      {state ? (
        state
      ) : empty ? (
        <EmptyJournal onAdd={p.onAdd} />
      ) : (
        <>
          <div className="mq4j-row1">
            {summaryCard}
            {pendingCard}
          </div>
          <section
            className="mq4j-board"
            id="mq4j-board"
            aria-label="Ваші записи"
          >
            <div
              className="mq4t-notch mq4j-notch"
              role="group"
              aria-label="Записи"
            >
              {TABS.map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={tab === k}
                  onClick={() => setTab(k)}
                >
                  {l}
                  <i>{counts[k]}</i>
                </button>
              ))}
            </div>
            <div className="mq4t-wtop mq4j-wtop">
              <h2>Ваші записи</h2>
              <span className="mq4t-tools">
                {search}
                {filtersBtn}
                {colsMenu}
                <button
                  type="button"
                  className="mq4j-tool is-dark"
                  onClick={() => setCompact(true)}
                >
                  Стислий список
                </button>
              </span>
            </div>
            {filtersPanel}
            <div className="mq4j-split">
              {list}
              {selBet && (
                <aside className="mq4j-detail" aria-label="Деталі запису">
                  <JournalDetail {...detailProps(selBet)} />
                </aside>
              )}
            </div>
          </section>
        </>
      )}
      <p className="mq4t-foot">{FOOT}</p>
      {dialogs}
    </div>
  );
}

function EmptyJournal({
  phone,
  onAdd,
}: {
  phone?: boolean;
  onAdd: () => void;
}) {
  const artRef = useRef<HTMLDivElement>(null);
  const [soonTab, setSoonTab] = useState(0);
  useEffect(() => {
    const el = artRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      el.classList.add("is-in");
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          el.classList.add("is-in");
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const art = (
    <div className="mq4j-eart" aria-hidden="true" ref={artRef}>
      <span className="mq4j-eart-h">
        <b>Так виглядатиме журнал</b>
        <i>приклад</i>
      </span>
      <span className="mq4j-eart-r is-dark mq4j-ex-r mq4j-ex-pend">
        <span className="mq4j-dot" />
        <span>
          <b>Ставка на матч А</b>
          <span>200 ₴ × 1,90 · сьогодні</span>
        </span>
        <span className="mq4j-ex-cell">
          <span className="mq4j-ex-btns">
            <em className="is-g mq4j-ex-win">Виграш</em>
            <em className="is-r">Програш</em>
          </span>
          <strong className="is-g mq4j-ex-res">+180 ₴</strong>
          <span className="mq4j-ex-tap" />
        </span>
      </span>
      <span className="mq4j-eart-r mq4j-ex-r is-2">
        <span className="mq4j-dot" />
        <span>
          <b>Ставка на матч Б</b>
          <span>200 ₴ × 1,80 · вчора</span>
        </span>
        <strong className="is-g">+160 ₴</strong>
      </span>
      <span className="mq4j-eart-r mq4j-ex-r is-3">
        <span className="mq4j-dot" />
        <span>
          <b>Ставка на матч В</b>
          <span>150 ₴ × 2,10</span>
        </span>
        <strong className="is-r">−150 ₴</strong>
      </span>
      <span className="mq4j-eart-t mq4j-ex-r is-4">
        <span>
          <span>Чистий результат</span>
          <b className="is-g mq4j-ex-sw">
            <span className="mq4j-ex-a">+10 ₴</span>
            <span className="mq4j-ex-b">+190 ₴</span>
          </b>
        </span>
        <span>
          <span>Вінрейт</span>
          <b className="mq4j-ex-sw">
            <span className="mq4j-ex-a">1 з 2 · 50%</span>
            <span className="mq4j-ex-b">2 з 3 · 67%</span>
          </b>
        </span>
      </span>
    </div>
  );
  const steps = [
    [
      "Додайте запис",
      "Оберіть матч, прогноз, суму й коефіцієнт. Стратегія та ціль — за бажанням.",
    ],
    [
      "Позначте результат",
      "Після матчу — виграш чи програш одним натисканням, прямо в журналі.",
    ],
    [
      "Дивіться підсумки",
      "Вінрейт, прибуток, стислий список за період і квиток для друзів.",
    ],
  ];
  return (
    <div className="mq4j-empty">
      <section className="mq4t-card mq4j-ehero">
        <div className="mq4j-ehero-t">
          <span className="mq4j-lab">Записів ще немає</span>
          <h2>Тут буде історія ваших рішень</h2>
          <span className="mq4j-mut is-lh">
            Кожен запис — матч, прогноз, сума й коефіцієнт. Позначте результат —
            і журнал сам рахує виграші, прибуток і банк.
          </span>
          {!phone && (
            <span className="mq4j-ehero-b">
              <button
                type="button"
                className="mq4p-btn is-green"
                onClick={onAdd}
              >
                Додати запис
              </button>
              <Link className="mq4j-link" to="/app/profile?tab=backup">
                або відновити з бекапу
              </Link>
            </span>
          )}
        </div>
        {art}
        {phone && (
          <>
            <button
              type="button"
              className="mq4p-btn is-green mq4j-full"
              onClick={onAdd}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              Додати запис
            </button>
            <Link className="mq4j-link is-c" to="/app/profile?tab=backup">
              або відновити з бекапу
            </Link>
          </>
        )}
      </section>
      <section className="mq4t-card mq4j-how" aria-label="Як це працює">
        <span className="mq4j-row">
          <span className="mq4j-lab">Як це працює</span>
          <span className="mq4j-mut mq4j-steps-n">3 кроки</span>
        </span>
        <ol>
          {steps.map(([t, d], i) => (
            <li key={t} className={i === 0 ? "is-on" : ""}>
              <i>{i + 1}</i>
              <span>
                <b>{t}</b>
                <span>{d}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
      <section className="mq4j-soon" aria-label="Що з’явиться в журналі">
        <span className="mq4j-soon-h">
          <span>
            <b>Що з’явиться в журналі</b>
            <span>
              Відкриється з першим записом{phone ? " · 0 записів" : ""}
            </span>
          </span>
          {!phone && <span>0 записів</span>}
        </span>
        {phone && (
          <span
            className="mq4j-soon-tabs"
            role="group"
            aria-label="Приклад вкладок"
          >
            {["Усі", "Очік.", "Вигр.", "Прогр."].map((t, i) => (
              <button
                key={t}
                type="button"
                aria-pressed={soonTab === i}
                onClick={() => setSoonTab(i)}
              >
                {t}
                <i>0</i>
              </button>
            ))}
          </span>
        )}
        <div className="mq4j-soon-c">
          {[
            [
              "Список записів",
              "з 1-го запису",
              [
                "Усі рішення з фільтрами Очікують · Виграні · Програні, пошуком і колонками.",
                "Тут будуть записи, що чекають результату матчу — позначте їх одним натисканням.",
                "Тут будуть ваші виграні записи з прибутком і датою.",
                "Тут будуть програні записи — щоб бачити, що не спрацювало.",
              ][phone ? soonTab : 0],
            ],
            [
              "Деталі запису",
              "з 1-го запису",
              "Прогноз, сума, коефіцієнт, частка банку, стратегія, ціль і нотатка.",
            ],
            [
              "Стислий список і квиток",
              "після результату",
              "Результати за день, тиждень чи місяць одним списком — і квиток, щоб поділитися.",
            ],
          ].map(([t, w, d], i) => (
            <span key={t} className="mq4j-soon-k">
              <span className="mq4j-row">
                <b>{t}</b>
                <i>{w}</i>
              </span>
              <span className="mq4j-soon-d">{d}</span>
              <span className={`mq4j-ghost is-${i}`} aria-hidden="true">
                {i === 1 ? (
                  <>
                    <em>200 ₴</em>
                    <em>1,90</em>
                    <em>+180 ₴</em>
                  </>
                ) : (
                  (i === 2 ? [0, 1] : [0, 1, 2]).map((j) => (
                    <span key={j} className="mq4j-ghost-r">
                      <b />
                      <u />
                      <s />
                    </span>
                  ))
                )}
              </span>
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
