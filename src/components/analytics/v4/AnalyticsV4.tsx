// «Аналітика» v4 — AnDark / AnWide / AnMobile / AnEmpty* / AnStates / AnToasts.
import { useAppStore } from "@/stores/appStore";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import type { Bet } from "@/types/betting";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { openFeedback } from "@/components/shell/FeedbackDialog";
import { UserDataService } from "@/lib/userDataService";
import {
  curOf,
  money,
  settled,
  tsOf,
  amountOf,
} from "@/components/journal/v4/journalV4Model";
import {
  GAME_LABEL,
  PERIODS,
  bankBase,
  bankModel,
  daysIn,
  dm,
  headline,
  lastMonths,
  mainCur,
  periodLabel,
  periodShort,
  pool as poolOf,
  rangeOf,
  rangeText,
  recW,
  spct,
  totals,
  within,
  type Cur,
  type Filters,
  type Game,
  type Move,
  type PeriodKey,
  type Range,
} from "./analyticsV4Model";
import { BankCard, ProfitTab, SummaryCard } from "./AnalyticsProfit";
import { OddsTab } from "./AnalyticsOdds";
import { PeriodPickDialog, PeriodsPhone, PeriodsTab } from "./AnalyticsPeriods";
import { EmptyBoardPhone, EmptyHeroPhone } from "./AnalyticsEmptyPhone";
import "@/components/profile/v4/ProfileV4.css";
import "@/components/telegram/v4/TelegramV4.css";
import "./AnalyticsV4.css";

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

type Tab = "profit" | "odds" | "periods";
const TABS: [Tab, string][] = [
  ["profit", "Прибуток"],
  ["odds", "Коефіцієнти"],
  ["periods", "Періоди"],
];
const FOOT =
  "Усі показники оновлюються після розрахунку запису. Минулі результати не гарантують майбутніх. MatchIQ — інструмент обліку, не букмекер. 21+ · Відповідальна гра: ліміти в Профілі.";
const FKEY = "analytics_filters_v4";
const DEFAULT: Filters = { period: "90", game: "all", cur: "UAH" };

export interface AnalyticsV4Props {
  bets: Bet[];
  username: string;
  loading?: boolean;
  error?: string;
  onRetry: () => void;
}

const Caret = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 8l7 8 7-8z" fill="currentColor" />
  </svg>
);

export default function AnalyticsV4(p: AnalyticsV4Props) {
  const phone = useIsPhone();
  const nav = useNavigate();
  const [base, setF] = useState<Filters>(() => {
    const saved = UserDataService.getUserData<Partial<Filters>>(
      p.username,
      FKEY,
      {},
    );
    return {
      ...DEFAULT,
      ...saved,
      custom: undefined,
      ...(saved.period === "custom" ? { period: "90" } : {}),
    } as Filters;
  });
  useEffect(() => {
    if (p.username)
      UserDataService.setUserData?.(p.username, FKEY, {
        period: base.period,
        game: base.game,
      });
  }, [base, p.username]);
  // opens in the currency that has more records; a tap on ₴/$ wins until you leave
  const [picked, setPicked] = useState<Cur | null>(null);
  const f = useMemo<Filters>(
    () => ({ ...base, cur: picked ?? mainCur(p.bets, base) }),
    [base, picked, p.bets],
  );
  const [tab, setTab] = useState<Tab>(() => {
    const t = new URLSearchParams(window.location.search).get("view");
    return t === "odds" || t === "periods" ? t : "profit";
  });
  const [pair, setPair] = useState<[Range, Range]>(() => lastMonths());
  const [pickOpen, setPickOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [sheet, setSheet] = useState<false | "period" | "game" | "all">(false);

  // data
  const allMoves = useMemo(
    () =>
      p.username
        ? UserDataService.getUserData<Move[]>(p.username, "bank_movements", [])
        : [],
    [p.username, p.bets],
  );
  const bankrollVersion = useAppStore((s) => s.bankrollVersion);
  const stored = useMemo(() => {
    const d = UserDataService.getUserData<{
      initialBankUAH?: number;
      initialBank?: number;
      initialBankUSD?: number;
    } | null>(p.username, "bankroll_data", null);
    return f.cur === "USD"
      ? Number(d?.initialBankUSD) || 0
      : Number(d?.initialBankUAH ?? d?.initialBank) || 0;
    // bankrollVersion: the bank can be restored from the server after mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.username, f.cur, p.bets, bankrollVersion]);
  const { start, moves } = useMemo(
    () => bankBase(stored, allMoves, f.cur),
    [stored, allMoves, f.cur],
  );
  const pool = useMemo(() => poolOf(p.bets, f), [p.bets, f]);
  const first = pool.length ? Math.min(...pool.map(tsOf)) : undefined;
  const range = useMemo(() => rangeOf(f, Date.now(), first), [f, first]);
  const list = useMemo(() => within(pool, range), [pool, range]);
  const bank = useMemo(
    () => bankModel(p.bets, moves, start, f.cur, range),
    [p.bets, moves, start, f.cur, range],
  );
  const pendingAll = p.bets.filter(
    (b) => b.result === "Pending" && curOf(b) === f.cur,
  );
  const pending = {
    n: pendingAll.length,
    sum: pendingAll.reduce((s, b) => s + amountOf(b), 0),
  };
  const anySettled = p.bets.some(settled);
  const pendingN = p.bets.filter((b) => b.result === "Pending").length;
  const head = headline(list);
  const t = totals(list);

  const setFilters = (n: Partial<Omit<Filters, "cur">>, quiet?: boolean) => {
    const next = { ...f, ...n };
    next.cur = picked ?? mainCur(p.bets, next);
    setF(next);
    if (quiet) return;
    const r = rangeOf(next, Date.now(), first);
    const cnt = within(poolOf(p.bets, next), r).length;
    if (n.game || n.period)
      toast.success(
        `Фільтр застосовано: ${[next.game !== "all" ? GAME_LABEL[next.game] : "", periodShort(next)].filter(Boolean).join(" · ")}`,
        {
          description: `У вибірці ${cnt} ${cnt === 1 ? "розрахований запис" : "розрахованих записів"}.`,
          duration: 4000,
          action: {
            label: "Скинути фільтри",
            onClick: () => setF({ ...DEFAULT, cur: next.cur }),
          },
          classNames: { actionButton: "mq-toast-link" },
        },
      );
  };
  const applyPair = (np: [Range, Range]) => {
    const prev = pair;
    setPair(np);
    setPickOpen(false);
    toast.success("Періоди змінено", {
      description: `${rangeText(np[0])} проти ${rangeText(np[1])}.${daysIn(np[0]) !== daysIn(np[1]) ? " Графік вирівняно за днями від початку." : ""}`,
      duration: 4000,
      action: { label: "Скинути", onClick: () => setPair(prev) },
      classNames: { actionButton: "mq-toast-link" },
    });
  };

  /* ── header controls ── */
  const curSeg = (
    <span className="mq4j-cur mq4a-cur" role="group" aria-label="Валюта">
      {(["UAH", "USD"] as Cur[]).map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={f.cur === c}
          onClick={() => setPicked(c)}
        >
          {c === "UAH" ? "₴" : "$"}
        </button>
      ))}
    </span>
  );
  const periodMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger className="mq4a-inp">
        <span>Період</span>
        <b>{periodLabel(f)}</b>
        <Caret />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="mq4a-menu">
        {PERIODS.map(([k, , l]) => (
          <DropdownMenuItem
            key={k}
            className={f.period === k ? "is-on" : ""}
            onSelect={() =>
              k === "custom" ? setCustomOpen(true) : setFilters({ period: k })
            }
          >
            {k === "custom" ? "Свій період…" : l}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const gameMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger className="mq4a-inp">
        <span>Гра</span>
        <b>{GAME_LABEL[f.game]}</b>
        <Caret />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="mq4a-menu">
        {(Object.keys(GAME_LABEL) as Game[]).map((g) => (
          <DropdownMenuItem
            key={g}
            className={f.game === g ? "is-on" : ""}
            onSelect={() => setFilters({ game: g })}
          >
            {GAME_LABEL[g]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const tabsEl = (cls: string) => (
    <div className={cls} role="tablist" aria-label="Розділи аналітики">
      {TABS.map(([k, l]) => (
        <button
          key={k}
          type="button"
          role="tab"
          aria-selected={tab === k}
          onClick={() => setTab(k)}
        >
          {l}
        </button>
      ))}
    </div>
  );

  /* ── states ── */
  const reset = () => setF({ ...DEFAULT, cur: f.cur });
  let state: React.ReactNode = null;
  if (p.loading && !p.bets.length)
    state = (
      <div className="mq4a-skel" aria-busy="true" aria-label="Завантаження">
        <span className="mq4t-card">
          <i style={{ width: "30%" }} />
          <i style={{ width: "55%", height: 40 }} />
          <span className="mq4a-skel-bars">
            {[40, 64, 52, 88, 70, 96].map((h, i) => (
              <i key={i} style={{ height: h }} />
            ))}
          </span>
        </span>
      </div>
    );
  else if (p.error && !p.bets.length)
    state = (
      <div className="mq4a-state" role="alert">
        <span className="mq4a-state-i is-r" aria-hidden="true">
          !
        </span>
        <b>Не вдалося порахувати аналітику</b>
        <span className="mq4a-mut">
          Записи на місці — збій лише в розрахунку. Спробуйте ще раз або
          напишіть нам.
        </span>
        <span className="mq4a-state-b">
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
            Проблема чи побажання
          </button>
        </span>
        <span className="mq4a-mut mq4a-code">Код: ANL-{p.error}</span>
      </div>
    );
  else if (!anySettled && pendingN > 0)
    state = (
      <div className="mq4a-state">
        <span className="mq4a-state-i" aria-hidden="true">
          ⏳
        </span>
        <b>
          {pendingN} {recW(pendingN)} {pendingN === 1 ? "чекає" : "чекають"} на
          результат
        </b>
        <span className="mq4a-mut">
          Показники з’являться після розрахунку записів. Позначте результат
          матчу в «Журналі».
        </span>
        <span className="mq4a-state-b">
          <Link to="/app/my-bets?tab=records" className="mq4p-btn is-green">
            Розрахувати записи
          </Link>
        </span>
      </div>
    );

  const empty = !state && !anySettled;
  const filteredEmpty = !state && !empty && list.length === 0;
  const few = !empty && list.length > 0 && list.length < 10;

  const filteredState = filteredEmpty && (
    <div className="mq4a-state is-w">
      <span className="mq4a-fchips">
        {f.game !== "all" && (
          <button
            type="button"
            aria-label={`Прибрати фільтр «${GAME_LABEL[f.game]}»`}
            onClick={() => setFilters({ game: "all" })}
          >
            {GAME_LABEL[f.game]} ✕
          </button>
        )}
        {f.period !== "all" && (
          <button
            type="button"
            aria-label={`Прибрати фільтр «${periodShort(f)}»`}
            onClick={() => setFilters({ period: "all" })}
          >
            {periodShort(f)} ✕
          </button>
        )}
      </span>
      <span className="mq4a-state-i is-o" aria-hidden="true">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 20h16M7 16v-3M12 16V9M17 16V5" />
        </svg>
      </span>
      <b>Немає розрахованих записів</b>
      <span className="mq4a-mut">
        За {periodLabel(f).toLowerCase()}
        {f.game !== "all" ? ` у ${GAME_LABEL[f.game]}` : ""} немає жодного
        розрахованого запису в {f.cur === "USD" ? "доларах" : "гривнях"}.
        Розширте період або змініть валюту.
      </span>
      <span className="mq4a-state-b">
        {f.game !== "all" && (
          <button
            type="button"
            className="mq4p-btn is-outline is-dk"
            onClick={() => setFilters({ game: "all" })}
          >
            Усі ігри
          </button>
        )}
        <button
          type="button"
          className="mq4p-btn is-green"
          onClick={() => setFilters({ period: "all" })}
        >
          Весь час
        </button>
      </span>
    </div>
  );
  const n10 = list.length % 10;
  const n100 = list.length % 100;
  const fewW =
    n10 === 1 && n100 !== 11
      ? "розрахована ставка"
      : n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)
        ? "розраховані ставки"
        : "розрахованих ставок";
  const fewBanner = few && (
    <p className="mq4a-few" role="status">
      <i className="mq4a-few-dot" aria-hidden="true" />
      <span>
        <b>
          Поки {list.length} {fewW}
        </b>
        <span>Висновки стануть надійними після 10 розрахованих.</span>
      </span>
    </p>
  );

  /* ── empty (AnEmpty / AnEmptyOdds / AnEmptyPeriods) ── */
  const howCard = (
    <section className="mq4t-card mq4a-how3" aria-label="Як це працює">
      <span className="mq4a-row">
        <span className="mq4a-lab">Як це працює</span>
        <span className="mq4a-mut">3 кроки</span>
      </span>
      <ol>
        {[
          [
            "Додайте записи",
            "Матч, коефіцієнт, сума. Можна прив’язати стратегію чи ціль.",
          ],
          [
            "Позначте результат",
            "Аналітика рахує лише розраховані записи — виграш або програш.",
          ],
          [
            "Дивіться, що працює",
            "Банк, прибуток за місяцями, коефіцієнти й порівняння періодів.",
          ],
        ].map(([a, b], i) => (
          <li key={a} className={i === 0 ? "is-on" : ""}>
            <i>{i + 1}</i>
            <span>
              <b>{a}</b>
              <span>{b}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
  const emptyHero = (
    <section className="mq4t-card mq4a-ehero" aria-label="Поки немає даних">
      <span className="mq4a-ehero-t">
        <span className="mq4a-lab">Поки немає даних</span>
        <h2>
          {tab === "odds"
            ? "Тут буде видно, на яких коефіцієнтах ви в плюсі"
            : tab === "periods"
              ? "Тут можна буде порівняти будь-які два періоди"
              : "Тут буде видно, як змінюється ваш банк"}
        </h2>
        <span className="mq4a-mut">
          {tab === "odds"
            ? "Що вищий коефіцієнт, то рідше треба вигравати. MatchIQ порівняє ваш вінрейт із потрібним у кожному діапазоні — після 10 розрахованих записів."
            : tab === "periods"
              ? "Прибуток, ROI, вінрейт і динаміка день за днем — для двох проміжків поруч."
              : "Кожен розрахований запис додає виграш або віднімає ставку. З них складаються банк, прибуток за місяцями й ROI — перші висновки після 10 записів."}
        </span>
        <span className="mq4a-ehero-b">
          <button
            type="button"
            className="mq4p-btn is-green"
            onClick={() => nav("/app/my-bets?tab=add")}
          >
            + Додати запис
          </button>
          <Link className="mq4a-lnk" to="/app/profile?tab=backup">
            або відновити з бекапу
          </Link>
        </span>
      </span>
      <span className="mq4a-ex" aria-hidden="true">
        {tab === "odds" ? (
          <>
            <b className="mq4a-ex-s">Найкраще</b>
            <i>приклад</i>
            <strong>1,60–1,90</strong>
            <em className="is-g">вінрейт 68% · треба 57%</em>
            <span>запас +11 п.п.</span>
          </>
        ) : tab === "periods" ? (
          <>
            <b className="mq4a-ex-s">Жовтень проти вересня</b>
            <i>приклад</i>
            <strong className="is-g">+650 ₴</strong>
            <span>прибуток · ROI +1,5 п.п.</span>
          </>
        ) : (
          <>
            <b className="mq4a-ex-s">Банк</b>
            <i>приклад</i>
            <strong>11 778 ₴</strong>
            <em className="is-g">+160 ₴ за місяць · ROI +11,4%</em>
          </>
        )}
      </span>
    </section>
  );
  const soon = (
    <div className="mq4a-soon">
      {[
        [
          "Прибуток",
          "Банк у часі, прибуток за місяцями і зв’язок коефіцієнта з результатом. Видно, де ви заробляєте, а де втрачаєте.",
          "Прибуток за місяцями",
          "Жовт. +1 790 ₴",
        ],
        [
          "Коефіцієнти",
          "Вінрейт у кожному діапазоні проти беззбитковості. Покаже, на яких коефіцієнтах ви в плюсі.",
          "Вінрейт за коефіцієнтами",
          "1,60–1,80 — найкраще",
        ],
        [
          "Періоди",
          "Будь-які два проміжки поруч: прибуток, ROI, вінрейт і динаміка день за днем.",
          "Жовтень проти вересня",
          "+650 ₴ · ROI +1,5 в.п.",
        ],
      ].map(([h, d, l, v], i) => (
        <section key={h} className="mq4a-soon-c">
          <span className="mq4a-row">
            <b>{h}</b>
            <span className="mq4a-chip is-sm">після 10 записів</span>
          </span>
          <span className="mq4a-mut">{d}</span>
          <span className="mq4a-soon-ex" aria-hidden="true">
            <span className="mq4a-mut">{l}</span>
            <b>{v}</b>
            {i === 0 && (
              <span className="mq4a-soon-bars">
                {[22, 14, 34, 18, 28, 44].map((x, j) => (
                  <i key={j} style={{ height: x }} />
                ))}
              </span>
            )}
            {i === 1 && (
              <span className="mq4a-soon-bars is-step">
                {[46, 38, 34, 30, 24, 18].map((x, j) => (
                  <i key={j} style={{ height: x }} />
                ))}
              </span>
            )}
          </span>
        </section>
      ))}
    </div>
  );

  /* ── content ── */
  const pickDialog = (
    <PeriodPickDialog
      open={pickOpen}
      pair={pair}
      phone={phone}
      onClose={() => setPickOpen(false)}
      onApply={applyPair}
    />
  );
  const customDialog = (
    <PeriodPickDialog
      open={customOpen}
      single
      pair={[range, range]}
      phone={phone}
      onClose={() => setCustomOpen(false)}
      onApply={([r]) => {
        setCustomOpen(false);
        setFilters({ period: "custom" as PeriodKey, custom: r });
      }}
    />
  );
  const tabBody =
    tab === "profit" ? (
      empty ? (
        soon
      ) : (
        <ProfitTab
          list={list}
          pool={pool}
          all={p.bets}
          moves={moves}
          start={start}
          cur={f.cur}
          phone={phone}
        />
      )
    ) : tab === "odds" ? (
      <OddsTab list={list} cur={f.cur} phone={phone} empty={empty} />
    ) : (
      <PeriodsTab
        pool={pool}
        pair={pair}
        cur={f.cur}
        phone={phone}
        onPick={() => setPickOpen(true)}
        onSwap={() => setPair([pair[1], pair[0]])}
      />
    );
  const boardHead: Record<Tab, [string, string]> = {
    profit: empty
      ? [
          "Що з’явиться в аналітиці",
          "Три розділи — відкриються, щойно буде з чого рахувати",
        ]
      : ["Прибуток", "Як змінювався результат і де він утворюється"],
    odds: [
      "Коефіцієнти",
      empty
        ? "Поки немає розрахованих ставок"
        : `${list.length} ${list.length === 1 ? "розрахована ставка" : "розрахованих ставок"} за діапазонами коефіцієнтів`,
    ],
    periods: [
      "Порівняння періодів",
      empty
        ? "Поки немає розрахованих записів"
        : "Порівнюються лише розраховані записи",
    ],
  };
  const strip = (
    <section className="mq4t-card mq4a-strip" aria-label="Банк і підсумок">
      <span className="mq4a-strip-b">
        <span className="mq4a-lab">Банк</span>
        <b>{money(bank.current, f.cur)}</b>
      </span>
      <span className="mq4a-mut">
        <b className={bank.result < 0 ? "is-r" : "is-g"}>
          {money(bank.result, f.cur, true)}
        </b>{" "}
        результат ставок
        {bank.moved !== 0 && (
          <>
            {" "}
            · <b className="is-b">{money(bank.moved, f.cur, true)}</b>{" "}
            {bank.moved > 0 ? "поклали" : "зняли"}
          </>
        )}{" "}
        · старт {money(bank.start, f.cur)}
      </span>
      <span className="mq4a-strip-k">
        <span>
          ROI{" "}
          <b className={t.roi != null && t.roi < 0 ? "is-r" : "is-g"}>
            {spct(t.roi)}
          </b>
        </span>
        <span>
          Вінрейт <b>{t.winrate != null ? `${Math.round(t.winrate)}%` : "—"}</b>
          {t.need != null && ` · потрібно ${Math.round(t.need)}%`}
        </span>
        <span>
          <b>{t.n}</b> розраховані
        </span>
      </span>
      <button
        type="button"
        className="mq4a-lnk"
        onClick={() => setTab("profit")}
      >
        Банк і підсумок — на «Прибутку» →
      </button>
    </section>
  );
  const headlineEl = head && (
    <p className="mq4a-head" role="note">
      <span className="mq4a-head-i" aria-hidden="true">
        !
      </span>
      <span>
        <b>Головне за період: «{head.name}» з’їли найбільше</b> — {head.n}{" "}
        {recW(head.n)}, {money(head.profit, f.cur, true)}. Без них результат був
        би <b className="is-g">{money(head.without, f.cur, true)}</b>, ROI{" "}
        {spct(head.roiWithout)} замість {spct(head.roi)}.
        {phone && (
          <>
            {" "}
            <Link to="/app/strategy" className="mq4a-lnk">
              Відкрити стратегію →
            </Link>
          </>
        )}
      </span>
      {!phone && (
        <Link to="/app/strategy" className="mq4a-lnk">
          Відкрити стратегію →
        </Link>
      )}
    </p>
  );

  /* ── Phone ── */
  if (phone) {
    const cnt = within(poolOf(p.bets, f), range).length;
    return (
      <div className="mq4p mq4m mq4t mq4a">
        <header className="mq4a-mtop">
          <span>
            <h1>Аналітика</h1>
            <p>
              {empty
                ? "Поки немає даних"
                : `Лише розраховані записи · ${periodShort(f)}`}
            </p>
          </span>
          {empty && (
            <button
              type="button"
              className="mq4a-mfilt"
              aria-label="Фільтри"
              onClick={() => setSheet("all")}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 6h16M7 12h10M10 18h4" />
              </svg>
            </button>
          )}
        </header>
        {!empty && (
          <div className="mq4a-mpills">
            <button
              type="button"
              className="mq4a-mpill"
              onClick={() => setSheet("period")}
            >
              Період · <b>{periodShort(f)}</b> <Caret />
            </button>
            <button
              type="button"
              className="mq4a-mpill"
              onClick={() => setSheet("game")}
            >
              Гра · <b>{GAME_LABEL[f.game]}</b> <Caret />
            </button>
            {curSeg}
          </div>
        )}
        {tabsEl("mq4a-mtabs")}
        {state || (
          <>
            {empty ? (
              <>
                <EmptyHeroPhone
                  tab={tab}
                  onAdd={() => nav("/app/my-bets?tab=add")}
                />
                {howCard}
                <EmptyBoardPhone
                  tab={tab}
                  pair={pair}
                  onPick={() => setPickOpen(true)}
                />
              </>
            ) : filteredEmpty ? (
              filteredState
            ) : tab === "profit" ? (
              <>
                <BankCard bank={bank} cur={f.cur} phone />
                <SummaryCard
                  list={list}
                  range={range}
                  rangeLabel=""
                  pending={pending}
                  cur={f.cur}
                  phone
                />
                {headlineEl}
              </>
            ) : (
              <section className="mq4t-card mq4a-mstrip">
                <span className="mq4a-row">
                  <span className="mq4a-lab">Банк</span>
                  <b>{money(bank.current, f.cur)}</b>
                </span>
                <span className="mq4a-mut">
                  <b className={bank.result < 0 ? "is-r" : "is-g"}>
                    {money(bank.result, f.cur, true)}
                  </b>{" "}
                  результат · ROI{" "}
                  <b className={t.roi != null && t.roi < 0 ? "is-r" : "is-g"}>
                    {spct(t.roi)}
                  </b>{" "}
                  · вінрейт {t.winrate != null ? Math.round(t.winrate) : "—"}% ·{" "}
                  {t.n} розраховані
                </span>
              </section>
            )}
            {fewBanner}
            {!filteredEmpty &&
              !empty &&
              (tab === "periods" ? (
                <PeriodsPhone
                  pool={pool}
                  pair={pair}
                  cur={f.cur}
                  onPick={() => setPickOpen(true)}
                />
              ) : (
                tabBody
              ))}
          </>
        )}
        <p className="mq4t-foot">{FOOT}</p>
        <Dialog open={!!sheet} onOpenChange={(o) => !o && setSheet(false)}>
          <SwipeSheet
            className="mq4p-dialog mq4t-dlg mq4a-dlg mq4a-fs"
            onClose={() => setSheet(false)}
          >
            <div className="mq4t-dlg-body">
              <div className="mq4t-dlg-head">
                <span>
                  <span className="mq4t-lab is-xs">Аналітика</span>
                  <DialogTitle>
                    {sheet === "period"
                      ? "Період"
                      : sheet === "game"
                        ? "Гра"
                        : "Фільтри"}
                  </DialogTitle>
                </span>
                <button type="button" className="mq4a-lnk is-b" onClick={reset}>
                  Скинути
                </button>
                <DialogClose className="mq4p-round" aria-label="Закрити">
                  ✕
                </DialogClose>
              </div>
              <DialogDescription className="mq4t-sr">
                Період, гра й валюта аналітики
              </DialogDescription>
              {sheet !== "game" && (
                <>
                  <span className="mq4a-lab">Період</span>
                  <div className="mq4a-fs-g is-3">
                    {PERIODS.map(([k, l]) => (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={f.period === k}
                        onClick={() =>
                          k === "custom"
                            ? setCustomOpen(true)
                            : setFilters({ period: k }, true)
                        }
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {sheet !== "period" && (
                <>
                  <span className="mq4a-lab">Гра</span>
                  <div className="mq4a-fs-g is-3">
                    {(Object.keys(GAME_LABEL) as Game[]).map((g) => (
                      <button
                        key={g}
                        type="button"
                        aria-pressed={f.game === g}
                        onClick={() => setFilters({ game: g }, true)}
                      >
                        {GAME_LABEL[g]}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <span className="mq4a-fs-n">
                <b>{cnt}</b>
                <span className="mq4a-mut">
                  розрахованих записів · {periodShort(f)} · {GAME_LABEL[f.game]}
                </span>
              </span>
            </div>
            <div className="mq4t-dlg-foot">
              <DialogClose className="mq4p-btn is-outline">
                Скасувати
              </DialogClose>
              <button
                type="button"
                className="mq4p-btn is-green"
                onClick={() => setSheet(false)}
              >
                Показати · {cnt} {recW(cnt)}
              </button>
            </div>
          </SwipeSheet>
        </Dialog>
        {pickDialog}
        {customDialog}
      </div>
    );
  }

  /* ── Web ── */
  return (
    <div className="mq4p mq4t mq4a">
      <div className="mq4t-head mq4a-headr">
        <span>
          <h1>Аналітика</h1>
          <span className="mq4t-cap">
            Картина ваших рішень — без шуму. Рахуються лише розраховані записи.
          </span>
        </span>
        <span className="mq4a-ctl">
          {periodMenu}
          {gameMenu}
          {curSeg}
        </span>
      </div>
      {state || (
        <>
          {empty ? (
            <div className="mq4a-row1 is-empty">
              {emptyHero}
              {howCard}
            </div>
          ) : filteredEmpty ? null : tab === "profit" ? (
            <>
              <div className="mq4a-row1">
                <BankCard bank={bank} cur={f.cur} />
                <SummaryCard
                  list={list}
                  range={range}
                  rangeLabel={`${dm(range.from)} – ${f.period === "custom" ? dm(range.to - 86400000) : "сьогодні"}`}
                  pending={pending}
                  cur={f.cur}
                />
              </div>
              {headlineEl}
            </>
          ) : (
            strip
          )}
          <section className="mq4a-board" aria-label={boardHead[tab][0]}>
            {tabsEl("mq4t-notch mq4a-notch")}
            <div className="mq4a-wtop">
              <span>
                <h2>{boardHead[tab][0]}</h2>
                <span className="mq4a-mut">{boardHead[tab][1]}</span>
              </span>
              {tab === "profit" && !empty && (
                <Link to="/app/my-bets?tab=records" className="mq4a-pill">
                  Відкрити записи
                </Link>
              )}
              {tab === "odds" && !empty && (
                <span className="mq4a-mut mq4a-wtop-n">
                  Лише розраховані ставки. Вінрейт сам по собі не визначає
                  прибутковість.
                </span>
              )}
            </div>
            {fewBanner}
            {filteredEmpty ? filteredState : tabBody}
          </section>
        </>
      )}
      <p className="mq4t-foot">{FOOT}</p>
      {pickDialog}
      {customDialog}
    </div>
  );
}
