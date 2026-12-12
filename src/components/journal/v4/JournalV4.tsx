// Журнал v4 — макети JournalWide (веб) і JournalMobile (телефон).
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { Bet } from "@/types/betting";
import type { ResultHint } from "@/components/mybets/JournalTable";
import {
  groupRows,
  isExpress,
  keyOf,
  money,
  odds2,
  pct,
  recW,
  summary,
  teamsOf,
  tsOf,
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
import "@/components/profile/v4/ProfileV4.css";
import "@/components/telegram/v4/TelegramV4.css";
import "./JournalV4.css";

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
  onDelete: (b: Bet) => Promise<void> | void;
  onShare: (b: Bet) => void;
  onRepeat: (b: Bet) => void;
  onNote: (b: Bet, note: string) => Promise<boolean>;
  loading?: boolean;
}

export default function JournalV4(p: JournalV4Props) {
  const phone = useIsPhone();
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [size, setSize] = useState(10);
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [markAll, setMarkAll] = useState(false);
  const [del, setDel] = useState<Bet | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const cur = p.currency;

  const sum = useMemo(() => summary(p.bets, cur), [p.bets, cur]);
  const pending = useMemo(
    () =>
      p.bets
        .filter((b) => b.result === "Pending")
        .sort((a, b) => tsOf(a) - tsOf(b)),
    [p.bets],
  );
  const pendingCur = pending.filter((b) => curOf(b) === cur);
  const inPlay = pendingCur.reduce((s, b) => s + amountOf(b), 0);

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
    const hit = (b: Bet) =>
      !ql ||
      [b.match, b.team1, b.team2, b.betType, b.selection, b.tournament]
        .filter(Boolean)
        .some((x) => String(x).toLowerCase().includes(ql));
    return byTab.filter(hit).sort((a, b) => tsOf(b) - tsOf(a));
  }, [p.bets, tab, ql]);
  useEffect(() => setPage(1), [tab, ql, size]);
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const shown = filtered.slice((page - 1) * size, page * size);
  const groups = groupRows(shown, Date.now(), phone);
  const selBet =
    p.bets.find((b) => keyOf(b) === sel) || (!phone ? shown[0] : null) || null;
  const sheetBet = p.bets.find((b) => keyOf(b) === sheet) || null;

  const mark = async (b: Bet, r: "Win" | "Loss") => {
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

  const formStrip = sum.form.length > 0 && (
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
          {money(sum.outlier.without, cur, true)}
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
        {pending.length > 0 && (
          <span className="mq4j-chip is-gold">
            {pendingCur.length || pending.length} · {money(inPlay, cur)}
            {phone ? "" : " у грі"}
          </span>
        )}
      </span>
      {pending.length === 0 ? (
        <span className="mq4j-none">
          Усі результати позначено. Нові записи з’являться тут до кінця матчу.
        </span>
      ) : (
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
          {pending.length > 3 && (
            <span className="mq4j-mut mq4j-more">
              і ще {pending.length - 3} {recW(pending.length - 3)}
            </span>
          )}
        </div>
      )}
      {pending.length > 0 && (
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
              Показати в списку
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
      return <span className="mq4j-gold">очікує</span>;
    return (
      <b className={pr != null && pr < 0 ? "is-r" : pr ? "is-g" : ""}>
        {pr == null ? "—" : money(pr, curOf(b), true)}
      </b>
    );
  };

  const row = (b: Bet) => {
    const k = keyOf(b);
    const on = !phone && selBet && keyOf(selBet) === k;
    const [t1] = teamsOf(b);
    const ex = isExpress(b);
    return (
      <button
        key={k}
        type="button"
        className={`mq4j-r${on ? " is-on" : ""}`}
        aria-pressed={phone ? undefined : !!on}
        onClick={() => open(b)}
      >
        <Logos b={b} />
        <span className="mq4j-r-m">
          <b>{matchTitle(b)}</b>
          {phone ? (
            <span className="mq4j-r-sub">
              <i className="mq4j-tag">{marketShort(b)}</i>
              <span>{ddmm(tsOf(b))}</span>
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
            <span className="mq4j-r-a">
              <b>{money(amountOf(b), curOf(b))}</b>
              <span className="mq4j-mut">× {odds2(Number(b.odds))}</span>
            </span>
            <span>
              <Status r={b.result} />
            </span>
          </>
        )}
        <span className="mq4j-r-p">{profitCell(b)}</span>
      </button>
    );
  };

  const groupSum = (g: ReturnType<typeof groupRows>[number]) =>
    (Object.entries(g.sums) as [Cur, number][])
      .map(([c, v]) => money(v, c, true))
      .join(" · ");

  const list = (
    <div className="mq4j-list">
      {!phone && (
        <span className="mq4j-thead" aria-hidden="true">
          <span />
          <span>Матч і вибір</span>
          <span>Ринок</span>
          <span>Сума × коеф.</span>
          <span>Статус</span>
          <span>Прибуток</span>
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
              <b
                className={
                  Object.values(g.sums).some((v) => (v ?? 0) < 0)
                    ? "is-r"
                    : "is-g"
                }
              >
                {groupSum(g)}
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
            <b>Нічого не знайдено</b>
            <span className="mq4j-mut">
              {ql
                ? "Спробуйте інший пошук або змініть вкладку."
                : tab === "Pending"
                  ? "Усі результати позначено."
                  : "Тут поки порожньо."}
            </span>
            {(ql || tab !== "all") && (
              <button
                type="button"
                className="mq4p-btn is-outline"
                onClick={() => {
                  setQ("");
                  setTab("all");
                }}
              >
                Скинути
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

  const search = (
    <label className="mq4t-search mq4j-search">
      <span className="mq4t-sr">Пошук записів</span>
      <input
        type="search"
        placeholder={phone ? "Матч, команда, ринок" : "Матч або команда"}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {q && (
        <button
          type="button"
          className="mq4j-sclear"
          aria-label="Очистити пошук"
          onClick={() => setQ("")}
        >
          ✕
        </button>
      )}
    </label>
  );

  const detailProps = (b: Bet) => ({
    b,
    all: p.bets,
    bank: p.bank,
    username: p.username,
    busy,
    onMark: (x: Bet, r: "Win" | "Loss") => void mark(x, r),
    onUnmark: (x: Bet) => void p.onMark(x, "Pending"),
    onShare: p.onShare,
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
      <MarkAllSheet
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

  /* ── Phone ── */
  if (phone)
    return (
      <div className="mq4p mq4m mq4t mq4j">
        <header className="mq4j-mtop">
          <span>
            <h1>Журнал</h1>
            <p>Ваші рішення й результати</p>
          </span>
          {curSeg}
        </header>
        {scopeBar}
        {empty ? (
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
            <div className="mq4j-msearch">{search}</div>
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
      {empty ? (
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
              <span className="mq4t-tools">{search}</span>
            </div>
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
  const art = (
    <div className="mq4j-eart" aria-hidden="true">
      <span className="mq4j-eart-h">
        <b>Так виглядатиме журнал</b>
        <i>приклад</i>
      </span>
      <span className="mq4j-eart-r is-dark">
        <span className="mq4j-dot" />
        <span>
          <b>Ставка на матч А</b>
          <span>200 ₴ × 1,90 · сьогодні</span>
        </span>
        <em className="is-g">Виграш</em>
        <em className="is-r">Програш</em>
      </span>
      <span className="mq4j-eart-r">
        <span className="mq4j-dot" />
        <span>
          <b>Ставка на матч Б</b>
          <span>200 ₴ × 1,80 · вчора</span>
        </span>
        <strong className="is-g">+160 ₴</strong>
      </span>
      <span className="mq4j-eart-r">
        <span className="mq4j-dot" />
        <span>
          <b>Ставка на матч В</b>
          <span>150 ₴ × 2,10</span>
        </span>
        <strong className="is-r">−150 ₴</strong>
      </span>
      <span className="mq4j-eart-t">
        <span>
          <span>Чистий результат</span>
          <b className="is-g">+10 ₴</b>
        </span>
        <span>
          <span>Вінрейт</span>
          <b>1 з 2 · 50%</b>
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
          <span className="mq4j-mut">3 кроки</span>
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
            <span>Відкриється з першим записом</span>
          </span>
          <span>0 записів</span>
        </span>
        <div className="mq4j-soon-c">
          {[
            [
              "Список записів",
              "з 1-го запису",
              "Усі рішення з фільтрами Очікують · Виграші · Програші й пошуком.",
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
                  [0, 1, 2].map((j) => <u key={j} />)
                )}
              </span>
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
