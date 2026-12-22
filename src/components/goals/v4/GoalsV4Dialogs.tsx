// Цілі v4 — вікна: деталі й план кроків, видалення, пауза, підсумок
// (макети GlDetails / GlDetailsSum / GlMobileDetails / GlDelete / GlPause / GlResultOk / GlResultFail).
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { cashOutBet } from "@/lib/cashout";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import type { Goal } from "@/hooks/useGoals";
import type { Bet } from "@/types/betting";
import {
  MIN_SAMPLE,
  TYPE_LABEL,
  cardVm,
  curOf,
  dayMonth,
  devWord,
  isDone,
  ladderVm,
  linkedOf,
  money,
  stakeOf,
  num,
  odds,
  pct,
  recWord,
  stepWord,
  winWord,
  type CardVm,
} from "./goalsModel";
import { Ico, LadderChart, TypeIco } from "./GoalsV4Parts";
import { Logo } from "@/components/journal/v4/JournalV4Parts";
import { useLogosFor } from "@/components/journal/v4/teamLogos";

const Check = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="m5 12.5 4.5 4.5L19 7.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const daysBetween = (a?: string, b?: string) => {
  const x = a ? Date.parse(a) : NaN,
    y = b ? Date.parse(b) : Date.now();
  return Number.isNaN(x) ? 0 : Math.max(1, Math.round((y - x) / 86_400_000));
};
const dayW = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? "день"
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? "дні"
      : "днів";

/* ═══════ Деталі цілі ═══════ */
export function GoalDetailsDialog({
  goal,
  bets,
  devs,
  phone,
  onClose,
  onAdd,
  onPause,
  onFinish,
  onRecords,
  onEdit,
}: {
  goal: Goal | null;
  bets: Bet[];
  devs: number;
  phone?: boolean;
  onClose: () => void;
  onAdd: (g: Goal) => void;
  onPause: (g: Goal) => void;
  onFinish: (g: Goal) => void;
  onRecords: () => void;
  onEdit: (g: Goal) => void;
}) {
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [goal?.id]);
  const c = useMemo(
    () => (goal ? cardVm(goal, bets, devs) : null),
    [goal, bets, devs],
  );
  const g = goal;
  return (
    <Dialog open={!!g} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet
        className="mq4p-dialog mq4t-dlg mq4g-dlg is-wide"
        onClose={onClose}
      >
        {g && c && (
          <>
            <div className="mq4t-dlg-body">
              <div className="mq4t-dlg-head">
                {!phone && (
                  <span className="mq4t-dlg-ico mq4g-dico">
                    <TypeIco t={g.type} s={20} />
                  </span>
                )}
                <span>
                  <span className="mq4t-lab is-xs">
                    {TYPE_LABEL[g.type]} ·{" "}
                    {g.isPrimary ? "основна ціль" : "деталі цілі"}
                    {g.paused ? " · на паузі" : ""}
                  </span>
                  <DialogTitle>{g.name}</DialogTitle>
                </span>
                <DialogClose className="mq4p-round" aria-label="Закрити">
                  <Ico n="close" />
                </DialogClose>
              </div>
              <DialogDescription className="mq4t-sr">
                Прогрес, правила й план цілі
              </DialogDescription>
              {c.ladder ? (
                <LadderDetails
                  c={c}
                  devs={devs}
                  more={more}
                  phone={phone}
                  onMore={() => setMore(true)}
                  onAdd={() => onAdd(g)}
                />
              ) : (
                <SimpleDetails c={c} bets={bets} devs={devs} />
              )}
            </div>
            <div className="mq4t-dlg-foot mq4g-dfoot">
              {!isDone(g) && (
                <button
                  type="button"
                  className="mq4g-link is-red"
                  onClick={() => onFinish(g)}
                >
                  Завершити ціль
                </button>
              )}
              {!isDone(g) && (
                <button
                  type="button"
                  className="mq4p-btn is-outline"
                  onClick={() => onEdit(g)}
                >
                  Редагувати правила
                </button>
              )}
              {!isDone(g) && !c.ladder && (
                <button
                  type="button"
                  className="mq4p-btn is-outline"
                  onClick={() => onPause(g)}
                >
                  {g.paused ? "Продовжити" : "Пауза"}
                </button>
              )}
              {c.ladder ? (
                !isDone(g) &&
                !g.paused && (
                  <button
                    type="button"
                    className="mq4p-btn is-green"
                    onClick={() => onAdd(g)}
                  >
                    Додати запис кроку{" "}
                    {Math.min(c.ladder.done + 1, c.ladder.total)}
                  </button>
                )
              ) : (
                <button
                  type="button"
                  className="mq4p-btn is-green"
                  onClick={onRecords}
                >
                  Записи цілі
                </button>
              )}
            </div>
          </>
        )}
      </SwipeSheet>
    </Dialog>
  );
}

export function Tile({ v, k, cls }: { v: ReactNode; k: string; cls?: string }) {
  return (
    <span className="mq4g-tile">
      <b className={cls}>{v}</b>
      <span>{k}</span>
    </span>
  );
}

export function LadderDetails({
  c,
  devs,
  more,
  phone,
  onMore,
  onAdd,
}: {
  c: CardVm;
  devs: number;
  more: boolean;
  phone?: boolean;
  onMore: () => void;
  onAdd: () => void;
}) {
  const l = c.ladder!;
  const M = (n: number) => money(n, l.cur);
  const plan = l.bars.filter((b) => b.state === "plan");
  const SHOW = 5;
  const planShown = more ? plan : plan.slice(0, SHOW);
  const est = odds(l.estOdds);
  const markOf = (n: number) => {
    const m = l.milestones.find((x) => x.step === n && !x.target);
    return m ? `${m.label} від старту` : "";
  };
  return (
    <>
      <span className="mq4g-dbig">
        <span>
          {num(l.bank)} <small>{l.cur}</small>
        </span>
        <span className="mq4g-cap">
          із {M(l.target)} · крок {Math.min(l.done + 1, l.total)} з {l.total}
        </span>
      </span>
      <LadderChart l={l} phone={phone} />
      <div className="mq4g-tiles">
        <Tile v={M(l.start)} k="Старт" />
        <Tile v={`${odds(l.min)}–${odds(l.max)}`} k="Коефіцієнти" />
        <Tile v="Завершиться" k="Після програшу" />
        <Tile
          v={devs}
          k={`${devWord(devs)[0].toUpperCase()}${devWord(devs).slice(1)}`}
          cls={devs ? "is-r" : "is-g"}
        />
      </div>
      <span className="mq4t-lab">План кроків</span>
      <ol className={`mq4g-plan${phone ? " is-phone" : ""}`}>
        {l.bars.map((b) => {
          if (b.state === "done")
            return (
              <li key={b.n} className="is-done">
                <i>
                  <Check />
                </i>
                <span>
                  <b>
                    Крок {b.n} · {M(b.from)} → {M(b.to)}
                  </b>
                  <span className="mq4g-cap">
                    {b.pick && (
                      <span className="mq4g-pick">
                        на <PickLogo name={b.pick} game={b.pickGame} />
                        {b.pick} ·{" "}
                      </span>
                    )}
                    {b.odds && (
                      <>
                        {b.cashout ? "кешаут · " : ""}
                        <span className="mq4g-nw">коеф. {odds(b.odds)}</span>
                        {b.over ? " · вище цілі" : ""}
                        {" · "}
                      </>
                    )}
                    виграш +{M(b.to - b.from)}
                    {b.at ? ` · ${dayMonth(b.at)}` : ""}
                  </span>
                </span>
                <em className={b.over ? "is-over" : ""}>
                  {b.over ? "! Виконано" : "Виконано"}
                </em>
              </li>
            );
          if (b.state === "cur")
            return (
              <li key={b.n} className="is-cur">
                <i>{b.n}</i>
                <span>
                  <b>
                    Крок {b.n} · ставка {M(b.from)}
                    {b.afterCashout ? " · після кешауту" : ""}
                  </b>
                  <span className="mq4g-cap">
                    коеф. {odds(l.min)} – {odds(l.max)} · після виграшу{" "}
                    {num(l.afterMin)} – {M(l.afterMax)}
                  </span>
                </span>
                {c.pending.length ? (
                  <PendingRecs c={c} />
                ) : (
                  <button
                    type="button"
                    className="mq4p-btn is-green"
                    onClick={onAdd}
                  >
                    + Додати запис
                  </button>
                )}
              </li>
            );
          if (!planShown.includes(b)) return null;
          return (
            <li key={b.n} className="is-plan">
              <i>{b.n}</i>
              <span>
                <b>
                  ≈ {M(b.from)} → ≈ {M(b.to)}
                </b>
                <span className="mq4g-cap">план · від коеф. {est}</span>
              </span>
              {markOf(b.n) && <em className="is-ms">{markOf(b.n)}</em>}
            </li>
          );
        })}
      </ol>
      {!more && plan.length > SHOW && (
        <button type="button" className="mq4g-more2" onClick={onMore}>
          Показати ще {plan.length - SHOW} {stepWord(plan.length - SHOW)} ↓
        </button>
      )}
      <div className={`mq4g-goalrow${phone ? " is-phone" : ""}`}>
        <i>★</i>
        <span>
          <b>Ціль · {M(l.target)}</b>
          <span className="mq4g-cap">
            крок {l.total} · ≈ ще {l.total - l.done} {winWord(l.total - l.done)}{" "}
            поспіль від коеф. {est}
          </span>
        </span>
      </div>
    </>
  );
}

/** Plan vs fact for amount / ROI / win rate (GlDetailsSum / GlMobileDetailsSum). */
export function SimpleDetails({
  c,
  bets,
  devs,
  phone,
  part = "all",
}: {
  c: CardVm;
  bets: Bet[];
  devs: number;
  phone?: boolean;
  part?: "all" | "chart" | "stats";
}) {
  const g = c.goal;
  const L = linkedOf(g, bets);
  const cur = curOf(g);
  const isAmt = g.type === "amount";
  const target =
    (isAmt
      ? g.targetAmount
      : g.type === "roi"
        ? g.targetROI
        : g.targetWinRate) || 0;
  // the goal's metric after each settled record
  const pts = useMemo(() => {
    const st = L.all
      .filter((b) => b.result === "Win" || b.result === "Loss")
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    let p = 0,
      s = 0,
      w = 0;
    return st.map((b, i) => {
      const amt = Number(b.amount) || 0;
      p +=
        b.result === "Win"
          ? Number(b.profit) || (Number(b.odds) - 1) * amt
          : -amt;
      s += amt;
      if (b.result === "Win") w++;
      return {
        t: Date.parse(b.date),
        v: isAmt
          ? p
          : g.type === "roi"
            ? s
              ? (p / s) * 100
              : 0
            : (w / (i + 1)) * 100,
      };
    });
  }, [L.all, isAmt, g.type]);
  const DAY = 86_400_000;
  const now = Date.now();
  const start = Date.parse(g.createdAt || "") || pts[0]?.t || now - DAY;
  const fact = pts.length ? pts[pts.length - 1].v : 0;
  const rest = Math.max(target - fact, 0);
  // forecast: the money goal at the current pace
  const perDay =
    isAmt && fact > 0 ? fact / Math.max(1, (now - start) / DAY) : 0;
  const eta = perDay > 0 && rest > 0 ? now + (rest / perDay) * DAY : null;
  const deadline = g.deadline ? Date.parse(g.deadline) : null;
  const end = Math.max(
    deadline ?? now + 30 * DAY,
    eta ? Math.min(eta, (deadline ?? now) + 60 * DAY) : 0,
    now + DAY,
  );
  const planNow =
    isAmt && deadline
      ? target * Math.min(1, (now - start) / Math.max(1, deadline - start))
      : null;
  const diff = planNow != null ? fact - planNow : null;
  const fmt = (n: number) => (isAmt ? money(n, cur) : pct(n));
  const short = (n: number) =>
    isAmt
      ? Math.abs(n) >= 1000
        ? `${Math.round(n / 1000)}к`
        : `${Math.round(n)}`
      : `${Math.round(n)}%`;
  // chart
  const W = 640,
    H = phone ? 200 : 230,
    padL = phone ? 6 : 40,
    padR = 8,
    padT = 26,
    padB = 8;
  const lo = Math.min(0, ...pts.map((x) => x.v));
  const hi = Math.max(target, ...pts.map((x) => x.v), 1) * 1.04;
  const X = (t: number) =>
    padL + ((t - start) / Math.max(1, end - start)) * (W - padL - padR);
  const Y = (v: number) =>
    H - padB - ((v - lo) / (hi - lo || 1)) * (H - padT - padB);
  const line = [
    { t: start, v: isAmt ? 0 : (pts[0]?.v ?? 0) },
    ...pts,
    ...(pts.length ? [{ t: now, v: fact }] : []),
  ];
  const path = line
    .map((p, i) => `${i ? "L" : "M"}${X(p.t).toFixed(1)} ${Y(p.v).toFixed(1)}`)
    .join(" ");
  const area = `${path} L${X(line[line.length - 1].t).toFixed(1)} ${Y(lo).toFixed(1)} L${X(start).toFixed(1)} ${Y(lo).toFixed(1)} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((k) => lo + (target - lo) * k);
  const left = deadline ? Math.max(0, Math.ceil((deadline - now) / DAY)) : 0;
  const pctX = (t: number) => `${((X(t) / W) * 100).toFixed(1)}%`;
  const pctY = (v: number) => `${((Y(v) / H) * 100).toFixed(1)}%`;

  const chart = (
    <div className="mq4g-pf">
      {!phone && <span className="mq4g-cap">План і факт</span>}
      <b className="mq4g-pf-t">
        {isAmt && deadline
          ? "Факт проти рівномірного плану"
          : "Як рухається показник"}
      </b>
      <div className={`mq4g-pf-n${phone ? " is-box" : ""}`}>
        <span>
          <span className="mq4g-cap">Факт</span>
          <b className={c.valRed ? "is-r" : ""}>{fmt(fact)}</b>
        </span>
        <span>
          <span className="mq4g-cap">
            {planNow != null
              ? phone
                ? "План сьогодні"
                : "План на сьогодні"
              : "Ціль"}
          </span>
          <b className="is-dim">{fmt(planNow ?? target)}</b>
        </span>
        <span>
          <span className="mq4g-cap">
            {diff != null ? "Різниця" : "Розраховано"}
          </span>
          {diff != null ? (
            <b className={diff >= 0 ? "is-g" : "is-r"}>
              {diff >= 0 ? "+" : "−"}
              {fmt(Math.abs(diff))}
              {!phone && ` · ${diff >= 0 ? "попереду" : "позаду"}`}
            </b>
          ) : (
            <b>
              {L.settled}
              {g.type !== "amount" ? ` з ${MIN_SAMPLE}` : ""}
            </b>
          )}
        </span>
      </div>
      <div className="mq4g-pf-box">
        <svg
          className="mq4g-pf-svg"
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Факт ${fmt(fact)}, ціль ${fmt(target)}`}
        >
          <defs>
            <linearGradient id="mq4g-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#3ddc84" stopOpacity=".35" />
              <stop offset="1" stopColor="#3ddc84" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((v, i) => (
            <line
              key={i}
              x1={padL}
              x2={W - padR}
              y1={Y(v)}
              y2={Y(v)}
              stroke={i === ticks.length - 1 ? "#ffffff40" : "#ffffff10"}
            />
          ))}
          {isAmt && deadline && (
            <line
              x1={X(start)}
              y1={Y(0)}
              x2={X(deadline)}
              y2={Y(target)}
              stroke="#ffffff59"
              strokeDasharray="6 6"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {pts.length > 0 && (
            <path d={area} fill="url(#mq4g-area)" className="mq4g-pf-area" />
          )}
          {pts.length > 0 && (
            <path
              className="mq4g-pf-line"
              d={path}
              fill="none"
              stroke="#3ddc84"
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {eta && (
            <line
              x1={X(now)}
              y1={Y(fact)}
              x2={X(Math.min(eta, end))}
              y2={Y(eta <= end ? target : fact + perDay * ((end - now) / DAY))}
              stroke="#3ddc84"
              strokeDasharray="2 5"
              strokeLinecap="round"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <line
            x1={X(now)}
            x2={X(now)}
            y1={padT - 10}
            y2={H - padB}
            stroke="#ffffff26"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {!phone &&
          ticks.map((v, i) => (
            <span key={i} className="mq4g-pf-y" style={{ top: pctY(v) }}>
              {short(v)}
            </span>
          ))}
        {pts.length > 0 && (
          <span
            className="mq4g-pf-dot"
            style={{ left: pctX(now), top: pctY(fact) }}
          />
        )}
        {diff != null && pts.length > 0 && (
          <span
            className={`mq4g-pf-pill${diff < 0 ? " is-r" : ""}`}
            style={{ left: pctX(now), top: pctY(fact) }}
          >
            {diff >= 0 ? "+" : "−"}
            {fmt(Math.abs(diff))}
          </span>
        )}
        {eta && eta <= end && (
          <span
            className="mq4g-pf-eta"
            style={{ left: pctX(eta), top: pctY(target) }}
          >
            прогноз ~{dayMonth(new Date(eta).toISOString())}
          </span>
        )}
      </div>
      <span className="mq4g-pf-ax">
        <span>{dayMonth(new Date(start).toISOString())} — старт</span>
        <span>сьогодні</span>
        <span>{deadline ? dayMonth(g.deadline) : "ціль"}</span>
      </span>
      <span className="mq4g-pf-leg">
        <span>
          <i className="is-f" />
          факт
        </span>
        {isAmt && deadline && (
          <span>
            <i className="is-p" />
            рівномірний план
          </span>
        )}
        {eta && (
          <span>
            <i className="is-e" />
            прогноз
          </span>
        )}
      </span>
      {!pts.length && (
        <span className="mq4g-cap">
          Поки немає розрахованих записів — графік з’явиться з першим.
        </span>
      )}
    </div>
  );
  const stats = (
    <div className={`mq4g-stats4${phone ? " is-box" : ""}`}>
      <span>
        <span className="mq4g-cap">Залишилось</span>
        <b>{isAmt ? money(rest, cur) : `+${Math.round(rest)} в.п.`}</b>
      </span>
      <span>
        <span className="mq4g-cap">Дедлайн</span>
        <b>
          {deadline
            ? `${dayMonth(g.deadline)} · ${left} ${dayW(left)}`
            : "без терміну"}
        </b>
      </span>
      <span>
        <span className="mq4g-cap">{isAmt ? "Потрібно на день" : "Темп"}</span>
        <b>
          {isAmt && deadline
            ? `≈${money(rest / Math.max(1, left), cur)}`
            : c.pace.text.split(" · ")[0]}
        </b>
      </span>
      <span>
        <span className="mq4g-cap">Записів</span>
        <b className={devs ? "is-r" : "is-g"}>
          {L.all.length} · {devs ? `${devs} ${devWord(devs)}` : "✓ правила"}
        </b>
      </span>
    </div>
  );
  if (part === "chart") return chart;
  if (part === "stats") return stats;
  return (
    <>
      {chart}
      {stats}
    </>
  );
}

/* ═══════ Видалення ═══════ */
export function GoalDeleteDialog({
  goal,
  bets,
  phone: ph,
  onClose,
  onDelete,
  onFinish,
}: {
  goal: Goal | null;
  bets: Bet[];
  phone?: boolean;
  onClose: () => void;
  onDelete: () => void;
  onFinish: (g: Goal) => void;
}) {
  const [sure, setSure] = useState(false);
  useEffect(() => setSure(false), [goal?.id]);
  const g = goal;
  const c = g ? cardVm(g, bets, 0) : null;
  const n = g ? linkedOf(g, bets).all.length : 0;
  return (
    <Dialog open={!!g} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg mq4g-dlg" onClose={onClose}>
        {g && c && (
          <>
            <div className="mq4t-dlg-body">
              <div className={`mq4t-dlg-head${ph ? "" : " is-del"}`}>
                {!ph && (
                  <span className="mq4t-dlg-ico is-red">
                    <Ico n="trash" s={20} />
                  </span>
                )}
                <span>
                  <span className={ph ? "mq4t-lab is-xs" : "mq4g-del-l"}>
                    Видалення
                  </span>
                  <DialogTitle>Видалити «{g.name}»?</DialogTitle>
                </span>
                <DialogClose className="mq4p-round" aria-label="Закрити">
                  <Ico n="close" />
                </DialogClose>
              </div>
              <DialogDescription className="mq4t-sr">
                Ціль і прогрес буде видалено, записи залишаться в журналі
              </DialogDescription>
              {ph ? (
                <div className="mq4g-delcard is-dark">
                  <b>{g.name}</b>
                  <span className="mq4g-cap">
                    {TYPE_LABEL[g.type]} · {c.sub.split(" · ")[0]} · {c.val}{" "}
                    {c.of}
                  </span>
                </div>
              ) : (
                <div className="mq4g-delcard">
                  <span className="mq4g-ti">
                    <TypeIco t={g.type} />
                  </span>
                  <span>
                    <b>{g.name}</b>
                    <span className="mq4g-mut">
                      {TYPE_LABEL[g.type]} · {c.sub.split(" · ")[0]} · {c.val}{" "}
                      {c.of}
                    </span>
                  </span>
                  <span className="mq4g-delbar">
                    <span style={{ width: `${Math.round(c.ring.p * 100)}%` }} />
                  </span>
                </div>
              )}
              <ul className={`mq4g-dellist${ph ? " is-phone" : ""}`}>
                <li>
                  <b className="is-x">✕</b>
                  <span>Ціль, кроки й прогрес буде видалено</span>
                </li>
                <li>
                  <b className="is-v">✓</b>
                  <span>
                    {n
                      ? `${n} ${recWord(n)} залишаться в журналі — просто без прив’язки до цілі`
                      : "У журналі немає записів цієї цілі — нічого не загубиться"}
                  </span>
                </li>
              </ul>
              {!isDone(g) &&
                (ph ? (
                  <div className="mq4g-delhint">
                    <span>
                      Не хочете продовжувати? Можна «Завершити» — ціль
                      збережеться в історії.
                    </span>
                    <button type="button" onClick={() => onFinish(g)}>
                      Завершити замість видалення →
                    </button>
                  </div>
                ) : (
                  <span className="mq4g-cap">
                    Не хочете продовжувати? Можна «Завершити» — ціль збережеться
                    в історії.
                  </span>
                ))}
              {ph && (
                <label className="mq4g-sure">
                  <input
                    type="checkbox"
                    checked={sure}
                    onChange={(e) => setSure(e.target.checked)}
                  />
                  <span className="mq4g-box2" aria-hidden="true">
                    {sure && <Check />}
                  </span>
                  Розумію, прогрес не відновити
                </label>
              )}
            </div>
            <div className="mq4t-dlg-foot mq4g-delfoot">
              {!isDone(g) && !ph && (
                <button
                  type="button"
                  className="mq4g-link"
                  onClick={() => onFinish(g)}
                >
                  Завершити замість видалення
                </button>
              )}
              <DialogClose className="mq4p-btn is-outline">
                Скасувати
              </DialogClose>
              <button
                type="button"
                className={`mq4p-btn ${ph ? "mq4g-delbtn" : "is-danger"}`}
                disabled={ph && !sure}
                onClick={onDelete}
              >
                Видалити
              </button>
            </div>
          </>
        )}
      </SwipeSheet>
    </Dialog>
  );
}

/* ═══════ Пауза ═══════ */
const PAUSES = [
  { k: "w1", l: "1 тиждень", d: 7 },
  { k: "w2", l: "2 тижні", d: 14 },
  { k: "date", l: "До дати", d: 0 },
  { k: "none", l: "Без терміну", d: 0 },
] as const;
const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
export function GoalPauseDialog({
  goal,
  streak,
  onClose,
  onPause,
}: {
  goal: Goal | null;
  /** Days in a row without deviations, up to today. */
  streak: number;
  onClose: () => void;
  onPause: (g: Goal, until?: string, reason?: string) => void;
}) {
  const [k, setK] = useState<(typeof PAUSES)[number]["k"]>("w2");
  const [date, setDate] = useState(inDays(21));
  const [why, setWhy] = useState("");
  useEffect(() => {
    setK("w2");
    setDate(inDays(21));
    setWhy("");
  }, [goal?.id]);
  const p = PAUSES.find((x) => x.k === k)!;
  const until = k === "none" ? "" : k === "date" ? date : inDays(p.d);
  const g = goal;
  return (
    <Dialog open={!!g} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg mq4g-dlg" onClose={onClose}>
        {g && (
          <>
            <div className="mq4t-dlg-body">
              <div className="mq4t-dlg-head">
                <span className="mq4t-dlg-ico mq4g-pico">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor" />
                  </svg>
                </span>
                <span>
                  <span className="mq4t-lab is-xs">
                    {g.name} · {TYPE_LABEL[g.type].toLowerCase()}
                  </span>
                  <DialogTitle>Поставити на паузу</DialogTitle>
                </span>
                <DialogClose className="mq4p-round" aria-label="Закрити">
                  <Ico n="close" />
                </DialogClose>
              </div>
              <DialogDescription className="mq4t-cap is-soft is-lh">
                Ціль залишиться з усім прогресом, але на час паузи темп, денні
                ліміти й підказки не рахуються, а записи не прив’язуватимуться
                до неї.
              </DialogDescription>
              <div className="mq4t-fl">
                <span className="mq4t-lab">На скільки</span>
                <div
                  className="mq4g-pchips"
                  role="group"
                  aria-label="На скільки"
                >
                  {PAUSES.map((x) => (
                    <button
                      key={x.k}
                      type="button"
                      aria-pressed={k === x.k}
                      onClick={() => setK(x.k)}
                    >
                      {x.l}
                    </button>
                  ))}
                </div>
                {k === "date" && (
                  <input
                    type="date"
                    className="mq4t-fin mq4g-date"
                    value={date}
                    min={inDays(1)}
                    aria-label="До якої дати"
                    onChange={(e) => setDate(e.target.value)}
                  />
                )}
                <span className="mq4t-hint">
                  {until
                    ? `До ${dayMonth(until)} — потім нагадаємо продовжити`
                    : "Продовжите самі, коли будете готові"}
                </span>
              </div>
              <label className="mq4t-fl">
                <span className="mq4t-lab">Причина · для себе</span>
                <input
                  className="mq4t-fin"
                  value={why}
                  maxLength={120}
                  placeholder="Наприклад: перерва на сесію"
                  onChange={(e) => setWhy(e.target.value)}
                />
              </label>
              {streak >= 2 && (
                <div className="mq4g-streak">
                  <span aria-hidden="true">🔥</span>
                  <span>
                    Серія «{streak} {dayW(streak)} без відхилень» на паузі не
                    переривається.
                  </span>
                </div>
              )}
              {phone() && (
                <span className="mq4g-cap is-c">
                  Продовжити можна будь-коли
                </span>
              )}
            </div>
            <div className="mq4t-dlg-foot">
              {!phone() && (
                <span className="mq4g-cap">Продовжити можна будь-коли</span>
              )}
              <DialogClose className="mq4p-btn is-outline">
                Скасувати
              </DialogClose>
              <button
                type="button"
                className="mq4p-btn is-green"
                onClick={() => onPause(g, until, why)}
              >
                Поставити на паузу
              </button>
            </div>
          </>
        )}
      </SwipeSheet>
    </Dialog>
  );
}
const phone = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(max-width: 640px)").matches;

/* ═══════ Підсумок ═══════ */
export function GoalResultDialog({
  goal,
  bets,
  devs,
  onClose,
  onNext,
}: {
  goal: Goal | null;
  bets: Bet[];
  devs: number;
  onClose: () => void;
  onNext: (g: Goal) => void;
}) {
  const g = goal;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [g?.id]);
  if (!g) return null;
  const ok = g.status === "completed";
  const L = linkedOf(g, bets);
  const cur = curOf(g);
  const days = daysBetween(g.createdAt, g.completedAt);
  const lad = g.type === "ladder" ? ladderVm(g, bets) : null;
  const c = cardVm(g, bets, devs);
  const failStep = lad ? Math.min(lad.done + 1, lad.total) : 0;
  const best = lad
    ? Math.max(
        lad.start,
        ...lad.bars.filter((b) => b.state === "done").map((b) => b.to),
      )
    : 0;
  const sumWins = L.wins;
  const avgStake = L.settled ? L.staked / L.settled : 0;
  const shownBar = lad ? lad.bars[(sel ?? failStep) - 1] : null;
  const finalTxt =
    g.type === "amount" ? money(L.profit || g.currentAmount || 0, cur) : c.val;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg mq4g-dlg" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <div className="mq4g-rhead">
            <span className={`mq4g-rico ${ok ? "is-ok" : "is-bad"}`}>
              {ok ? <Check /> : "!"}
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              <Ico n="close" />
            </DialogClose>
          </div>
          <span className="mq4t-lab is-xs">
            {TYPE_LABEL[g.type]} · {g.name}
          </span>
          <DialogTitle className="mq4g-rtitle">
            {ok
              ? "Ціль досягнута!"
              : lad
                ? `Лесенка зупинилась на кроці ${failStep}`
                : "Ціль не досягнута"}
          </DialogTitle>
          <DialogDescription className="mq4g-cap">
            За {days} {dayW(days)} — з {dayMonth(g.createdAt)} по{" "}
            {(dayMonth(g.completedAt) || "сьогодні").replace(/\.$/, "")}.
            {lad && !ok
              ? g.steps?.[lad.done]?.actualOdds
                ? " Програш закрив лесенку."
                : " Ціль завершено вручну."
              : ""}
          </DialogDescription>
          {lad && !ok ? (
            <div className="mq4g-rbars">
              <span className="mq4g-row">
                <span className="mq4g-cap">
                  Пройдено {lad.done} з {lad.total} {stepWord(lad.total)}
                </span>
                <span className="mq4g-cap">
                  найвищий банк <b>{money(best, cur)}</b> · ×
                  {(best / (lad.start || 1)).toFixed(1).replace(".", ",")}
                </span>
              </span>
              <div className="mq4g-rb2 is-played">
                {/* only the steps that were played: the last one, lost, in red */}
                {lad.bars
                  .slice(Math.max(0, failStep - 12), failStep)
                  .map((b, i, a) => (
                    <button
                      key={b.n}
                      type="button"
                      className={`is-${b.n === failStep ? "fail" : b.state}${sel === b.n ? " is-sel" : ""}`}
                      style={{
                        height: `${30 + (70 * (i + 1)) / a.length}%`,
                      }}
                      aria-label={`Крок ${b.n}`}
                      onClick={() => setSel(b.n)}
                    >
                      <span>{b.n}</span>
                    </button>
                  ))}
              </div>
              <span className="mq4g-cap is-c">
                Натисніть на крок, щоб побачити ставку
              </span>
              {shownBar && (
                <div
                  className={`mq4g-rstep${shownBar.n === failStep ? " is-fail" : ""}`}
                >
                  <span className="mq4g-row">
                    <b>Крок {shownBar.n}</b>
                    <em>
                      {shownBar.n === failStep
                        ? "Програш"
                        : shownBar.state === "done"
                          ? "Виграш"
                          : "План"}
                    </em>
                  </span>
                  <span className="mq4g-stats3">
                    <span>
                      <span className="mq4g-cap">Ставка</span>
                      <b>{money(shownBar.from, cur)}</b>
                    </span>
                    <span>
                      <span className="mq4g-cap">Коеф.</span>
                      <b>{shownBar.odds ? odds(shownBar.odds) : "—"}</b>
                    </span>
                    <span>
                      <span className="mq4g-cap">Результат</span>
                      <b className={shownBar.n === failStep ? "is-r" : "is-g"}>
                        {shownBar.n === failStep
                          ? `−${money(shownBar.from, cur)}`
                          : shownBar.state === "done"
                            ? `+${money(shownBar.to - shownBar.from, cur)}`
                            : "—"}
                      </b>
                    </span>
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="mq4g-rbig">
              <b className={ok ? "is-g" : "is-r"}>{finalTxt}</b>
              <span className="mq4g-cap">{c.of}</span>
            </div>
          )}
          <div className="mq4g-tiles">
            <Tile
              v={L.all.length}
              k={`${recWord(L.all.length)[0].toUpperCase()}${recWord(L.all.length).slice(1)}`}
            />
            <Tile
              v={`${sumWins}${L.settled ? ` · ${Math.round((sumWins / L.settled) * 100)}%` : ""}`}
              k="Виграшів"
            />
            <Tile v={L.avgOdds ? odds(L.avgOdds) : "—"} k="Сер. коеф." />
            <Tile v={avgStake ? money(avgStake, cur) : "—"} k="Сер. ставка" />
          </div>
          <div className={`mq4g-rdisc${devs ? " is-bad" : ""}`}>
            {devs ? "!" : <Check />}
            <span>
              Дисципліна:{" "}
              {devs
                ? `${devs} ${devWord(devs)} за останні 14 днів`
                : `${L.all.length} з ${L.all.length} записів за правилами`}
            </span>
          </div>
        </div>
        <div className="mq4t-dlg-foot">
          {!phone() && (
            <span className="mq4g-cap">
              Записи залишаються в журналі й Аналітиці
            </span>
          )}
          <DialogClose className="mq4p-btn is-outline">Закрити</DialogClose>
          <button
            type="button"
            className="mq4p-btn is-green"
            onClick={() => onNext(g)}
          >
            {ok ? "Наступна ціль →" : lad ? "Нова лесенка" : "Нова ціль"}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

/* ═══════ Деталі на телефоні — окрема сторінка (GlMobileDetails) ═══════ */
export function GoalDetailsPage({
  goal,
  bets,
  devs,
  onBack,
  onAdd,
  onFinish,
  onEdit,
  onRecords,
  onPause,
  onDelete,
  foot,
}: {
  goal: Goal;
  bets: Bet[];
  devs: number;
  onBack: () => void;
  onAdd: (g: Goal) => void;
  onFinish: (g: Goal) => void;
  onEdit: (g: Goal) => void;
  onRecords: () => void;
  onPause: (g: Goal) => void;
  onDelete: (g: Goal) => void;
  foot: string;
}) {
  const [more, setMore] = useState(false);
  const c = cardVm(goal, bets, devs);
  const l = c.ladder;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [goal.id]);
  return (
    <div className="mq4p mq4m mq4t mq4g mq4g-page">
      <div className="mq4g-page-h">
        <button
          type="button"
          className="mq4g-back"
          aria-label="Назад до цілей"
          onClick={onBack}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="m15 18-6-6 6-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <span className="mq4g-page-t">
          <span className="mq4g-cap">
            {TYPE_LABEL[goal.type]} ·{" "}
            {goal.isPrimary ? "основна ціль" : "деталі цілі"}
            {goal.paused ? " · на паузі" : ""}
          </span>
          <h1>{goal.name}</h1>
        </span>
      </div>
      {l ? (
        <>
          <section className="mq4t-card mq4g-pcard">
            <span className="mq4g-pbig">
              <span className="mq4g-num">
                {num(l.bank)} <i>{l.cur}</i>
              </span>
              <span className="mq4g-cap">
                із {money(l.target, l.cur)} · крок{" "}
                {Math.min(l.done + 1, l.total)} з {l.total}
              </span>
            </span>
            <LadderChart l={l} phone />
            <div className="mq4g-tiles is-phone">
              <Tile v={money(l.start, l.cur)} k="Старт" />
              <Tile v={`${odds(l.min)}–${odds(l.max)}`} k="Коефіцієнти" />
              <Tile v="Завершиться" k="Після програшу" />
              <Tile
                v={devs}
                k={`${devWord(devs)[0].toUpperCase()}${devWord(devs).slice(1)}`}
                cls={devs ? "is-r" : "is-g"}
              />
            </div>
          </section>
          <section className="mq4t-card mq4g-pcard is-plan">
            <PlanList
              c={c}
              more={more}
              onMore={() => setMore((x) => !x)}
              onAdd={() => onAdd(goal)}
            />
          </section>
        </>
      ) : (
        <>
          <section className="mq4t-card mq4g-pcard is-pf">
            <SimpleDetails c={c} bets={bets} devs={devs} phone part="chart" />
          </section>
          <section className="mq4t-card mq4g-pcard is-pf">
            <SimpleDetails c={c} bets={bets} devs={devs} phone part="stats" />
          </section>
        </>
      )}
      {!isDone(goal) && !l && (
        <>
          <button
            type="button"
            className="mq4p-btn is-green mq4g-pfull"
            onClick={onRecords}
          >
            Записи цілі
          </button>
          <div className="mq4g-pbtns is-3">
            <button
              type="button"
              className="mq4g-obtn"
              onClick={() => onEdit(goal)}
            >
              Редагувати
            </button>
            <button
              type="button"
              className="mq4g-obtn"
              onClick={() => onPause(goal)}
            >
              {goal.paused ? "Продовжити" : "❚❚ Пауза"}
            </button>
            <button
              type="button"
              className="mq4g-obtn is-red"
              onClick={() => onDelete(goal)}
            >
              Видалити
            </button>
          </div>
        </>
      )}
      {!isDone(goal) && l && (
        <div className="mq4g-pbtns">
          <button
            type="button"
            className="mq4g-obtn"
            onClick={() => onEdit(goal)}
          >
            Редагувати правила
          </button>
          <button
            type="button"
            className="mq4g-obtn is-red"
            onClick={() => onFinish(goal)}
          >
            Завершити ціль
          </button>
        </div>
      )}
      {!isDone(goal) && l && !goal.paused && (
        <button
          type="button"
          className="mq4p-btn is-green mq4g-pfull"
          onClick={() => onAdd(goal)}
        >
          Додати запис кроку {Math.min(l.done + 1, l.total)}
        </button>
      )}
      <p className="mq4t-foot">{foot}</p>
    </div>
  );
}

/** The current step already has a record: show it (waiting for a result) instead of «+ Додати запис». */
/** The picked team's logo before «на …» in a step; none for an express. */
function PickLogo({ name, game }: { name: string; game?: string }) {
  const ex = /^Експрес/.test(name);
  useLogosFor(ex ? [] : [{ name, game }]);
  if (ex) return null;
  return (
    <span className="mq4g-plogo">
      <Logo name={name} game={game} />
    </span>
  );
}

export function PendingRecs({
  c,
  cashout = true,
}: {
  c: CardVm;
  /** the goal card's own block shows the record only; cash-out lives in the step plan */
  cashout?: boolean;
}) {
  const cur = c.ladder?.cur ?? "₴";
  const { user } = useAuth();
  // cash-out: the record was closed early at the bookmaker for a smaller sum
  const [coId, setCoId] = useState<string | null>(null);
  const [coVal, setCoVal] = useState("");
  const [coBusy, setCoBusy] = useState(false);
  const saveCashout = async (b: Bet) => {
    const v = Number(coVal.replace(",", ".").replace(/\s/g, ""));
    if (!Number.isFinite(v) || v < 0) {
      toast.error("Вкажіть суму, яку повернув букмекер");
      return;
    }
    setCoBusy(true);
    try {
      await cashOutBet(user?.username || "", b, v);
      toast.success("Кешаут записано", {
        description: c.ladder
          ? "Лесенку перераховано від суми, що повернулась."
          : undefined,
      });
      setCoId(null);
      setCoVal("");
    } catch {
      toast.error("Не вдалося зберегти кешаут");
    } finally {
      setCoBusy(false);
    }
  };
  return (
    <div className="mq4g-pend">
      {c.pending.slice(0, 3).map((b, i) => {
        const ex = /експрес/i.test(String(b.betType || b.match || ""));
        // in the goal's currency: a $ record shows its own dollars, not hryvnias
        const stake = stakeOf(b, cur === "$" ? "USD" : "UAH");
        const k = Number(b.odds) || 0;
        const l = c.ladder;
        // the ladder counts a step only inside its odds range
        const out = !!l && k > 1 && k < l.min - 1e-9;
        const over = !!l && k > l.max + 1e-9;
        return (
          <div key={String(b.id ?? i)} className="mq4g-pend-w">
            <Link
              to={`/app/my-bets?tab=records&goalId=${encodeURIComponent(String(c.goal.id))}`}
              className="mq4g-pend-r"
            >
              <span>
                <b>{ex ? "Експрес" : b.match || "Запис"}</b>
                <span className="mq4g-cap">
                  {stake ? `${money(stake, cur)} · ` : ""}
                  {k > 1 ? `коеф. ${odds(k)}` : ""}
                  {stake && k > 1
                    ? ` · якщо зайде +${money(stake * (k - 1), cur)}`
                    : ""}
                </span>
              </span>
              {out ? (
                <em className="is-out">Поза кроком</em>
              ) : over ? (
                <em className="is-over">! Очікує</em>
              ) : (
                <em>Очікує</em>
              )}
            </Link>
            {coId === String(b.id) ? (
              <form
                className="mq4g-co"
                onSubmit={(e) => {
                  e.preventDefault();
                  void saveCashout(b);
                }}
              >
                <label>
                  <span>
                    Скільки повернув букмекер,{" "}
                    {b.currency === "USD" ? "$" : "₴"}
                  </span>
                  <input
                    inputMode="decimal"
                    autoFocus
                    value={coVal}
                    placeholder={
                      stake ? String(Math.round(stake * 100) / 100) : "0"
                    }
                    onChange={(e) => setCoVal(e.target.value)}
                  />
                </label>
                <button
                  type="submit"
                  className="mq4p-btn is-green"
                  disabled={coBusy}
                >
                  Зберегти
                </button>
                <button
                  type="button"
                  className="mq4p-btn is-outline"
                  onClick={() => setCoId(null)}
                >
                  Скасувати
                </button>
              </form>
            ) : !cashout ? null : (
              <button
                type="button"
                className="mq4g-co-b"
                onClick={() => {
                  setCoId(String(b.id));
                  setCoVal("");
                }}
              >
                Кешаут
              </button>
            )}
          </div>
        );
      })}
      <span className="mq4g-cap">
        {(() => {
          const l = c.ladder;
          const ks = c.pending.map((b) => Number(b.odds) || 0);
          if (l && ks.some((k) => k > 1 && k < l.min - 1e-9))
            return `Коефіцієнт нижчий за ціль (від ${odds(l.min)}): такий запис не стане кроком лесенки`;
          if (l && ks.some((k) => k > l.max + 1e-9))
            return `Коефіцієнт вищий за ціль (до ${odds(l.max)}): крок зарахується після виграшу, але буде позначений «!»`;
          return cashout
            ? "Крок зарахується, коли позначите результат у Журналі. Закрили раніше в букмекера — натисніть «Кешаут»: лесенка перерахується від суми, що повернулась"
            : "Крок зарахується, коли позначите результат у Журналі";
        })()}
      </span>
    </div>
  );
}

/** «План кроків» on its own (the phone page). */
function PlanList({
  c,
  more,
  onMore,
  onAdd,
}: {
  c: CardVm;
  more: boolean;
  onMore: () => void;
  onAdd: () => void;
}) {
  const l = c.ladder!;
  const M = (n: number) => money(n, l.cur);
  const plan = l.bars.filter((b) => b.state === "plan");
  const SHOW = 5;
  const est = odds(l.estOdds);
  const markOf = (n: number) =>
    l.milestones.find((x) => x.step === n && !x.target)?.label || "";
  return (
    <>
      <span className="mq4t-lab">План кроків</span>
      <ol className="mq4g-plan is-phone">
        {l.bars.map((b) => {
          if (b.state === "done")
            return (
              <li key={b.n} className="is-done">
                <i>
                  <Check />
                </i>
                <span>
                  <b>
                    Крок {b.n} · {M(b.from)} → {M(b.to)}
                  </b>
                  <span className="mq4g-cap">
                    {b.pick && (
                      <span className="mq4g-pick">
                        на <PickLogo name={b.pick} game={b.pickGame} />
                        {b.pick} ·{" "}
                      </span>
                    )}
                    {b.odds && (
                      <>
                        {b.cashout ? "кешаут · " : ""}
                        <span className="mq4g-nw">коеф. {odds(b.odds)}</span>
                        {b.over ? " · вище цілі" : ""}
                        {" · "}
                      </>
                    )}
                    виграш +{M(b.to - b.from)}
                    {b.at ? ` · ${dayMonth(b.at)}` : ""}
                  </span>
                </span>
                <em className={b.over ? "is-over" : ""}>
                  {b.over ? "! Виконано" : "Виконано"}
                </em>
              </li>
            );
          if (b.state === "cur")
            return (
              <li key={b.n} className="is-cur">
                <span className="mq4g-cur-h">
                  <i>{b.n}</i>
                  <span>
                    <b>
                      Крок {b.n} · ставка {M(b.from)}
                      {b.afterCashout ? " · після кешауту" : ""}
                    </b>
                    <span className="mq4g-cap">
                      коеф. {odds(l.min)} – {odds(l.max)} · після виграшу{" "}
                      {num(l.afterMin)} – {M(l.afterMax)}
                    </span>
                  </span>
                </span>
                {c.pending.length ? (
                  <PendingRecs c={c} />
                ) : (
                  !c.goal.paused && (
                    <button
                      type="button"
                      className="mq4p-btn is-green"
                      onClick={onAdd}
                    >
                      + Додати запис
                    </button>
                  )
                )}
              </li>
            );
          const idx = plan.indexOf(b);
          if (!more && idx >= SHOW) return null;
          return (
            <li key={b.n} className="is-plan">
              <i>{b.n}</i>
              <span>
                <b>
                  ≈ {M(b.from)} → ≈ {M(b.to)}
                </b>
                <span className="mq4g-cap">план · від коеф. {est}</span>
              </span>
              {markOf(b.n) && <em className="is-ms">{markOf(b.n)}</em>}
            </li>
          );
        })}
      </ol>
      {plan.length > SHOW && (
        <button type="button" className="mq4g-more2" onClick={onMore}>
          {more
            ? "Сховати ↑"
            : `Показати ще ${plan.length - SHOW} ${stepWord(plan.length - SHOW)} ↓`}
        </button>
      )}
      <div className="mq4g-goalrow is-phone">
        <i>★</i>
        <span>
          <b>Ціль · {M(l.target)}</b>
          <span className="mq4g-cap">
            крок {l.total} · банк ≈{M(l.target)} · ще {l.total - l.done}{" "}
            {winWord(l.total - l.done)} поспіль від коеф. {est}
          </span>
        </span>
      </div>
    </>
  );
}

/* ═══════ Редагувати правила ═══════ */
const toN = (s: string) => Number(s.replace(/\s/g, "").replace(",", ".")) || 0;
export function GoalRulesDialog({
  goal,
  onClose,
  onSave,
}: {
  goal: Goal | null;
  onClose: () => void;
  onSave: (g: Goal, patch: Partial<Goal>) => void;
}) {
  const g = goal;
  const [name, setName] = useState("");
  const [perDay, setPerDay] = useState(0);
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [deadline, setDeadline] = useState("");
  useEffect(() => {
    if (!g) return;
    setName(g.name);
    setPerDay(g.betsPerDay || 0);
    setMin(g.minOdds ? odds(g.minOdds) : "");
    setMax(g.maxOdds ? odds(g.maxOdds) : "");
    setDeadline(g.deadline ? g.deadline.slice(0, 10) : "");
  }, [g]);
  const ladder = g?.type === "ladder";
  const lo = toN(min),
    hi = toN(max);
  const badOdds =
    !ladder &&
    ((min && !(lo > 1)) || (max && !(hi > 1)) || (lo && hi && hi < lo));
  const bad = !name.trim() || !!badOdds;
  return (
    <Dialog open={!!g} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg mq4g-dlg" onClose={onClose}>
        {g && (
          <>
            <div className="mq4t-dlg-body">
              <div className="mq4t-dlg-head">
                <span>
                  <span className="mq4t-lab is-xs">
                    {TYPE_LABEL[g.type]} · {g.name}
                  </span>
                  <DialogTitle>Редагувати правила</DialogTitle>
                </span>
                <DialogClose className="mq4p-round" aria-label="Закрити">
                  <Ico n="close" />
                </DialogClose>
              </div>
              <DialogDescription className="mq4t-cap is-soft">
                Прогрес і записи збережуться. Нові правила діятимуть з цього
                дня.
              </DialogDescription>
              <label className="mq4t-fl">
                <span className="mq4t-lab">
                  Назва цілі <b>*</b>
                </span>
                <input
                  className={`mq4t-fin${!name.trim() ? " is-err" : ""}`}
                  value={name}
                  maxLength={80}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <div className="mq4g-box">
                <div className="mq4g-grid2">
                  <div className="mq4t-fl">
                    <span className="mq4t-lab">Ставок на день, до</span>
                    <span className="mq4g-step">
                      <button
                        type="button"
                        className="mq4g-rb"
                        aria-label="Менше"
                        onClick={() => setPerDay((x) => Math.max(0, x - 1))}
                      >
                        −
                      </button>
                      <span className="mq4g-step-v" aria-live="polite">
                        {perDay || "∞"}
                      </span>
                      <button
                        type="button"
                        className="mq4g-rb"
                        aria-label="Більше"
                        onClick={() => setPerDay((x) => Math.min(50, x + 1))}
                      >
                        +
                      </button>
                    </span>
                  </div>
                  {!ladder && (
                    <div className="mq4t-fl">
                      <span className="mq4t-lab">Коефіцієнти</span>
                      <span className="mq4g-odds">
                        <input
                          className={`mq4t-fin${badOdds ? " is-err" : ""}`}
                          inputMode="decimal"
                          placeholder="1,30"
                          aria-label="Мінімальний коефіцієнт"
                          value={min}
                          onChange={(e) => setMin(e.target.value)}
                        />
                        <span className="mq4g-cap">–</span>
                        <input
                          className={`mq4t-fin${badOdds ? " is-err" : ""}`}
                          inputMode="decimal"
                          placeholder="2,00"
                          aria-label="Максимальний коефіцієнт"
                          value={max}
                          onChange={(e) => setMax(e.target.value)}
                        />
                      </span>
                    </div>
                  )}
                </div>
                {ladder && (
                  <span className="mq4g-cap is-lh">
                    Коефіцієнти й кроки лесенки задаються при створенні — щоб
                    змінити їх, створіть нову лесенку.
                  </span>
                )}
              </div>
              {!ladder && (
                <label className="mq4t-fl">
                  <span className="mq4t-lab">Дедлайн</span>
                  <input
                    type="date"
                    className="mq4t-fin mq4g-date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                  <span className="mq4t-hint">Порожньо — без дедлайну</span>
                </label>
              )}
            </div>
            <div className="mq4t-dlg-foot">
              <DialogClose className="mq4p-btn is-outline">
                Скасувати
              </DialogClose>
              <button
                type="button"
                className="mq4p-btn is-green"
                disabled={bad}
                onClick={() =>
                  onSave(g, {
                    name: name.trim(),
                    betsPerDay: perDay,
                    ...(ladder
                      ? {}
                      : {
                          minOdds: lo > 1 ? lo : undefined,
                          maxOdds: hi > 1 ? hi : undefined,
                          deadline: deadline || undefined,
                        }),
                  })
                }
              >
                Зберегти
              </button>
            </div>
          </>
        )}
      </SwipeSheet>
    </Dialog>
  );
}
