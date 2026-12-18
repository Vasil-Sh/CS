// «Періоди» — AnPeriods / AnMobilePeriods / AnPeriodPick / AnMobilePeriodPick.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import type { Bet } from "@/types/betting";
import { money } from "@/components/journal/v4/journalV4Model";
import {
  DAY,
  GAME_LABEL,
  changes,
  cumulative,
  niceTicks,
  daysIn,
  dmy,
  gameOf,
  monthName,
  pct,
  quickPairs,
  rangeShort,
  rangeText,
  recW,
  spct,
  totals,
  within,
  type Cur,
  type Range,
} from "./analyticsV4Model";

const o2 = (n: number | null) =>
  n == null ? "—" : n.toFixed(2).replace(".", ",");
const daysW = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? "день"
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? "дні"
      : "днів";

/* ── Вибір періодів ── */
const toInput = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const fromInput = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return y ? new Date(y, m - 1, d).getTime() : NaN;
};

export function PeriodPickDialog({
  open,
  pair,
  single,
  phone,
  onClose,
  onApply,
}: {
  open: boolean;
  pair: [Range, Range];
  /** One range only («Свій період» у фільтрі). */
  single?: boolean;
  phone?: boolean;
  onClose: () => void;
  onApply: (p: [Range, Range]) => void;
}) {
  const [v, setV] = useState<string[]>([]);
  useEffect(() => {
    if (open)
      setV([
        toInput(pair[0].from),
        toInput(pair[0].to - DAY),
        toInput(pair[1].from),
        toInput(pair[1].to - DAY),
      ]);
  }, [open, pair]);
  const quick = quickPairs(Date.now(), !!phone);
  const ranges: Range[] = [0, 1].map((i) => ({
    from: fromInput(v[i * 2] || ""),
    to: fromInput(v[i * 2 + 1] || "") + DAY,
  }));
  const err = ranges.map((r) =>
    !Number.isFinite(r.from) || !Number.isFinite(r.to)
      ? "Вкажіть обидві дати"
      : r.to <= r.from
        ? "Кінець не може бути раніше початку"
        : daysIn(r) > 366
          ? "До 366 днів у періоді"
          : "",
  );
  const used = single ? [0] : [0, 1];
  const bad = used.some((i) => err[i]);
  const qSel = quick.find(
    (q) =>
      q.p[0].from === ranges[0].from &&
      q.p[0].to === ranges[0].to &&
      q.p[1].from === ranges[1].from &&
      q.p[1].to === ranges[1].to,
  )?.key;
  const set = (i: number, s: string) =>
    setV((p) => p.map((x, j) => (j === i ? s : x)));
  const field = (i: number, label: string) => {
    const e = err[Math.floor(i / 2)] && i % 2 === 1;
    return (
      <label className="mq4a-pp-f">
        <span>{label}</span>
        <input
          type="date"
          value={v[i] || ""}
          aria-invalid={!!e}
          onChange={(ev) => set(i, ev.target.value)}
        />
      </label>
    );
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet
        className={`mq4p-dialog mq4t-dlg mq4a-dlg mq4a-pp${phone ? " is-phone" : ""}`}
        onClose={onClose}
      >
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head">
            {!phone && <span className="mq4t-dlg-ico" aria-hidden="true" />}
            <span>
              <span className="mq4t-lab is-xs">
                Аналітика · {single ? "період" : "періоди"}
              </span>
              <DialogTitle>
                {single ? "Свій період" : "Змінити періоди"}
              </DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              ✕
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-sr">
            Оберіть дати початку й кінця
          </DialogDescription>
          {!single && (
            <>
              <span className="mq4a-lab">Швидкий вибір</span>
              <div className={`mq4a-pp-q${phone ? " is-list" : ""}`}>
                {quick.map((q) => (
                  <button
                    key={q.key}
                    type="button"
                    aria-pressed={qSel === q.key}
                    onClick={() =>
                      setV([
                        toInput(q.p[0].from),
                        toInput(q.p[0].to - DAY),
                        toInput(q.p[1].from),
                        toInput(q.p[1].to - DAY),
                      ])
                    }
                  >
                    <b>{q.label}</b>
                    {phone && (
                      <span>
                        {daysIn(q.p[0])} і {daysIn(q.p[1])} днів
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </>
          )}
          {used.map((i) => (
            <fieldset key={i} className="mq4a-pp-box">
              <legend>
                <i className={i ? "is-dash" : ""} aria-hidden="true" />
                {single ? "Період" : `Період ${i + 1}`}
              </legend>
              <span className="mq4a-pp-two">
                {field(i * 2, "Початок")}
                {field(i * 2 + 1, "Кінець")}
              </span>
              {err[i] && (
                <span className="mq4a-pp-err" role="alert">
                  {err[i]}
                </span>
              )}
            </fieldset>
          ))}
          {phone && !single && !bad && (
            <span className="mq4a-pp-chip">
              {daysIn(ranges[0])} і {daysIn(ranges[1])} днів
            </span>
          )}
          <span className="mq4a-mut mq4a-pp-note">
            До 366 днів у {single ? "періоді" : "кожному періоді"}, початкова й
            кінцева дати включені.
            {!single &&
              " Запис, що потрапляє в обидва періоди, рахується в кожному."}
          </span>
        </div>
        <div className="mq4t-dlg-foot">
          {!phone && (
            <span className="mq4a-mut">
              {used.map((i) => (err[i] ? "—" : daysIn(ranges[i]))).join(" і ")}{" "}
              днів
            </span>
          )}
          <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          <button
            type="button"
            className="mq4p-btn is-green"
            disabled={bad}
            onClick={() => onApply([ranges[0], single ? ranges[0] : ranges[1]])}
          >
            Застосувати
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

/* ── Графік: накопичений результат ── */
/** " is-g" for a gain, " is-r" for a loss, "" for zero */
const sgn = (v: number) => (v > 0.5 ? " is-g" : v < -0.5 ? " is-r" : "");

function CumChart({
  a,
  b,
  daysA,
  names,
  cur,
  phone,
}: {
  daysA: number;
  a: number[];
  b: number[];
  names: [string, string];
  cur: Cur;
  phone?: boolean;
}) {
  const n = Math.max(daysA, b.length, 2);
  const vals = [...a, ...b, 0];
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  const pad = Math.max((hi - lo) * 0.1, 1);
  lo -= pad;
  hi += pad;
  const W = 1000;
  const H = 220;
  const x = (i: number) => (i / (n - 1)) * W;
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const pts = (l: number[]) =>
    l.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const ticks = niceTicks(lo, hi, 4);
  const la = a[a.length - 1] ?? 0;
  const lb = b[a.length - 1] ?? b[b.length - 1] ?? 0;
  const days = [1, 5, 10, 15, 20, 25, 30].filter((d) => d <= n);
  return (
    <div className="mq4a-cum">
      <div className="mq4a-cum-plot">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {ticks.map((v) => (
            <line
              key={v}
              x1="0"
              x2={W}
              y1={y(v)}
              y2={y(v)}
              stroke={Math.abs(v) < 0.5 ? "#b9bec8" : "#dfe3e9"}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {/* axes: left and bottom */}
          <line
            x1="0"
            x2="0"
            y1="0"
            y2={H}
            stroke="#b9bec8"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1="0"
            x2={W}
            y1={H}
            y2={H}
            stroke="#b9bec8"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points={pts(b)}
            fill="none"
            stroke="#9aa0ad"
            strokeWidth="2"
            strokeDasharray="6 6"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points={pts(a)}
            fill="none"
            stroke="#171a21"
            strokeWidth="2.6"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {ticks.map((v) => (
          <span
            key={v}
            className="mq4a-axl is-y"
            style={{ top: `${(y(v) / H) * 100}%` }}
          >
            {v > 0 ? "+" : ""}
            {new Intl.NumberFormat("uk-UA").format(Math.abs(v) < 0.5 ? 0 : v)}
          </span>
        ))}
        {a.length > 0 && (
          <>
            <span
              className="mq4a-cum-dot is-a"
              style={{
                left: `${(x(a.length - 1) / W) * 100}%`,
                top: `${(y(la) / H) * 100}%`,
              }}
            />
            <span
              className="mq4a-cum-dot is-b"
              style={{
                left: `${(x(a.length - 1) / W) * 100}%`,
                top: `${(y(lb) / H) * 100}%`,
              }}
            />
            {!phone && (
              <span
                className="mq4a-cum-d"
                style={{
                  left: `${(x(a.length - 1) / W) * 100}%`,
                  top: `${(y((la + lb) / 2) / H) * 100}%`,
                }}
              >
                {money(la - lb, cur, true)}
              </span>
            )}
          </>
        )}
      </div>
      <span className="mq4a-cum-x" aria-hidden="true">
        <span>день</span>
        {days.map((d) => (
          <span key={d} style={{ left: `${((d - 1) / (n - 1)) * 100}%` }}>
            {d}
          </span>
        ))}
      </span>
      <span className="mq4a-cum-end">
        <span>
          <b className={sgn(la).trim()}>{money(la, cur, true)}</b> {names[0]}
        </span>
        <span className="mq4a-mut">
          <b>{money(lb, cur, true)}</b> {names[1]}
        </span>
      </span>
    </div>
  );
}

function Delta({
  v,
  unit,
  flat,
}: {
  v: number | null;
  unit: string;
  flat?: boolean;
}) {
  if (v == null || !Number.isFinite(v)) return null;
  const r = Math.round(v * 10) / 10;
  if (flat || r === 0)
    return (
      <span className="mq4a-dl is-n">
        {r > 0 ? "+" : ""}
        {r}
        {unit}
      </span>
    );
  return (
    <span className={`mq4a-dl ${r > 0 ? "is-g" : "is-r"}`}>
      {r > 0 ? "▲ +" : "▼ −"}
      {String(Math.abs(r)).replace(".", ",")}
      {unit}
    </span>
  );
}

export function PeriodsTab({
  pool,
  pair,
  cur,
  phone,
  onPick,
  onSwap,
}: {
  pool: Bet[];
  pair: [Range, Range];
  cur: Cur;
  phone?: boolean;
  onPick: () => void;
  onSwap: () => void;
}) {
  const [A, B] = pair;
  const la = useMemo(() => within(pool, A), [pool, A]);
  const lb = useMemo(() => within(pool, B), [pool, B]);
  const ta = totals(la);
  const tb = totals(lb);
  const sa = rangeShort(A, 0);
  const sb = rangeShort(B, 1);
  const na = monthName(A) || "період 1";
  const nb = monthName(B) || "період 2";
  const ca = cumulative(la, A);
  const cb = cumulative(lb, B);
  const ch = changes(
    la,
    lb,
    [na, nb === "період 2" ? "попередньому періоді" : nb],
    cur,
    money,
  );
  const tiles: [
    string,
    string,
    string,
    number | null,
    string,
    number,
    number,
  ][] = [
    [
      "Чистий результат",
      ta.n ? money(ta.profit, cur, true) : "—",
      tb.n ? money(tb.profit, cur, true) : "—",
      ta.n && tb.n ? ta.profit - tb.profit : null,
      "",
      ta.profit,
      tb.profit,
    ],
    [
      "ROI",
      spct(ta.roi),
      spct(tb.roi),
      ta.roi != null && tb.roi != null ? ta.roi - tb.roi : null,
      " в.п.",
      ta.roi ?? 0,
      tb.roi ?? 0,
    ],
    [
      "Вінрейт",
      pct(ta.winrate),
      pct(tb.winrate),
      ta.winrate != null && tb.winrate != null ? ta.winrate - tb.winrate : null,
      " в.п.",
      ta.winrate ?? 0,
      tb.winrate ?? 0,
    ],
    ["Розраховано", String(ta.n), String(tb.n), ta.n - tb.n, "", ta.n, tb.n],
  ];
  const pickBtn = (r: Range, i: number) => (
    <button
      type="button"
      className={`mq4a-pbtn${i === 0 ? " is-a" : ""}`}
      onClick={onPick}
      aria-label={`Період ${i + 1}: ${rangeText(r)}. Змінити`}
    >
      <span className="mq4a-pbtn-i" aria-hidden="true">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        >
          <rect x="4" y="5" width="16" height="15" rx="3" />
          <path d="M8 3v4M16 3v4M4 10h16" />
        </svg>
      </span>
      <span>
        <span className="mq4a-mut">
          <i className={i ? "is-dash" : ""} aria-hidden="true" /> Період {i + 1}
        </span>
        <b>
          {rangeText(r)} · {daysIn(r)} {daysW(daysIn(r))}
        </b>
      </span>
    </button>
  );
  const games = (["cs2", "dota2"] as const)
    .map((g) => ({
      g,
      a: totals(la.filter((b) => gameOf(b) === g)),
      b: totals(lb.filter((b) => gameOf(b) === g)),
    }))
    .filter((x) => x.a.n || x.b.n);
  const gmax = Math.max(
    1,
    ...games.flatMap((x) => [Math.abs(x.a.profit), Math.abs(x.b.profit)]),
  );
  const better = games.filter((x) => x.a.profit > x.b.profit);
  const most = [...games].sort(
    (p, q) => q.a.profit - q.b.profit - (p.a.profit - p.b.profit),
  )[0];
  const how = (t: typeof ta, name: string, dash?: boolean) => (
    <div className="mq4a-how">
      <span className="mq4a-row">
        <b>
          <i className={dash ? "is-dash" : ""} aria-hidden="true" />{" "}
          {name.charAt(0).toUpperCase() + name.slice(1)}
        </b>
        <span className="mq4a-mut">вінрейт {pct(t.winrate)}</span>
      </span>
      <span className="mq4a-how-t">
        <span>
          <span>Оборот</span>
          <b>{money(t.turnover, cur)}</b>
        </span>
        <span>
          <span>Сер. коеф.</span>
          <b>{o2(t.avgOdds)}</b>
        </span>
        <span>
          <span>Сер. ставка</span>
          <b>{t.avgStake != null ? money(t.avgStake, cur) : "—"}</b>
        </span>
      </span>
    </div>
  );
  return (
    <>
      <div className="mq4a-pp-row">
        {pickBtn(A, 0)}
        <button
          type="button"
          className="mq4p-round mq4a-swap"
          aria-label="Поміняти періоди місцями"
          onClick={onSwap}
        >
          ⇄
        </button>
        {pickBtn(B, 1)}
        {!phone && (
          <span className="mq4a-mut mq4a-pp-hint">
            Натисніть на період, щоб змінити дати.
            <br />
            {daysIn(A)} і {daysIn(B)} днів — графік вирівняно за днями від
            початку.
          </span>
        )}
      </div>
      <div className="mq4a-ptiles">
        {tiles.map(([l, va, vb, d, unit, na2, nb2]) => {
          const m = Math.max(Math.abs(na2), Math.abs(nb2), 1);
          return (
            <section key={l} className="mq4a-ptile" aria-label={l}>
              <span className="mq4a-row">
                <span className="mq4a-lab">{l}</span>
                {l === "Розраховано" ? (
                  d != null && d !== 0 ? (
                    <span className="mq4a-dl is-n">
                      {d > 0 ? "+" : "−"}
                      {Math.abs(d)}
                    </span>
                  ) : null
                ) : l === "Чистий результат" ? (
                  d != null ? (
                    <span className={`mq4a-dl ${d >= 0 ? "is-g" : "is-r"}`}>
                      {d >= 0 ? "▲ " : "▼ "}
                      {money(d, cur, true)}
                    </span>
                  ) : null
                ) : (
                  <Delta v={d} unit={unit} />
                )}
              </span>
              <b className="mq4a-ptile-v">{va}</b>
              <span className="mq4a-pbar">
                <i style={{ width: `${(Math.abs(na2) / m) * 80}%` }} />
                <span>{sa}</span>
              </span>
              <span className="mq4a-pbar is-b">
                <i style={{ width: `${(Math.abs(nb2) / m) * 80}%` }} />
                <span className="mq4a-mut">
                  {sb} {vb}
                </span>
              </span>
            </section>
          );
        })}
      </div>
      <div className="mq4a-pmain">
        <section className="mq4a-wc mq4a-pdyn" aria-label="Динаміка прибутку">
          <span className="mq4a-wc-h">
            <span>
              <h3>Динаміка прибутку</h3>
              <span className="mq4a-mut">
                {la.length || lb.length
                  ? "Накопичений результат з першого дня кожного періоду"
                  : `З’явиться, щойно в обох періодах будуть розраховані записи`}
              </span>
            </span>
            <span className="mq4a-leg2">
              <span>
                <i /> {na}
              </span>
              <span>
                <i className="is-dash" /> {nb}
              </span>
            </span>
          </span>
          <CumChart
            daysA={daysIn(A)}
            a={ca}
            b={cb}
            names={[na, nb]}
            cur={cur}
            phone={phone}
          />
        </section>
        <section className="mq4a-wc mq4a-chg" aria-label="Що змінилось">
          <h3>Що змінилось</h3>
          <span className="mq4a-mut">
            {na.charAt(0).toUpperCase() + na.slice(1)} проти {nb}
          </span>
          {ch.length ? (
            <ul>
              {ch.map((c) => (
                <li key={c.title}>
                  <span
                    className={`mq4a-chg-i${c.up === true ? " is-g" : c.up === false ? " is-r" : ""}`}
                    aria-hidden="true"
                  >
                    {c.up === true ? "▲" : c.up === false ? "▼" : "↗"}
                  </span>
                  <span>
                    <b>{c.title}</b>
                    <span>{c.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mq4a-mut mq4a-chg-none">
              Поки нема з чим порівнювати — потрібні розраховані записи в обох
              періодах.
            </p>
          )}
          <Link className="mq4a-lnk" to={`/app/my-bets?tab=records`}>
            Відкрити записи →
          </Link>
        </section>
      </div>
      <div className="mq4a-pbot">
        <section className="mq4a-wc" aria-label="Як ставили">
          <h3>Як ставили</h3>
          <span className="mq4a-mut">
            Оборот, коефіцієнт і ставка — вінрейт і результат уже вгорі
          </span>
          {how(ta, na)}
          {how(tb, nb, true)}
        </section>
        <section className="mq4a-wc mq4a-pg" aria-label="За грою">
          <span className="mq4a-wc-h">
            <span>
              <h3>За грою</h3>
              <span className="mq4a-mut">
                Чистий результат у кожному періоді
              </span>
            </span>
            <Link to="/app/my-bets?tab=records" className="mq4a-lnk">
              Відкрити записи →
            </Link>
          </span>
          {games.map((x) => {
            const d = x.a.profit - x.b.profit;
            const bar = (v: number, dash?: boolean) => (
              <span className="mq4a-pg-b">
                <span className="is-neg">
                  {v < 0 && (
                    <i
                      className="is-r"
                      style={{ width: `${(Math.abs(v) / gmax) * 100}%` }}
                    />
                  )}
                  {v < 0 && <em className="is-r">{money(v, cur, true)}</em>}
                </span>
                <span className="is-pos">
                  {v >= 0 && (
                    <i
                      className={dash ? "is-h" : ""}
                      style={{ width: `${(v / gmax) * 100}%` }}
                    />
                  )}
                  {v >= 0 && <em>{money(v, cur, true)}</em>}
                </span>
              </span>
            );
            return (
              <div key={x.g} className="mq4a-pg-c">
                <span className="mq4a-row">
                  <span className="mq4a-pg-n">
                    <i aria-hidden="true">{x.g === "cs2" ? "CS2" : "D2"}</i>
                    <span>
                      <b>{x.g === "cs2" ? "Counter-Strike 2" : "Dota 2"}</b>
                      <span className="mq4a-mut">
                        {x.a.n} і {x.b.n} {recW(x.b.n)}
                      </span>
                    </span>
                  </span>
                  <span className={`mq4a-dl ${d >= 0 ? "is-g" : "is-r"}`}>
                    {d >= 0 ? "▲ " : "▼ "}
                    {money(d, cur, true)}
                  </span>
                </span>
                <span className="mq4a-pg-r">
                  <b>{sa}</b>
                  {bar(x.a.profit)}
                </span>
                <span className="mq4a-pg-r">
                  <span className="mq4a-mut">{sb}</span>
                  {bar(x.b.profit, true)}
                </span>
              </div>
            );
          })}
          {games.length > 0 && most && (
            <p className="mq4a-note is-w">
              <span>
                {better.length === games.length && games.length > 1
                  ? "Обидві гри покращились. "
                  : better.length === 0
                    ? "Результат у кожній грі гірший, ніж у попередньому періоді. "
                    : ""}
                Найбільша зміна — <b>{GAME_LABEL[most.g]}</b>:{" "}
                {money(most.a.profit - most.b.profit, cur, true)}.
              </span>
            </p>
          )}
        </section>
      </div>
    </>
  );
}

export const shiftDays = (r: Range, days: number): Range => ({
  from: r.from + days * DAY,
  to: r.to + days * DAY,
});
export { dmy };

/* ══ Телефон — AnMobilePeriods ══ */
export function PeriodsPhone({
  pool,
  pair,
  cur,
  onPick,
}: {
  pool: Bet[];
  pair: [Range, Range];
  cur: Cur;
  onPick: () => void;
}) {
  const [A, B] = pair;
  const la = within(pool, A);
  const lb = within(pool, B);
  const ta = totals(la);
  const tb = totals(lb);
  const sa = rangeShort(A, 0);
  const sb = rangeShort(B, 1);
  const na = monthName(A) || "період 1";
  const nb = monthName(B) || "період 2";
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const ca = cumulative(la, A);
  const cb = cumulative(lb, B);
  const ch = changes(
    la,
    lb,
    [na, nb === "період 2" ? "попередньому періоді" : nb],
    cur,
    money,
  );
  const sign = (v: number, txt: string) =>
    v > 0 ? `▲ +${txt}` : v < 0 ? `▼ −${txt}` : txt;
  const rows: [string, string, string, string, number | null, boolean][] = [
    [
      "Чистий результат",
      ta.n ? money(ta.profit, cur, true) : "—",
      tb.n ? money(tb.profit, cur, true) : "—",
      ta.n && tb.n
        ? sign(
            ta.profit - tb.profit,
            money(Math.abs(ta.profit - tb.profit), cur),
          )
        : "—",
      ta.n && tb.n ? ta.profit - tb.profit : null,
      true,
    ],
    [
      "ROI",
      spct(ta.roi),
      spct(tb.roi),
      ta.roi != null && tb.roi != null
        ? sign(
            ta.roi - tb.roi,
            `${pct(Math.abs(ta.roi - tb.roi), 1).replace("%", "")} в.п.`,
          )
        : "—",
      ta.roi != null && tb.roi != null ? ta.roi - tb.roi : null,
      true,
    ],
    [
      "Вінрейт",
      pct(ta.winrate),
      pct(tb.winrate),
      ta.winrate != null && tb.winrate != null
        ? sign(
            Math.round(ta.winrate - tb.winrate),
            `${Math.abs(Math.round(ta.winrate - tb.winrate))} в.п.`,
          )
        : "—",
      ta.winrate != null && tb.winrate != null
        ? Math.round(ta.winrate - tb.winrate)
        : null,
      true,
    ],
    [
      "Розраховано",
      String(ta.n),
      String(tb.n),
      `${ta.n - tb.n > 0 ? "+" : ta.n - tb.n < 0 ? "−" : ""}${Math.abs(ta.n - tb.n)}`,
      null,
      false,
    ],
    [
      "Середній коеф.",
      o2(ta.avgOdds),
      o2(tb.avgOdds),
      ta.avgOdds && tb.avgOdds
        ? `${ta.avgOdds - tb.avgOdds >= 0 ? "+" : "−"}${o2(Math.abs(ta.avgOdds - tb.avgOdds))}`
        : "—",
      null,
      false,
    ],
    [
      "Оборот",
      money(ta.turnover, cur),
      money(tb.turnover, cur),
      money(ta.turnover - tb.turnover, cur, true),
      null,
      false,
    ],
  ];
  const games = (["cs2", "dota2"] as const)
    .map((g) => ({
      g,
      a: totals(la.filter((b) => gameOf(b) === g)),
      b: totals(lb.filter((b) => gameOf(b) === g)),
    }))
    .filter((x) => x.a.n || x.b.n);
  const gmax = Math.max(
    1,
    ...games.flatMap((x) => [Math.abs(x.a.profit), Math.abs(x.b.profit)]),
  );
  const better = games.filter((x) => x.a.profit > x.b.profit);
  const most = [...games].sort(
    (p, q) => q.a.profit - q.b.profit - (p.a.profit - p.b.profit),
  )[0];
  const turned = games.find((x) => x.a.profit > 0 && x.b.profit < 0);
  const dist = (t: typeof ta, name: string, cls: string) => (
    <div className="mq4a-pd">
      <span className="mq4a-row">
        <b>{cap(name)}</b>
        <span className="mq4a-mut">
          <b className="is-g">{t.wins} В</b> ·{" "}
          <b className="is-r">{t.losses} П</b>
        </span>
      </span>
      <span className={`mq4a-pd-b ${cls}`}>
        {t.n ? (
          <>
            <i style={{ flex: t.wins || 0.001 }}>
              {t.wins ? pct(t.winrate) : ""}
            </i>
            <i style={{ flex: t.losses || 0.001 }} />
          </>
        ) : (
          <i className="is-none">немає записів</i>
        )}
      </span>
    </div>
  );
  // cumulative chart
  const n = Math.max(daysIn(A), cb.length, 2);
  const vals = [...ca, ...cb, 0];
  const lo0 = Math.min(...vals);
  const hi0 = Math.max(...vals);
  const pad = Math.max((hi0 - lo0) * 0.1, 1);
  const lo = lo0 - pad;
  const hi = hi0 + pad;
  const W = 1000;
  const H = 170;
  const x = (i: number) => (i / (n - 1)) * W;
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const pts = (l: number[]) =>
    l.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const ticks = niceTicks(lo, hi, 4);
  const la1 = ca[ca.length - 1] ?? 0;
  const lb1 = cb[Math.min(cb.length, ca.length) - 1] ?? 0;
  const pctX = (i: number) => `${(x(i) / W) * 100}%`;
  const pctY = (v: number) => `${(y(v) / H) * 100}%`;
  return (
    <>
      <section className="mq4a-mboard" aria-label="Періоди">
        <div className="mq4a-mpp">
          {pair.map((r, i) => (
            <button
              key={i}
              type="button"
              className={i === 0 ? "is-a" : ""}
              onClick={onPick}
            >
              <span>
                <i className={i ? "is-dash" : ""} aria-hidden="true" />
                Період {i + 1}
              </span>
              <b>{rangeText(r)}</b>
              <span>
                {daysIn(r)} {daysW(daysIn(r))}
              </span>
            </button>
          ))}
        </div>
        <button type="button" className="mq4a-mpp-go" onClick={onPick}>
          ⇄ Змінити періоди
        </button>
        <span className="mq4a-mut mq4a-mpp-cap">
          {daysIn(A)} і {daysIn(B)} днів — графік вирівняно за днями від
          початку.
        </span>
      </section>
      <section className="mq4a-wc mq4a-ptab" aria-label="Показники">
        <span className="mq4a-ptab-h">
          <span>Показник</span>
          <span>
            {cap(sa)} / {sb}
          </span>
          <span>Зміна</span>
        </span>
        {rows.map(([l, va, vb, d, dv, col]) => (
          <span key={l} className="mq4a-ptab-r">
            <span>{l}</span>
            <span>
              <b>{va}</b>
              <span>{vb}</span>
            </span>
            <b
              className={
                col && dv != null && dv !== 0 ? (dv > 0 ? "is-g" : "is-r") : ""
              }
            >
              {d}
            </b>
          </span>
        ))}
      </section>
      <section className="mq4a-wc" aria-label="Динаміка прибутку">
        <span className="mq4a-wc-h">
          <span>
            <h3>Динаміка прибутку</h3>
            <span className="mq4a-mut">
              — {na} · - - {nb}
            </span>
          </span>
        </span>
        <div className="mq4a-mcum">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {ticks.map((v) => (
              <line
                key={v}
                x1="0"
                x2={W}
                y1={y(v)}
                y2={y(v)}
                stroke={Math.abs(v) < 0.5 ? "#b9bec8" : "#e3e6eb"}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <line
              x1="0"
              x2="0"
              y1="0"
              y2={H}
              stroke="#b9bec8"
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1="0"
              x2={W}
              y1={H}
              y2={H}
              stroke="#b9bec8"
              vectorEffect="non-scaling-stroke"
            />
            <polyline
              points={pts(cb)}
              fill="none"
              stroke="#9aa0ad"
              strokeWidth="2"
              strokeDasharray="5 5"
              vectorEffect="non-scaling-stroke"
            />
            <polyline
              className="mq4a-bline"
              pathLength={1}
              points={pts(ca)}
              fill="none"
              stroke="#171a21"
              strokeWidth="2.4"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {ticks.map((v) => (
            <span key={v} className="mq4a-axl is-y" style={{ top: pctY(v) }}>
              {v > 0 ? "+" : ""}
              {new Intl.NumberFormat("uk-UA").format(Math.abs(v) < 0.5 ? 0 : v)}
            </span>
          ))}
          {[1, 10, 20, 30]
            .filter((d) => d <= n)
            .map((d) => (
              <span
                key={d}
                className="mq4a-axl is-x"
                style={{ left: pctX(d - 1) }}
              >
                {d === 1 ? "день 1" : d}
              </span>
            ))}
          {ca.length > 0 && (
            <>
              <span
                className={`mq4a-mcum-d is-a${sgn(la1)}`}
                style={{ left: pctX(ca.length - 1), top: pctY(la1) }}
              />
              <b
                className={`mq4a-mcum-l${sgn(la1)}`}
                style={{ left: pctX(ca.length - 1), top: pctY(la1) }}
              >
                {money(la1, cur, true).replace(/\s[₴$]$/, "")}
              </b>
            </>
          )}
          {cb.length > 0 && (
            <>
              <span
                className="mq4a-mcum-d is-b"
                style={{
                  left: pctX(Math.min(cb.length, Math.max(ca.length, 1)) - 1),
                  top: pctY(lb1),
                }}
              />
              <b
                className="mq4a-mcum-l is-b"
                style={{
                  left: pctX(Math.min(cb.length, Math.max(ca.length, 1)) - 1),
                  top: pctY(lb1),
                }}
              >
                {money(lb1, cur, true).replace(/\s[₴$]$/, "")}
              </b>
            </>
          )}
        </div>
      </section>
      <section className="mq4a-wc" aria-label="Що змінилось">
        <span className="mq4a-wc-h">
          <span>
            <h3>Що змінилось</h3>
            <span className="mq4a-mut">
              {cap(na)} проти {nb}
            </span>
          </span>
        </span>
        {ch.length ? (
          ch.map((c, i) => (
            <div
              key={c.title}
              className="mq4a-mchg"
              style={{ animationDelay: `${i * 0.08}s` }}
            >
              <b
                className={
                  c.up === true
                    ? "is-g"
                    : c.up === false
                      ? "is-r"
                      : /більше|вищі/.test(c.title)
                        ? "is-y"
                        : "is-b"
                }
                aria-hidden="true"
              >
                {c.up === true
                  ? "▲"
                  : c.up === false
                    ? "▼"
                    : /більше|вищі/.test(c.title)
                      ? "↗"
                      : "↘"}
              </b>
              <span>
                <b>{c.title}</b>
                <span>{c.text}</span>
              </span>
            </div>
          ))
        ) : (
          <span className="mq4a-mboard-n">
            Поки нема з чим порівнювати — потрібні розраховані записи в обох
            періодах.
          </span>
        )}
        <Link className="mq4a-blnk" to="/app/my-bets?tab=records">
          Відкрити записи →
        </Link>
      </section>
      <section className="mq4a-wc" aria-label="Розподіл результатів">
        <h3>Розподіл результатів</h3>
        {dist(ta, na, "is-a")}
        {dist(tb, nb, "is-b")}
      </section>
      <section className="mq4a-wc" aria-label="За грою">
        <span className="mq4a-wc-h">
          <span>
            <h3>За грою</h3>
            <span className="mq4a-mut">Чистий результат у кожному періоді</span>
          </span>
          <Link className="mq4a-blnk" to="/app/my-bets?tab=records">
            Записи →
          </Link>
        </span>
        {games.map((g) => {
          const d = g.a.profit - g.b.profit;
          return (
            <div key={g.g} className="mq4a-mg">
              <span className="mq4a-mg-h">
                <b className="mq4a-mg-i">{g.g === "cs2" ? "CS2" : "D2"}</b>
                <span>
                  <b>{g.g === "cs2" ? "Counter-Strike 2" : "Dota 2"}</b>
                  <span>
                    {g.a.n} і {g.b.n} {recW(g.b.n)}
                  </span>
                </span>
                <b className={d >= 0 ? "is-g" : "is-r"}>
                  {d >= 0 ? "▲ " : "▼ "}
                  {money(d, cur, true)}
                </b>
              </span>
              <span className="mq4a-mg-r">
                <span>{sa}</span>
                <span className="mq4a-mg-t">
                  <i
                    className={g.a.profit < 0 ? "is-r" : "is-g"}
                    style={{ width: `${(Math.abs(g.a.profit) / gmax) * 100}%` }}
                  />
                </span>
                <b className={g.a.profit < 0 ? "is-r" : "is-g"}>
                  {money(g.a.profit, cur, true)}
                </b>
                <span>{sb}</span>
                <span className="mq4a-mg-t">
                  <i
                    className={g.b.profit < 0 ? "is-r" : "is-n"}
                    style={{ width: `${(Math.abs(g.b.profit) / gmax) * 100}%` }}
                  />
                </span>
                <b className={g.b.profit < 0 ? "is-r" : "is-n"}>
                  {money(g.b.profit, cur, true)}
                </b>
              </span>
            </div>
          );
        })}
        {games.length > 0 && most && (
          <span className={`mq4a-mg-note${better.length ? "" : " is-r"}`}>
            {better.length === games.length && games.length > 1
              ? "Обидві гри покращились. "
              : better.length === 0
                ? "Результат у кожній грі гірший, ніж у попередньому періоді. "
                : ""}
            {turned ? (
              <>
                Найбільший приріст — <b>{GAME_LABEL[turned.g]}</b>: з мінуса в
                плюс.
              </>
            ) : (
              <>
                Найбільша зміна — <b>{GAME_LABEL[most.g]}</b>:{" "}
                {money(most.a.profit - most.b.profit, cur, true)}.
              </>
            )}
          </span>
        )}
      </section>
    </>
  );
}
