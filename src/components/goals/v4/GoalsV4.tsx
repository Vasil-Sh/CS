// Цілі v4 (макети GlDark / GlWide / GlEmpty / GlStates / GlMobile / GlMobileEmpty).
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { UserDataService } from "@/lib/userDataService";
import { useGoals, type Goal, type GoalType } from "@/hooks/useGoals";
import type { Bet } from "@/types/betting";
import { readRiskStatuses } from "@/components/risk/v4/riskModel";
import {
  GoalDeleteDialog,
  GoalDetailsDialog,
  GoalDetailsPage,
  GoalPauseDialog,
  GoalResultDialog,
  GoalRulesDialog,
  PendingRecs,
} from "./GoalsV4Dialogs";
import {
  SORTS,
  TYPES,
  TYPE_CARD,
  TYPE_LABEL,
  cardVm,
  dayMonth,
  devWord,
  discipline,
  isDone,
  money,
  mult,
  num,
  odds,
  of100,
  recWord,
  sortCards,
  stepWord,
  todayCount,
  type CardVm,
  type Discipline,
  type LadderVm,
  type SortKey,
} from "./goalsModel";
import {
  ChanceText,
  EmptyArt,
  Ico,
  LadderChart,
  MilestoneTile,
  Ring,
  TypeIco,
} from "./GoalsV4Parts";
import { GoalCreateDialog } from "./GoalCreateDialog";
import "@/components/profile/v4/ProfileV4.css";
import "@/components/telegram/v4/TelegramV4.css";
import "./GoalsV4.css";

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

const lm = (l: LadderVm, n: number) => money(n, l.cur);
/** ▶ as a drawn icon: the text arrow turns into an emoji on iPhone. */
const Play = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" />
  </svg>
);
const PauseI = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor" />
  </svg>
);

const FOOT =
  "Цілі й кроки — ваш особистий план і не гарантують результату. MatchIQ — інструмент обліку, не букмекер: не приймає ставки. 21+ · Відповідальна гра: ліміти в Профілі.";

export default function GoalsV4() {
  const h = useGoals();
  const navigate = useNavigate();
  const { user } = useAuth();
  const me = user?.username || "";
  const phone = useIsPhone();

  const [tab, setTab] = useState<"active" | "done">("active");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("main");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [stairs, setStairs] = useState<Goal | null>(null);
  const [pauseOf, setPauseOf] = useState<Goal | null>(null);
  const [rulesOf, setRulesOf] = useState<Goal | null>(null);
  const [result, setResult] = useState<Goal | null>(null);
  const [create, setCreate] = useState<{ type: GoalType | null } | null>(null);

  // the journal: linked records come from it; re-read when goals change
  const bets = useMemo<Bet[]>(
    () => UserDataService.getUserData<Bet[]>(me, "mybets_data", []) || [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [me, h.goals],
  );
  const disc = useMemo(() => discipline(h.goals, bets), [h.goals, bets]);
  /** Days in a row (up to today) without deviations, once there were bets. */
  const streak = useMemo(() => {
    if (!disc.activeDays) return 0;
    let n = 0;
    for (let i = disc.days.length - 1; i >= 0; i--) {
      if (disc.days[i].state === "bad") break;
      n++;
    }
    return n;
  }, [disc]);
  const cards = useMemo(() => {
    const m = new Map<string, CardVm>();
    for (const g of h.goals)
      m.set(g.id, cardVm(g, bets, disc.perGoal.get(g.id) || 0));
    return m;
  }, [h.goals, bets, disc]);

  const active = h.goals.filter((g) => !isDone(g));
  const done = h.goals.filter(isDone);
  const primary = active.find((g) => g.isPrimary) || null;
  const focus =
    h.goals.find((g) => g.id === focusId) ||
    primary ||
    active.find((g) => !g.paused) ||
    active[0] ||
    null;
  const pool = tab === "active" ? active : done;
  const ql = q.trim().toLowerCase();
  const shown = sortCards(
    pool
      .filter((g) => !ql || g.name.toLowerCase().includes(ql))
      .map((g) => cards.get(g.id)!),
    tab === "active" ? sort : "main",
  );

  useEffect(() => {
    if (focusId && !h.goals.some((g) => g.id === focusId)) setFocusId(null);
  }, [h.goals, focusId]);

  const openCreate = (type?: GoalType) => setCreate({ type: type || null });
  const addRecord = (g: Goal) => {
    try {
      sessionStorage.setItem("mq_prefill_goal", g.id);
    } catch {
      /* the goal is picked by hand */
    }
    navigate("/app/my-bets?tab=add");
  };
  const pick = (g: Goal) => {
    if (isDone(g)) return setResult(g);
    setFocusId(g.id);
    if (!phone)
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")
          .matches
          ? "auto"
          : "smooth",
      });
  };
  /** Pause opens the sheet; a paused goal resumes at once. */
  const pause = (g: Goal) => (g.paused ? h.togglePause(g.id) : setPauseOf(g));
  const blockName = readRiskStatuses().find((s) => s.level === "block")?.name;
  const empty = h.goals.length === 0;
  const deleteObj = h.goals.find((g) => g.id === h.goalToDelete) || null;

  const menu = (g: Goal, cls = "") => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <span
          role="button"
          tabIndex={0}
          className={`mq4g-more ${cls}`}
          aria-label={`Дії з ціллю «${g.name}»`}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <Ico n="more" s={16} w={2.4} />
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="mq4g-menu">
        {!isDone(g) && !g.isPrimary && (
          <DropdownMenuItem onSelect={() => h.setPrimaryGoal(g.id)}>
            ☆ Зробити основною
          </DropdownMenuItem>
        )}
        {!isDone(g) && (
          <DropdownMenuItem onSelect={() => setStairs(g)}>
            {g.type === "ladder" ? "Деталі й план кроків" : "Деталі"}
          </DropdownMenuItem>
        )}
        {!isDone(g) && (
          <DropdownMenuItem onSelect={() => pause(g)}>
            {g.paused ? "Продовжити" : "Поставити на паузу"}
          </DropdownMenuItem>
        )}
        {isDone(g) && (
          <DropdownMenuItem onSelect={() => setResult(g)}>
            Підсумок
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          className="mq4g-menu-del"
          onSelect={() => h.confirmDeleteGoal(g.id)}
        >
          Видалити
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const dialogs = (
    <>
      <GoalCreateDialog
        open={!!create}
        initialType={create?.type}
        goals={h.goals}
        phone={phone}
        onClose={() => setCreate(null)}
        onCreate={h.createGoalFrom}
      />
      <GoalDetailsDialog
        goal={
          !phone && stairs
            ? h.goals.find((g) => g.id === stairs.id) || null
            : null
        }
        bets={bets}
        devs={stairs ? disc.perGoal.get(stairs.id) || 0 : 0}
        phone={phone}
        onClose={() => setStairs(null)}
        onAdd={(g) => {
          setStairs(null);
          addRecord(g);
        }}
        onPause={(g) => {
          setStairs(null);
          pause(g);
        }}
        onFinish={(g) => {
          setStairs(null);
          h.finishGoal(g.id);
          setResult({ ...g });
        }}
        onRecords={() => navigate("/app/my-bets")}
        onEdit={(g) => setRulesOf(g)}
      />
      <GoalRulesDialog
        goal={rulesOf}
        onClose={() => setRulesOf(null)}
        onSave={(g, patch) => {
          h.updateGoal(g.id, patch);
          setRulesOf(null);
        }}
      />
      <GoalPauseDialog
        goal={pauseOf}
        streak={streak}
        onClose={() => setPauseOf(null)}
        onPause={(g, until, why) => {
          h.pauseGoal(g.id, until, why);
          setPauseOf(null);
        }}
      />
      <GoalResultDialog
        goal={result ? h.goals.find((g) => g.id === result.id) || null : null}
        bets={bets}
        devs={result ? disc.perGoal.get(result.id) || 0 : 0}
        onClose={() => setResult(null)}
        onNext={(g) => {
          setResult(null);
          openCreate(g.type);
        }}
      />
      <GoalDeleteDialog
        goal={h.showDeleteDialog ? deleteObj : null}
        bets={bets}
        phone={phone}
        onClose={() => h.setShowDeleteDialog(false)}
        onDelete={() => h.deleteGoal()}
        onFinish={(g) => {
          h.setShowDeleteDialog(false);
          h.finishGoal(g.id);
        }}
      />
    </>
  );

  /* ── Focus: the big dark card + the white «next bet» panel ── */
  const chips = (g: Goal, short?: boolean) => (
    <span className="mq4g-chips">
      <span className="mq4g-gk is-glass">
        <TypeIco t={g.type} s={13} /> {TYPE_LABEL[g.type]}
      </span>
      {g.isPrimary && (
        <span className="mq4g-gk is-sel">
          ★ {short ? "Основна" : "Основна ціль"}
        </span>
      )}
      {g.paused && <span className="mq4g-gk is-pause">❚❚ На паузі</span>}
    </span>
  );
  /** «10 → 1 000 ₴» after a ladder's own name (unless the name says it). */
  const range = (g: Goal, l?: LadderVm) =>
    l && !/→|->/.test(g.name) ? (
      <span className="mq4g-range">
        {num(l.start)} → {lm(l, l.target)}
      </span>
    ) : null;
  const capOf = (g: Goal, l?: LadderVm) =>
    [
      l ? `${lm(l, l.start)} виділено з банку` : null,
      g.createdAt ? dayMonth(g.createdAt) : null,
      g.deadline ? `до ${dayMonth(g.deadline)}` : "без терміну",
    ]
      .filter(Boolean)
      .join(" · ");

  const nextPanel = (g: Goal, inPhone?: boolean) => {
    const c = cards.get(g.id)!;
    const l = c.ladder;
    const lim = g.betsPerDay || 0;
    const today = todayCount(g, bets);
    const rules = [
      lim ? `до ${lim} ставок на день` : null,
      blockName ? `без «${blockName}»` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    const kv = (k: string, v: ReactNode, cls = "") => (
      <span className={`mq4g-kv ${cls}`} key={k}>
        <span>{k}</span>
        <b>{v}</b>
      </span>
    );
    const rows: ReactNode[] = l
      ? [
          kv("Коефіцієнт", `${odds(l.min)} – ${odds(l.max)}`),
          kv(
            "Після виграшу",
            `${num(l.afterMin)} – ${lm(l, l.afterMax)}${l.nextMs && l.nextMs.step === l.done + 1 && !l.nextMs.target ? ` · рубіж ${l.nextMs.label}` : ""}`,
            "is-up",
          ),
          kv(
            "Після програшу",
            l.strict
              ? `лесенка завершиться · −${lm(l, l.start)}`
              : `знову зі старту · ${lm(l, l.start)}`,
            "is-down",
          ),
        ]
      : [
          kv("Зараз", c.val),
          kv("Ціль", c.of.replace(/^(із|ціль) /, "")),
          kv("Записів", `${c.recs}`),
        ];
    if (inPhone && lim)
      rows.push(kv("Ліміт на сьогодні", `${today} з ${lim} ставок`));
    if (rules) rows.push(kv(inPhone ? "Правила" : "Правила цілі", rules));
    return (
      <section
        className={`mq4g-next${inPhone ? " is-in" : " mq4t-card"}`}
        aria-label="Наступна ставка"
      >
        <span className="mq4g-next-h">
          <span>
            {g.paused
              ? "Ціль на паузі"
              : l
                ? c.pending.some(
                    (b) =>
                      Number(b.odds) >= l.min - 1e-9 &&
                      Number(b.odds) <= l.max + 1e-9,
                  )
                  ? `Крок ${Math.min(l.done + 1, l.total)} · ставку зроблено`
                  : `Наступна ставка · крок ${Math.min(l.done + 1, l.total)}`
                : "До цілі"}
          </span>
          {!inPhone && <span className="mq4g-next-g">{g.name}</span>}
        </span>
        <span className={`mq4g-next-big${g.paused ? " is-dim" : ""}`}>
          {l ? (
            <>
              {num(l.stake)} <small>{l.cur}</small>
            </>
          ) : (
            c.next?.replace(/^Далі: до цілі /, "") || c.val
          )}
        </span>
        <span className="mq4g-next-sub">
          {g.paused
            ? `На паузі з ${dayMonth(g.pausedAt) || "—"}${g.pauseUntil ? ` до ${dayMonth(g.pauseUntil)}` : ""}: ліміти й темп не рахуються`
            : l
              ? "весь банк лесенки на одну ставку"
              : c.pace.text}
        </span>
        <div className="mq4g-kvs">{rows}</div>
        {!inPhone && lim > 0 && (
          <div className="mq4g-limit">
            <span>
              <span>Ліміт на сьогодні</span>
              <b>
                {today} з {lim} ставок
              </b>
            </span>
            <span
              className="mq4g-limit-bar"
              style={{
                gridTemplateColumns: `repeat(${Math.min(lim, 10)}, 1fr)`,
              }}
            >
              {Array.from({ length: Math.min(lim, 10) }, (_, i) => (
                <i
                  key={i}
                  className={
                    i < today ? (today > lim ? "is-over" : "is-on") : ""
                  }
                />
              ))}
            </span>
          </div>
        )}
        {!inPhone && (
          <span className="mq4g-next-note">
            Перед записом перевіримо коефіцієнт, ліміт дня і статус команд у
            «Ризиках».
          </span>
        )}
        <span className="mq4g-next-act">
          {g.paused ? (
            <button
              type="button"
              className="mq4p-btn is-green mq4g-ib"
              onClick={() => pause(g)}
            >
              <Play /> Продовжити ціль
            </button>
          ) : l && c.pending.length ? (
            // the step's bet is already recorded — show it, not another «+»
            <PendingRecs c={c} />
          ) : (
            <button
              type="button"
              className="mq4p-btn is-green"
              onClick={() => addRecord(g)}
            >
              + Додати запис{l ? ` кроку ${Math.min(l.done + 1, l.total)}` : ""}
            </button>
          )}
          {!inPhone && l && (
            <button
              type="button"
              className="mq4g-wbtn"
              onClick={() => setStairs(g)}
            >
              План кроків
            </button>
          )}
          {!inPhone && !g.paused && (
            <button
              type="button"
              className="mq4g-wbtn is-round"
              aria-label="Поставити на паузу"
              title="Пауза"
              onClick={() => pause(g)}
            >
              <PauseI />
            </button>
          )}
        </span>
        {inPhone && !g.paused && (
          <span className="mq4g-next-note is-c">
            Перед записом перевіримо коефіцієнт, ліміт дня і статус команд у
            «Ризиках».
          </span>
        )}
      </section>
    );
  };

  const ladderBody = (l: LadderVm, ph?: boolean) => {
    const ms = l.milestones;
    const at = Math.max(
      0,
      ms.findIndex((m) => !m.reached),
    );
    const tiles = ph ? ms : ms.slice(Math.max(0, Math.min(at, ms.length - 4)));
    return (
      <>
        <LadderChart l={l} phone={ph} />
        <span className="mq4g-axis">
          <span>Старт {lm(l, l.start)}</span>
          <span>
            {!ph && `Виконано ${l.done} ${stepWord(l.done)} · `}
            залишилось {lm(l, l.left)}
          </span>
          <span>Ціль {lm(l, l.target)}</span>
        </span>
        <div className={ph ? "mq4g-mss is-scroll" : "mq4g-mss"}>
          {tiles.slice(0, ph ? 8 : 4).map((m) => (
            <MilestoneTile key={m.label} m={m} phone={ph} cur={l.cur} />
          ))}
        </div>
        <div className="mq4g-chance">
          <span className="mq4g-chance-n">
            <span>
              <b>{of100(l.chance)}</b>
              <span>
                з 100{ph ? ` лесенок доходять до ${lm(l, l.target)}` : ""}
              </span>
            </span>
            {!ph && (
              <span className="mq4g-cap">
                лесенок доходять до {lm(l, l.target)}
              </span>
            )}
          </span>
          <span className="mq4g-chance-t">
            <ChanceText l={l} />
          </span>
        </div>
      </>
    );
  };

  const simpleBody = (c: CardVm) => (
    <>
      <div className="mq4g-sbar">
        <span className="mq4g-sbar-t">
          <span style={{ width: `${Math.round(c.ring.p * 100)}%` }} />
        </span>
        <span className="mq4g-axis">
          <span>{c.sub}</span>
          <span>{c.of}</span>
        </span>
      </div>
      <div className={`mq4g-pace2 is-${c.pace.tone}`}>
        <b>{c.pace.icon}</b>
        <span>
          {c.pace.text}
          {c.next && <span className="mq4g-cap">{c.next}</span>}
        </span>
      </div>
    </>
  );

  const focusCard = (g: Goal) => {
    const c = cards.get(g.id)!;
    const l = c.ladder;
    return (
      <section className="mq4t-card mq4g-focus" aria-labelledby="mq4g-fh">
        <div className="mq4g-focus-top">
          <span className="mq4g-focus-t">
            {chips(g)}
            <h2 id="mq4g-fh">
              {g.name}
              {range(g, l)}
            </h2>
            <span className="mq4g-cap">{capOf(g, l)}</span>
          </span>
          <span className="mq4g-focus-big">
            <span className={`mq4g-num${c.valRed ? " is-red" : ""}`}>
              {l ? mult(l.mult) : c.val}
            </span>
            <span className="mq4g-cap">
              {l
                ? `від старту · крок ${Math.min(l.done + 1, l.total)} з ${l.total}`
                : c.of}
            </span>
          </span>
        </div>
        {l ? ladderBody(l) : simpleBody(c)}
      </section>
    );
  };

  /* ── Cards ── */
  const foot = (c: CardVm, on: boolean) => {
    const g = c.goal;
    let right: ReactNode = null;
    if (isDone(g))
      right = (
        <b className={g.status === "completed" ? "is-g" : "is-r"}>
          {g.status === "completed" ? "✓ Виконано" : "Не виконано"}
        </b>
      );
    else if (g.paused)
      right = (
        <span
          role="button"
          tabIndex={0}
          className="mq4g-resume"
          onClick={(e) => {
            e.stopPropagation();
            pause(g);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              pause(g);
            }
          }}
        >
          <Play /> Продовжити
        </span>
      );
    else if (c.devs)
      right = (
        <b className="is-r">
          ! {c.devs} {devWord(c.devs)}
        </b>
      );
    else if (on && c.ladder)
      right = (
        <span className="mq4g-mut">
          наступна ставка {lm(c.ladder, c.ladder.stake)}
        </span>
      );
    else if (c.recs) right = <b className="is-g">✓ Правила</b>;
    return (
      <span className="mq4g-ft">
        <span className="mq4g-mut">
          {c.recs} {recWord(c.recs)}
        </span>
        {right}
      </span>
    );
  };
  const star = (g: Goal) =>
    !isDone(g) &&
    !g.isPrimary && (
      <span
        role="button"
        tabIndex={0}
        className="mq4g-star"
        aria-label="Зробити основною"
        title="Зробити основною"
        onClick={(e) => {
          e.stopPropagation();
          h.setPrimaryGoal(g.id);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            h.setPrimaryGoal(g.id);
          }
        }}
      >
        {phone ? "☆ Зробити основною" : "☆"}
      </span>
    );

  const card = (c: CardVm) => {
    const g = c.goal;
    const on = !phone && !isDone(g) && focus?.id === g.id;
    const exp = phone && open === g.id;
    return (
      <div
        key={g.id}
        role="button"
        tabIndex={0}
        className={`mq4g-card${on ? " is-on" : ""}${g.paused ? " is-paused" : ""}${exp ? " is-open" : ""}${phone && g.isPrimary ? " is-main" : ""}`}
        aria-pressed={phone ? undefined : on}
        aria-expanded={phone ? exp : undefined}
        onClick={() => (phone ? setOpen(exp ? null : g.id) : pick(g))}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (phone) setOpen(exp ? null : g.id);
            else pick(g);
          }
        }}
      >
        <span className="mq4g-card-h">
          {!phone && (
            <span className="mq4g-ti">
              <TypeIco t={g.type} />
            </span>
          )}
          <span className="mq4g-mut mq4g-kind">{c.kind}</span>
          {g.isPrimary && !isDone(g) && (
            <span className="mq4g-gk is-sel is-sm">★ Основна</span>
          )}
          {g.paused && !isDone(g) && (
            <span className="mq4g-gk is-pausec is-sm">❚❚ На паузі</span>
          )}
          {isDone(g) && (
            <span
              className={`mq4g-gk is-sm ${g.status === "completed" ? "is-okc" : "is-failc"}`}
            >
              {g.status === "completed" ? "✓ Виконано" : "Не виконано"}
            </span>
          )}
          <span className="mq4g-card-x">
            {star(g)}
            {!phone && menu(g)}
          </span>
        </span>
        <span className="mq4g-card-m">
          <span className={`mq4g-card-v${g.paused ? " is-dim" : ""}`}>
            <b className="mq4g-card-n">{g.name}</b>
            <span className="mq4g-card-val">
              <span className={c.valRed ? "is-r" : ""}>{c.val}</span>
              <span className="mq4g-mut">{c.of}</span>
            </span>
            <span className="mq4g-mut mq4g-xs">{c.sub}</span>
          </span>
          <span className="mq4g-card-r">
            <Ring
              p={c.ring.p}
              label={c.ring.label}
              color={g.paused ? "#aab0bd" : c.ring.color}
              aria={c.ring.aria}
              dark={on}
              red={c.valRed}
            />
            {phone && (
              <span className="mq4g-chev">
                <Ico n="down" s={14} w={2.2} />
              </span>
            )}
          </span>
        </span>
        <span className={`mq4g-pace is-${on ? "dark" : c.pace.tone}`}>
          <b>{c.pace.icon}</b>
          {c.pace.text}
        </span>
        {c.next && !isDone(g) && <span className="mq4g-nxt">{c.next}</span>}
        {foot(c, on)}
        {phone && (
          <div className="mq4g-x">
            <div>
              <span className="mq4g-xact">
                <button
                  type="button"
                  className="is-dark"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isDone(g)) setResult(g);
                    else setStairs(g);
                  }}
                >
                  {isDone(g) ? "Підсумок" : "Деталі"}
                </button>
                {!isDone(g) ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      pause(g);
                    }}
                  >
                    {g.paused ? (
                      <>
                        <Play /> Продовжити
                      </>
                    ) : (
                      <>
                        <PauseI /> Пауза
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openCreate(g.type);
                    }}
                  >
                    Ще раз
                  </button>
                )}
                <button
                  type="button"
                  className="is-del"
                  onClick={(e) => {
                    e.stopPropagation();
                    h.confirmDeleteGoal(g.id);
                  }}
                >
                  Видалити
                </button>
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };

  const noResults = ql && !shown.length && (
    <div className="mq4g-nores">
      <span className="mq4g-nores-q">?</span>
      <b>Цілей за «{q.trim()}» немає</b>
      <span>
        Серед {tab === "active" ? "активних" : "завершених"} цілей такої немає.{" "}
        {tab === "active"
          ? "Пошукайте в завершених або створіть нову."
          : "Пошукайте в активних."}
      </span>
      <span className="mq4g-nores-b">
        <button
          type="button"
          className="mq4g-wbtn"
          onClick={() => setTab(tab === "active" ? "done" : "active")}
        >
          {tab === "active" ? "У завершених" : "В активних"}
        </button>
        {tab === "active" && (
          <button
            type="button"
            className="mq4p-btn is-green"
            onClick={() => openCreate()}
          >
            + Нова ціль
          </button>
        )}
      </span>
    </div>
  );

  const emptyList = (
    <div className="mq4g-elist">
      <span className="mq4g-elist-i" aria-hidden="true">
        {tab === "done" ? "✓" : "+"}
      </span>
      <b>
        {tab === "done" ? "Завершених цілей ще немає" : "Активних цілей немає"}
      </b>
      <span>
        {tab === "done"
          ? "Коли ціль буде досягнута або ви її завершите, вона з’явиться тут — з підсумком: прибуток, вінрейт і дисципліна."
          : "Створіть нову ціль або продовжіть одну з завершених."}
      </span>
      <button
        type="button"
        className="mq4g-wbtn"
        onClick={() => (tab === "done" ? setTab("active") : openCreate())}
      >
        {tab === "done" ? "До активних цілей" : "+ Нова ціль"}
      </button>
    </div>
  );
  const typeCards = (
    <div className="mq4g-types">
      {TYPES.map((t) => (
        <button
          key={t}
          type="button"
          className="mq4g-card mq4g-type"
          onClick={() => openCreate(t)}
        >
          <span className="mq4g-ti is-big">
            <TypeIco t={t} s={18} />
          </span>
          <b>{TYPE_CARD[t].title}</b>
          <span className="mq4g-mut">
            {phone ? TYPE_CARD[t].short : TYPE_CARD[t].desc}
          </span>
          <span className="mq4g-type-ex">{TYPE_CARD[t].ex}</span>
          <span className="mq4g-type-go">Створити →</span>
        </button>
      ))}
    </div>
  );

  const how = (
    <section className="mq4t-card mq4g-how" aria-labelledby="mq4g-hw">
      <span className="mq4g-row">
        <span id="mq4g-hw" className="mq4t-lab">
          Як це працює
        </span>
        <span className="mq4g-cap">3 кроки · ~1 хвилина</span>
      </span>
      <ol>
        <li>
          <span className="mq4g-how-h">
            <span className="mq4g-stepn is-on">1</span>
            <b>Оберіть тип і число</b>
          </span>
          <span className="mq4g-how-c">
            <span className="mq4g-gk is-white">
              <TypeIco t="amount" s={12} /> 100 000 ₴
            </span>
            <span className="mq4g-gk is-glass2">
              <TypeIco t="roi" s={12} /> ROI 15%
            </span>
            <span className="mq4g-gk is-glass2">
              <TypeIco t="winrate" s={12} /> 60%
            </span>
            <span className="mq4g-gk is-glass2">
              <TypeIco t="ladder" s={12} /> лесенка
            </span>
          </span>
        </li>
        <li>
          <span className="mq4g-how-h">
            <span className="mq4g-stepn">2</span>
            <b>Задайте правила</b>
            <span className="mq4g-cap">необов’язково</span>
          </span>
          <span className="mq4g-how-c">
            <span className="mq4g-gk is-glass2">до 5 ставок на день</span>
            <span className="mq4g-gk is-glass2">коеф. 1,30 – 2,00</span>
          </span>
        </li>
        <li>
          <span className="mq4g-how-h">
            <span className="mq4g-stepn">3</span>
            <b>Прив’язуйте записи</b>
          </span>
          <span className="mq4g-how-ex">
            <span>
              <span className="mq4g-mut">Додати запис · Ціль</span>
              <b>Банк 100 000 ₴</b>
            </span>
            <span>
              <span className="mq4g-how-bar">
                <span />
              </span>
              <b className="is-g">+1 840 ₴</b>
            </span>
          </span>
        </li>
      </ol>
    </section>
  );

  const emptyHero = (
    <section className="mq4t-card mq4g-ehero">
      <div className="mq4g-ehero-t">
        <span className="mq4t-lab">Основна ціль</span>
        <h2>
          Поставте першу ціль — і MatchIQ покаже, скільки лишилось і чи
          встигаєте
        </h2>
        <span className="mq4g-cap">
          Прив’язуйте записи до цілі у формі «Додати запис». Прогрес, темп і
          дисципліна рахуються автоматично.
        </span>
        {!phone && (
          <span>
            <button
              type="button"
              className="mq4p-btn is-green mq4g-cta"
              onClick={() => openCreate()}
            >
              + Створити ціль
            </button>
          </span>
        )}
      </div>
      <div className="mq4g-ehero-a">
        <EmptyArt />
      </div>
      {phone && (
        <button
          type="button"
          className="mq4p-btn is-green mq4g-cta is-full"
          onClick={() => openCreate()}
        >
          + Створити ціль
        </button>
      )}
    </section>
  );

  const disciplineCard = (d: Discipline) => {
    const any = d.activeDays > 0;
    const heat = (
      <div
        className="mq4g-heat"
        role="img"
        aria-label={`Дисципліна за 14 днів: ${d.devs} ${devWord(d.devs)}, днів зі ставками — ${d.activeDays}`}
      >
        {d.days.map((x) => (
          <span
            key={x.key}
            className={`is-${x.state}${x.today ? " is-today" : ""}`}
            title={`${x.d}${x.today ? " · сьогодні" : ""}`}
          />
        ))}
      </div>
    );
    const days = (
      <div className="mq4g-heat is-days" aria-hidden="true">
        {d.days.map((x) => (
          <i key={x.key} className={x.today ? "is-today" : ""}>
            {x.d}
          </i>
        ))}
      </div>
    );
    const legend = (
      <span className="mq4g-legend">
        <span>
          <i className="is-ok" />
          за правилами
        </span>
        <span>
          <i className="is-bad" />
          відхилення
        </span>
        <span>
          <i className="is-none" />
          без ставок
        </span>
        {!phone && (
          <span className="mq4g-legend-r">
            Завершені цілі — у вкладці «Завершені» вище
          </span>
        )}
      </span>
    );
    const tone = (r: Discipline["rules"][number]) =>
      !d.activeDays || r.ok === r.of ? "is-g" : "is-a";
    if (phone)
      return (
        <section className="mq4t-card mq4g-disc is-phone">
          <span className="mq4g-row">
            <span className="mq4t-lab">Дисципліна за 14 днів</span>
            <span className="mq4g-cap">
              <b className={d.devs ? "mq4g-gold" : "mq4g-ok"}>{d.devs}</b>{" "}
              {devWord(d.devs)} за {d.activeDays}{" "}
              {d.activeDays === 1 ? "день" : "днів"}
            </span>
          </span>
          <span className="mq4g-cap">
            Правила ваших цілей: ліміт ставок, коефіцієнти, статуси команд у
            «Ризиках»
          </span>
          {heat}
          {days}
          {legend}
          {d.rules.map((r) => (
            <div key={r.key} className="mq4g-rule">
              <i className={tone(r)} />
              <span>
                <b>{r.title}</b>
                <span className="mq4g-cap">{r.note}</span>
              </span>
              <b className={tone(r)}>{any ? `${r.ok} з ${r.of}` : "—"}</b>
            </div>
          ))}
        </section>
      );
    return (
      <section className="mq4t-card mq4g-disc" aria-labelledby="mq4g-ds">
        <span className="mq4g-row">
          <span id="mq4g-ds" className="mq4t-lab">
            Дисципліна за 14 днів
          </span>
          <span className="mq4g-cap">
            правила ваших цілей: ліміт ставок, коефіцієнти, статуси команд у
            «Ризиках»
          </span>
        </span>
        <div className="mq4g-disc-m">
          <span className="mq4g-disc-n">
            <span className={`mq4g-num${d.devs ? " is-gold" : " is-ok"}`}>
              {d.devs}
            </span>
            <span className="mq4g-cap">
              {devWord(d.devs)}
              <br />
              за {d.activeDays} {d.activeDays === 1 ? "день" : "днів"} зі
              ставками
            </span>
          </span>
          <div className="mq4g-disc-h">
            {heat}
            {days}
          </div>
          <div className="mq4g-disc-r">
            {d.rules.map((r) => (
              <span key={r.key} className="mq4g-rrow">
                <b>{r.title}</b>
                <b className={tone(r)}>{any ? `${r.ok} з ${r.of}` : "—"}</b>
                <span className="mq4g-cap">{r.note}</span>
              </span>
            ))}
          </div>
        </div>
        {legend}
      </section>
    );
  };

  /* ── Phone ── */
  const pageGoal =
    phone && stairs ? h.goals.find((g) => g.id === stairs.id) || null : null;
  if (pageGoal)
    return (
      <>
        <GoalDetailsPage
          goal={pageGoal}
          bets={bets}
          devs={disc.perGoal.get(pageGoal.id) || 0}
          foot={FOOT}
          onBack={() => setStairs(null)}
          onAdd={(g) => {
            setStairs(null);
            addRecord(g);
          }}
          onFinish={(g) => {
            setStairs(null);
            h.finishGoal(g.id);
            setResult({ ...g });
          }}
          onEdit={(g) => setRulesOf(g)}
          onRecords={() => navigate("/app/my-bets")}
          onPause={(g) => pause(g)}
          onDelete={(g) => h.confirmDeleteGoal(g.id)}
        />
        {dialogs}
      </>
    );
  if (phone) {
    const fc = focus ? cards.get(focus.id)! : null;
    return (
      <div className="mq4p mq4m mq4t mq4g">
        <header className="mq4m-top mq4g-mtop">
          <span>
            <h1>Цілі</h1>
            <p>
              {empty
                ? "Поки жодної цілі"
                : `${active.length} ${active.length === 1 ? "активна" : "активних"}${primary ? " · 1 основна" : ""}`}
            </p>
          </span>
          <button
            type="button"
            className="mq4g-fab"
            aria-label="Нова ціль"
            onClick={() => openCreate()}
          >
            <Ico n="plus" s={22} w={2} />
          </button>
        </header>
        {empty ? (
          <>
            {emptyHero}
            <section className="mq4g-list is-types">
              <span className="mq4g-list-h is-big">
                Оберіть тип першої цілі
              </span>
              {typeCards}
            </section>
            {how}
          </>
        ) : (
          <>
            {focus && fc && !isDone(focus) && (
              <section className="mq4t-card mq4g-mfocus">
                {chips(focus, true)}
                <span className="mq4g-mfocus-t">
                  <button
                    type="button"
                    className="mq4g-mname"
                    onClick={() => setStairs(focus)}
                  >
                    <b>
                      {focus.name}
                      {range(focus, fc.ladder)}
                    </b>
                    <span aria-hidden="true">›</span>
                  </button>
                  <span className="mq4g-cap">{capOf(focus, fc.ladder)}</span>
                </span>
                <span className="mq4g-mbig">
                  <span className={`mq4g-num${fc.valRed ? " is-red" : ""}`}>
                    {fc.ladder ? mult(fc.ladder.mult) : fc.val}
                  </span>
                  <span className="mq4g-cap">
                    {fc.ladder
                      ? `від старту · крок ${Math.min(fc.ladder.done + 1, fc.ladder.total)} з ${fc.ladder.total}`
                      : fc.of}
                  </span>
                </span>
                {fc.ladder ? ladderBody(fc.ladder, true) : simpleBody(fc)}
                {nextPanel(focus, true)}
                <div className="mq4g-mbtns">
                  <button
                    type="button"
                    className="mq4g-obtn"
                    onClick={() => setStairs(focus)}
                  >
                    {fc.ladder ? "План кроків" : "Деталі"}
                  </button>
                  <button
                    type="button"
                    className="mq4g-obtn"
                    onClick={() => pause(focus)}
                  >
                    {focus.paused ? (
                      <>
                        <Play /> Продовжити
                      </>
                    ) : (
                      <>
                        <PauseI /> Пауза
                      </>
                    )}
                  </button>
                </div>
              </section>
            )}
            <section
              className="mq4t-card mq4g-mfilter"
              aria-label="Фільтри цілей"
            >
              <div className="mq4g-seg" role="group" aria-label="Цілі">
                {(
                  [
                    ["active", "Активні", active.length],
                    ["done", "Завершені", done.length],
                  ] as const
                ).map(([k, l, n]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={tab === k}
                    onClick={() => setTab(k)}
                  >
                    {l}
                    <span>{n}</span>
                  </button>
                ))}
              </div>
              <label className="mq4g-msearch">
                <span className="mq4t-sr">Пошук цілі</span>
                <Ico n="search" s={14} w={2} />
                <input
                  type="search"
                  placeholder="Пошук цілі"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
                {q && (
                  <button
                    type="button"
                    className="mq4g-sclear"
                    aria-label="Очистити пошук"
                    onClick={() => setQ("")}
                  >
                    <Ico n="close" s={13} w={2.2} />
                  </button>
                )}
              </label>
              {tab === "active" && (
                <div className="mq4g-sorts">
                  {SORTS.map((o) => (
                    <button
                      key={o.k}
                      type="button"
                      aria-pressed={sort === o.k}
                      onClick={() => setSort(o.k)}
                    >
                      {o.l}
                    </button>
                  ))}
                </div>
              )}
            </section>
            <section className="mq4g-list">
              <span className="mq4g-list-h">
                {tab === "active"
                  ? "Мої цілі · натисніть, щоб відкрити дії"
                  : "Завершені · натисніть, щоб побачити підсумок"}
              </span>
              {shown.map(card)}
              {noResults}
              {!ql && !shown.length && emptyList}
              {tab === "active" && (
                <button
                  type="button"
                  className="mq4g-mnew"
                  onClick={() => openCreate()}
                >
                  <span className="p">+</span>Нова ціль · з нуля або з шаблону
                </button>
              )}
            </section>
            {disciplineCard(disc)}
          </>
        )}
        <p className="mq4t-foot">{FOOT}</p>
        {dialogs}
      </div>
    );
  }

  /* ── Web ── */
  return (
    <div className="mq4p mq4t mq4g">
      <div className="mq4t-head">
        <span>
          <h1>Цілі</h1>
          <span className="mq4t-cap mq4g-hcap">
            План на банк, ROI чи відсоток перемог. Прив’язуйте записи — MatchIQ
            рахує прогрес, темп і чи тримаєтесь ви своїх правил.
          </span>
        </span>
        <button
          type="button"
          className="mq4p-btn is-green mq4t-addbtn"
          onClick={() => openCreate()}
        >
          <Ico n="plus" s={16} w={2} /> Нова ціль
        </button>
      </div>
      {empty ? (
        <div className="mq4g-row1">
          {emptyHero}
          {how}
        </div>
      ) : (
        focus &&
        !isDone(focus) && (
          <div className="mq4g-row1">
            {focusCard(focus)}
            {nextPanel(focus)}
          </div>
        )
      )}
      <section className="mq4g-board" aria-label="Мої цілі">
        <div className="mq4t-notch mq4g-notch" role="group" aria-label="Цілі">
          {(
            [
              ["active", "Активні", active.length],
              ["done", "Завершені", done.length],
            ] as const
          ).map(([k, l, n]) => (
            <button
              key={k}
              type="button"
              aria-pressed={tab === k}
              onClick={() => setTab(k)}
            >
              {l}
              <i>{n}</i>
            </button>
          ))}
        </div>
        <div className="mq4t-wtop mq4g-wtop">
          <span>
            <h2>Мої цілі</h2>
            <span className="mq4t-wcount">
              {empty
                ? "Оберіть тип першої цілі"
                : tab === "active"
                  ? "Натисніть на ціль, щоб відкрити її вгорі; ☆ — зробити основною"
                  : "Натисніть на ціль, щоб побачити підсумок"}
            </span>
          </span>
          {!empty && (
            <span className="mq4t-tools">
              <label className="mq4t-search mq4g-search">
                <span className="mq4t-sr">Пошук цілі</span>
                <Ico n="search" s={14} w={2} />
                <input
                  type="search"
                  placeholder="Назва цілі"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
                {q && (
                  <button
                    type="button"
                    className="mq4g-sclear"
                    aria-label="Очистити пошук"
                    onClick={() => setQ("")}
                  >
                    <Ico n="close" s={12} w={2.2} />
                  </button>
                )}
              </label>
              {tab === "active" && (
                <label className="mq4g-sel">
                  <span className="mq4t-sr">Сортувати</span>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortKey)}
                  >
                    {SORTS.map((o) => (
                      <option key={o.k} value={o.k}>
                        {o.l}
                      </option>
                    ))}
                  </select>
                  <Ico n="down" s={12} w={2.4} />
                </label>
              )}
            </span>
          )}
        </div>
        {empty ? (
          typeCards
        ) : noResults ? (
          noResults
        ) : (
          <div className="mq4g-grid">
            {shown.map(card)}
            {tab === "active" && (
              <button
                type="button"
                className="mq4g-new"
                onClick={() => openCreate()}
              >
                <span className="p">+</span>
                Нова ціль
                <span className="mq4g-mut">з нуля або з шаблону</span>
              </button>
            )}
            {tab === "done" && !shown.length && (
              <div className="mq4g-span">{emptyList}</div>
            )}
          </div>
        )}
      </section>
      {!empty && disciplineCard(disc)}
      <p className="mq4t-foot">{FOOT}</p>
      {dialogs}
    </div>
  );
}
