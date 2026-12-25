// «Прибуток» — AnDark / AnMobile.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { Bet } from "@/types/betting";
import { money } from "@/components/journal/v4/journalV4Model";
import {
  DAY,
  bankBefore,
  byStrategy,
  discipline,
  dm,
  months,
  pct,
  recW,
  sources,
  spct,
  stakeSize,
  totals,
  type BankModel,
  type Cur,
  type Move,
  type Part,
  type Range,
} from "./analyticsV4Model";

const k = (v: number) =>
  Math.abs(v) >= 1000
    ? `${Math.round(v / 100) / 10}`.replace(".", ",") + "к"
    : String(Math.round(v));
const nice = (n: number) =>
  new Intl.NumberFormat("uk-UA").format(Math.round(n));

/* ── Банк: графік ── */
/** The days where the bank changes, each change eased in over `k` days
 *  so a single day's result does not draw a vertical wall. */
function keyPoints(vs: number[], k: number): [number, number][] {
  const out: [number, number][] = [[0, vs[0]]];
  for (let i = 1; i < vs.length; i++) {
    if (vs[i] === vs[i - 1]) continue;
    const from = Math.max(out[out.length - 1][0], i - k);
    if (from > out[out.length - 1][0]) out.push([from, vs[i - 1]]);
    out.push([i, vs[i]]);
  }
  const last = vs.length - 1;
  if (out[out.length - 1][0] < last) out.push([last, vs[last]]);
  return out;
}

/** Monotone cubic (Fritsch–Carlson): smooth, never overshoots the data. */
function smoothPath(p: number[][]): string {
  const n = p.length;
  if (n < 2) return "";
  const f = (v: number) => v.toFixed(1);
  if (n === 2)
    return `M${f(p[0][0])},${f(p[0][1])} L${f(p[1][0])},${f(p[1][1])}`;
  const d: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++)
    d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0] || 1));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++)
    m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  let s = `M${f(p[0][0])},${f(p[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const dx = (p[i + 1][0] - p[i][0]) / 3;
    s += ` C${f(p[i][0] + dx)},${f(p[i][1] + m[i] * dx)} ${f(p[i + 1][0] - dx)},${f(p[i + 1][1] - m[i + 1] * dx)} ${f(p[i + 1][0])},${f(p[i + 1][1])}`;
  }
  return s;
}

export function BankChart({
  bank,
  cur,
  phone,
}: {
  bank: BankModel;
  cur: Cur;
  phone?: boolean;
}) {
  const pts = bank.points;
  if (pts.length < 2)
    return <div className="mq4a-bchart is-empty" aria-hidden="true" />;
  const vs = pts.map((p) => p.v);
  let lo = Math.min(...vs);
  let hi = Math.max(...vs);
  const pad = Math.max((hi - lo) * 0.12, Math.abs(hi) * 0.02, 1);
  lo -= pad;
  hi += pad;
  const W = 1000;
  const H = 230;
  const x = (i: number) => (i / (pts.length - 1)) * W;
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const curve = smoothPath(
    keyPoints(
      pts.map((p) => p.v),
      Math.max(2, Math.round(pts.length * 0.06)),
    ).map(([i, v]) => [x(i), y(v)]),
  );
  const ticks = [0.8, 0.4, 0].map((f) => lo + (hi - lo) * (1 - f));
  const idx = (t: number) =>
    Math.max(0, Math.min(pts.length - 1, Math.round((t - pts[0].t) / DAY)));
  const peakI = bank.peak ? idx(bank.peak.t) : -1;
  const dd = bank.drawdown;
  const labels = [0, 1 / 3, 2 / 3, 1].map((f) => {
    const i = Math.round(f * (pts.length - 1));
    return { f, t: f === 1 ? "сьогодні" : dm(pts[i].t) };
  });
  return (
    <div className="mq4a-bchart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Банк за період: від ${money(pts[0].v, cur)} до ${money(pts[pts.length - 1].v, cur)}`}
      >
        <defs>
          <linearGradient id="mq4a-bg" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#3ddc84" stopOpacity="0.28" />
            <stop offset="1" stopColor="#3ddc84" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((v, i) => (
          <line
            key={i}
            x1="0"
            x2={W}
            y1={y(v)}
            y2={y(v)}
            stroke="#ffffff12"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {dd && (
          <rect
            x={x(idx(dd.from))}
            y="0"
            width={Math.max(4, x(idx(dd.to)) - x(idx(dd.from)))}
            height={H}
            fill="#ff8a7a14"
          />
        )}
        {bank.peak && (
          <line
            x1="0"
            x2={W}
            y1={y(bank.peak.v)}
            y2={y(bank.peak.v)}
            stroke="#ffffff40"
            strokeDasharray="4 5"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {bank.deposits.map((d, i) => (
          <line
            key={i}
            x1={x(idx(d.t))}
            x2={x(idx(d.t))}
            y1="0"
            y2={H}
            stroke="#8fb0ff88"
            strokeDasharray="3 4"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path d={`${curve} L${W},${H} L0,${H} Z`} fill="url(#mq4a-bg)" />
        <path
          className="mq4a-bline"
          d={curve}
          fill="none"
          stroke="#3ddc84"
          strokeWidth="2.4"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          pathLength={1}
        />
      </svg>
      {ticks.map((v, i) => (
        <span
          key={i}
          className="mq4a-axd is-y"
          style={{ top: `${(y(v) / H) * 100}%` }}
        >
          {k(v)}
        </span>
      ))}
      {labels.map((l, i) => (
        <span
          key={i}
          className="mq4a-axd is-x"
          style={{
            left: `${l.f * 100}%`,
            transform:
              l.f === 0
                ? "none"
                : l.f === 1
                  ? "translateX(-100%)"
                  : "translateX(-50%)",
          }}
        >
          {l.t}
        </span>
      ))}
      {peakI >= 0 && bank.peak && (
        <>
          <span
            className="mq4a-pk"
            style={{
              left: `${(peakI / (pts.length - 1)) * 100}%`,
              top: `${(y(bank.peak.v) / H) * 100}%`,
            }}
            aria-hidden="true"
          />
          {peakI < pts.length - 1 && (
            <span
              className="mq4a-pk-t"
              style={{
                left: `${Math.min(88, Math.max(12, (peakI / (pts.length - 1)) * 100))}%`,
                top: `${(y(bank.peak.v) / H) * 100}%`,
              }}
            >
              пік {money(bank.peak.v, cur)}
            </span>
          )}
        </>
      )}
      {dd && (
        <span
          className="mq4a-dd-t"
          style={(() => {
            // beside the fall, never on the line's end point at the right
            const n = pts.length - 1;
            const from = (idx(dd.from) / n) * 100;
            const to = (idx(dd.to) / n) * 100;
            if (from > 40)
              return {
                left: `${from}%`,
                transform: "translateX(calc(-100% - 10px))",
              };
            if (to < 60)
              return { left: `${to}%`, transform: "translateX(10px)" };
            return { left: `${(from + to) / 2}%` };
          })()}
        >
          найбільший спад {pct(dd.pct, 1)}
        </span>
      )}
      <span
        className="mq4a-now"
        style={{ top: `${(y(pts[pts.length - 1].v) / H) * 100}%` }}
        aria-hidden="true"
      />
      {!phone &&
        bank.deposits.slice(-2).map((d, i) => (
          <span
            key={i}
            className="mq4a-dep"
            style={{ left: `${(idx(d.t) / (pts.length - 1)) * 100}%` }}
          >
            {money(d.v, cur, true)} {d.v > 0 ? "поклали" : "зняли"} · {dm(d.t)}
          </span>
        ))}
    </div>
  );
}

export function bankNote(bank: BankModel, cur: Cur) {
  const parts = [
    `Банк ${money(bank.current, cur)} = ${money(bank.start, cur)} старт`,
    bank.moved
      ? `${bank.moved > 0 ? "+" : "−"} ${money(Math.abs(bank.moved), cur)} ${bank.moved > 0 ? "поклали" : "зняли"}`
      : "",
    `${bank.result < 0 ? "−" : "+"} ${money(Math.abs(bank.result), cur)} результат.`,
  ].filter(Boolean);
  const dd = bank.drawdown;
  return (
    <>
      {parts.join(" ")} Поповнення не рахуємо як прибуток.
      {dd && (
        <>
          {" "}
          Найбільший спад за період: {dm(dd.from)}–{dm(dd.to)} програші зменшили
          банк із {money(dd.high, cur)} до {money(dd.low, cur)} (
          <b className="is-r">{pct(dd.pct, 1)}</b>)
          {dd.back != null
            ? `, відіграли за ${dd.back} ${dd.back === 1 ? "день" : dd.back < 5 ? "дні" : "днів"}.`
            : ", ще не відіграли."}
        </>
      )}
    </>
  );
}

const Check = () => (
  <span className="mq4a-ok" aria-hidden="true">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path
        d="m5 12.5 4.5 4.5L19 7.5"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </span>
);

export function BankCard({
  bank,
  cur,
  phone,
}: {
  bank: BankModel;
  cur: Cur;
  phone?: boolean;
}) {
  const noStart = !bank.start && !bank.moved;
  return (
    <section className="mq4t-card mq4a-bank" aria-label="Банк">
      <div className="mq4a-bank-top">
        <span className="mq4a-bank-v">
          <span className="mq4a-lab">Банк</span>
          <span className="mq4a-big">
            {nice(bank.current)}
            <small>{cur === "USD" ? "$" : "₴"}</small>
          </span>
          {phone ? (
            <span className="mq4a-cap">
              {bank.peak && `пік ${money(bank.peak.v, cur)}`}
              {bank.fromPeak != null &&
                ` · зараз ${pct(bank.fromPeak, 1)} від піку`}
            </span>
          ) : (
            <span className="mq4a-cap">
              <b className={bank.result < 0 ? "is-r" : "is-g"}>
                {money(bank.result, cur, true)}
              </b>{" "}
              результат ставок
              {bank.moved !== 0 && (
                <>
                  {" "}
                  · <b className="is-b">{money(bank.moved, cur, true)}</b>{" "}
                  {bank.moved > 0 ? "поклали" : "зняли"}
                </>
              )}{" "}
              · старт {money(bank.start, cur)}
            </span>
          )}
        </span>
        {phone ? (
          <b className={`mq4a-bank-res ${bank.result < 0 ? "is-r" : "is-g"}`}>
            {money(bank.result, cur, true)}
          </b>
        ) : (
          <span className="mq4a-bank-tiles">
            {bank.peak && (
              <span>
                <b>{money(bank.peak.v, cur)}</b>
                <span>Найкращий результат · {dm(bank.peak.t)}</span>
              </span>
            )}
            <span>
              <b className={bank.fromPeak != null ? "is-r" : "is-g"}>
                {bank.fromPeak != null ? pct(bank.fromPeak, 1) : "на піку"}
              </b>
              <span>від піку зараз</span>
            </span>
          </span>
        )}
      </div>
      <BankChart bank={bank} cur={cur} phone={phone} />
      <p className="mq4a-note is-dark">
        <Check />
        <span>
          {noStart ? (
            <>
              Стартовий банк не задано — графік показує лише результат ставок.{" "}
              <Link to="/app/profile#bank" className="mq4a-lnk">
                Задати банк
              </Link>
            </>
          ) : (
            bankNote(bank, cur)
          )}
        </span>
      </p>
    </section>
  );
}

export function SummaryCard({
  list,
  range,
  rangeLabel,
  pending,
  cur,
  phone,
}: {
  list: Bet[];
  range: Range;
  rangeLabel: string;
  pending: { n: number; sum: number };
  cur: Cur;
  phone?: boolean;
}) {
  const t = totals(list);
  const gap = t.winrate != null && t.need != null ? t.winrate - t.need : null;
  void range;
  const note =
    t.avgOdds && t.need != null && gap != null ? (
      <p className="mq4a-note">
        <span>
          При середньому коефіцієнті {t.avgOdds.toFixed(2).replace(".", ",")}{" "}
          беззбитковість — від <b>{Math.round(t.need)}%</b> виграшів. Ваші{" "}
          {Math.round(t.winrate!)}%{" "}
          {gap >= 0
            ? `дають запас ${Math.round(gap)} в.п.`
            : `— бракує ${Math.round(-gap)} в.п.`}
        </span>
      </p>
    ) : null;
  if (phone)
    return (
      <section className="mq4a-sum is-phone" aria-label="Підсумок періоду">
        <span className="mq4a-row">
          <span className="mq4a-lab">Підсумок періоду</span>
          <b className={t.roi != null && t.roi < 0 ? "is-r" : "is-g"}>
            ROI {spct(t.roi)}
          </b>
        </span>
        <b className={`mq4a-sum-v ${t.profit < 0 ? "is-r" : "is-g"}`}>
          {t.n ? money(t.profit, cur, true) : "—"}
        </b>
        <span className="mq4a-sum-g">
          <span>
            <span>Розраховано</span>
            <b>{t.n}</b>
            <span>
              {t.wins} В / {t.losses} П
            </span>
          </span>
          <span>
            <span>Вінрейт</span>
            <b>{pct(t.winrate)}</b>
            <span>
              {t.need != null ? `потрібно ${Math.round(t.need)}%` : "—"}
            </span>
          </span>
          <span>
            <span>Сер. коеф.</span>
            <b>{t.avgOdds ? t.avgOdds.toFixed(2).replace(".", ",") : "—"}</b>
          </span>
          <span>
            <span>Активні</span>
            <b>{pending.n}</b>
            <span>{money(pending.sum, cur)} у грі</span>
          </span>
        </span>
        <span className="mq4a-row mq4a-sum-turn">
          <span>Оборот</span>
          <b>{money(t.turnover, cur)}</b>
        </span>
        {note}
      </section>
    );
  return (
    <section className="mq4a-sum" aria-label="Підсумок періоду">
      <span className="mq4a-row">
        <span className="mq4a-lab">Підсумок періоду</span>
        <span className="mq4a-chip">{rangeLabel}</span>
      </span>
      <span className="mq4a-sum-h">
        <b className={`mq4a-sum-v ${t.profit < 0 ? "is-r" : "is-g"}`}>
          {t.n ? money(t.profit, cur, true) : "—"}
        </b>
        {t.roi != null && (
          <b className={t.roi < 0 ? "is-r" : "is-g"}>ROI {spct(t.roi)}</b>
        )}
      </span>
      <span className="mq4a-sum-rows">
        <span>
          <span>Розраховано</span>
          <b>
            {t.n} · {t.wins} В / {t.losses} П
          </b>
        </span>
        <span className="mq4a-wl" aria-hidden="true">
          <i style={{ flex: t.wins || 0.0001 }} />
          <i style={{ flex: t.losses || 0.0001 }} />
        </span>
        <span>
          <span>Вінрейт</span>
          <b>
            {pct(t.winrate)}
            {t.need != null && (
              <span className="mq4a-mut">
                {" "}
                · потрібно {Math.round(t.need)}%
              </span>
            )}
          </b>
        </span>
        <span>
          <span>Середній коефіцієнт</span>
          <b>{t.avgOdds ? t.avgOdds.toFixed(2).replace(".", ",") : "—"}</b>
        </span>
        <span>
          <span>Оборот</span>
          <b>{money(t.turnover, cur)}</b>
        </span>
        <span>
          <span>Активні записи</span>
          <b>
            {pending.n} · {money(pending.sum, cur)} у грі
          </b>
        </span>
      </span>
      {note}
    </section>
  );
}

/* ── Прибуток за місяцями ── */
function MonthsCard({
  list,
  cur,
  phone,
}: {
  list: Bet[];
  cur: Cur;
  phone?: boolean;
}) {
  const ms = useMemo(() => months(list, 7), [list]);
  const [sel, setSel] = useState<string | null>(null);
  const fallback = [...ms].reverse().find((m) => m.n > 0)?.key ?? null;
  const shown = sel ?? (phone ? fallback : null);
  const max = Math.max(1, ...ms.map((m) => Math.abs(m.profit)));
  const pos = Math.max(0, ...ms.map((m) => m.profit));
  const neg = Math.max(0, ...ms.map((m) => -m.profit));
  const H = phone ? 140 : 200;
  const top = pos + neg > 0 ? (pos / (pos + neg)) * H : H / 2;
  const scale = (H - 34) / (pos + neg || max);
  const picked = ms.find((m) => m.key === shown) || null;
  return (
    <section className="mq4a-wc mq4a-months" aria-label="Прибуток за місяцями">
      <span className="mq4a-wc-h">
        <span>
          <h3>Прибуток за місяцями</h3>
          {!phone && (
            <span className="mq4a-mut">
              Чистий результат розрахованих записів · як коефіцієнт впливає на
              результат — у вкладці «Коефіцієнти»
            </span>
          )}
        </span>
        <span className="mq4a-mut mq4a-legend">
          {phone ? (
            "натисніть місяць"
          ) : (
            <>
              <i className="mq4a-now-i" aria-hidden="true" /> місяць ще триває
            </>
          )}
        </span>
      </span>
      <div
        className="mq4a-mbars"
        style={{ height: H + 40 }}
        role="group"
        aria-label="Місяці"
      >
        <span className="mq4a-zero" style={{ top: top + 17 }} />
        {ms.map((m) => {
          const h = Math.max(m.n ? 4 : 0, Math.abs(m.profit) * scale);
          const up = m.profit >= 0;
          return (
            <button
              key={m.key}
              type="button"
              className={`mq4a-mb${up ? " is-up" : " is-down"}${m.now ? " is-now" : ""}${shown === m.key ? " is-sel" : ""}`}
              aria-pressed={shown === m.key}
              aria-label={`${m.name}: ${m.n ? money(m.profit, cur, true) : "немає записів"}`}
              onClick={() => setSel(shown === m.key && !phone ? null : m.key)}
            >
              <span
                className="mq4a-mb-bar"
                style={{
                  height: h,
                  top: up ? top + 17 - h : top + 17,
                }}
              />
              {m.n > 0 && (
                <b
                  className="mq4a-mb-v"
                  style={{ top: up ? top + 17 - h - 18 : top + 17 + h + 3 }}
                >
                  {m.profit > 0 ? "+" : m.profit < 0 ? "−" : ""}
                  {nice(Math.abs(m.profit))}
                </b>
              )}
              <span className="mq4a-mb-l">{m.label}</span>
            </button>
          );
        })}
      </div>
      {phone && picked && (
        <span className="mq4a-mpick" role="status">
          <span>
            <b>{picked.label.replace(".", "")}</b> · {picked.n} {recW(picked.n)}
            {picked.roi != null && ` · ROI ${spct(picked.roi)}`}
          </span>
          <b className={picked.profit < 0 ? "is-r" : "is-g"}>
            {money(picked.profit, cur, true)}
          </b>
        </span>
      )}
    </section>
  );
}

/* ── Звідки прибуток ── */
function SplitBar({ v, max }: { v: number; max: number }) {
  const w = max > 0 ? (Math.abs(v) / max) * 100 : 0;
  return (
    <span className="mq4a-split" aria-hidden="true">
      <span className="is-l">
        {v < 0 && <i className="is-r" style={{ width: `${w}%` }} />}
      </span>
      <span className="is-r">
        {v > 0 && <i className="is-k" style={{ width: `${w}%` }} />}
      </span>
    </span>
  );
}
function SourcesCard({
  list,
  cur,
  phone,
}: {
  list: Bet[];
  cur: Cur;
  phone?: boolean;
}) {
  const s = sources(list);
  const t = totals(list);
  const max = Math.max(
    1,
    ...[...s.games, ...s.kinds].map((p) => Math.abs(p.profit)),
  );
  const row = (p: Part) => (
    <span key={p.key} className="mq4a-src-r">
      <span>
        <b>{p.label}</b>
        <span className="mq4a-mut">
          {p.n} {recW(p.n)}
        </span>
      </span>
      {!phone && <SplitBar v={p.profit} max={max} />}
      <b className={p.profit < 0 ? "is-r" : "is-g"}>
        {money(p.profit, cur, true)}
      </b>
    </span>
  );
  return (
    <section className="mq4a-wc mq4a-src" aria-label="Звідки прибуток">
      <span className="mq4a-wc-h">
        <span>
          <h3>Звідки прибуток</h3>
          {!phone && (
            <span className="mq4a-mut">
              Той самий результат {money(t.profit, cur, true)}, розкладений за
              грою і типом ставки
            </span>
          )}
        </span>
        {phone && (
          <Link to="/app/strategy" className="mq4a-lnk">
            Стратегії →
          </Link>
        )}
      </span>
      <div className="mq4a-src-c">
        <div>{s.games.map(row)}</div>
        <div>{s.kinds.map(row)}</div>
      </div>
    </section>
  );
}

/* ── Що впливає на результат ── */
function EffRow({
  p,
  max,
  cur,
  extra,
}: {
  p: Part;
  max: number;
  cur: Cur;
  extra?: string;
}) {
  const w = max > 0 ? (Math.abs(p.profit) / max) * 50 : 0;
  return (
    <span className="mq4a-eff-r">
      <span className="mq4a-eff-t">
        <b>{p.label}</b>
        <span className="mq4a-mut">
          {p.n} зап.{extra ? ` · ${extra}` : ""}
        </span>
        <b className={p.profit < 0 ? "is-r" : p.n < 5 ? "is-m" : "is-g"}>
          {money(p.profit, cur, true)}
        </b>
      </span>
      <span className="mq4a-eff-b" aria-hidden="true">
        <i
          className={p.profit < 0 ? "is-r" : "is-g"}
          style={
            p.profit < 0
              ? { right: "50%", width: `${w}%` }
              : { left: "50%", width: `${w}%` }
          }
        />
      </span>
    </span>
  );
}
function EffectsCard({
  list,
  all,
  moves,
  start,
  cur,
  phone,
}: {
  list: Bet[];
  all: Bet[];
  moves: Move[];
  start: number;
  cur: Cur;
  phone?: boolean;
}) {
  const [open, setOpen] = useState(true);
  const strat = byStrategy(list);
  const d = discipline(list);
  const st = stakeSize(list, bankBefore(all, moves, start, cur));
  const max = Math.max(
    1,
    ...[...strat, d.ok, d.bad, st.small, st.big].map((p) => Math.abs(p.profit)),
  );
  const roi = (p: Part) => (p.roi != null ? `ROI ${spct(p.roi, 0)}` : "");
  const top = strat.find((s) => s.profit > 0 && s.key !== "Без стратегії");
  const discNote =
    d.bad.n === 0
      ? "Усі записи — за правилами. Так тримати."
      : d.bad.profit < 0
        ? "Правила працюють: записи всупереч їм у середньому програють."
        : "Записи всупереч правилам поки в плюсі — але їх мало, щоб робити висновок.";
  const stakeNote =
    st.big.n === 0
      ? `Усі ставки — до ${st.limit}% банку.`
      : st.big.profit < 0
        ? `Великі ставки дають ${st.big.profit < -Math.abs(st.small.profit) ? "майже весь" : "помітний"} мінус. Ліміт «до ${st.limit}% банку»${top ? ` є в стратегії «${top.key}»` : " можна задати в стратегії"}.`
        : `Ставки понад ${st.limit}% банку поки в плюсі, але ризик більший.`;
  return (
    <section className="mq4a-wc mq4a-eff" aria-label="Що впливає на результат">
      <span className="mq4a-wc-h">
        <span>
          <h3>Що впливає на результат</h3>
          <span className="mq4a-mut">
            Ті самі {list.length} {recW(list.length)} — за стратегіями,
            дисципліною і розміром ставки
          </span>
        </span>
        <span className="mq4a-wc-r">
          {!phone && (
            <Link to="/app/strategy" className="mq4a-lnk">
              Усі стратегії →
            </Link>
          )}
          <button
            type="button"
            className="mq4a-pill"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? "Згорнути" : "Розгорнути"}
          </button>
        </span>
      </span>
      {open && (
        <div className="mq4a-eff-c">
          <div>
            <span className="mq4a-eff-h">
              <b>За стратегіями</b>
              <span className="mq4a-mut">ROI і внесок кожної</span>
            </span>
            {strat.map((p) => (
              <EffRow
                key={p.key}
                p={p}
                max={max}
                cur={cur}
                extra={p.n < 5 ? "мало даних" : undefined}
              />
            ))}
          </div>
          <div>
            <span className="mq4a-eff-h">
              <b>Дисципліна</b>
              <span className="mq4a-mut">
                записи за правилами проти записів усупереч
              </span>
            </span>
            <EffRow p={d.ok} max={max} cur={cur} extra={roi(d.ok)} />
            <EffRow p={d.bad} max={max} cur={cur} extra={roi(d.bad)} />
            <p className="mq4a-note is-w">
              <span>{discNote}</span>
            </p>
          </div>
          <div>
            <span className="mq4a-eff-h">
              <b>Розмір ставки</b>
              <span className="mq4a-mut">частка банку на момент запису</span>
            </span>
            <EffRow p={st.small} max={max} cur={cur} extra={roi(st.small)} />
            <EffRow p={st.big} max={max} cur={cur} extra={roi(st.big)} />
            <p className="mq4a-note is-w">
              <span>{stakeNote}</span>
            </p>
          </div>
          {phone && (
            <Link
              to="/app/my-bets?tab=records"
              className="mq4p-btn is-outline mq4a-open"
            >
              Відкрити записи
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

export function ProfitTab(p: {
  list: Bet[];
  pool: Bet[];
  all: Bet[];
  moves: Move[];
  start: number;
  cur: Cur;
  phone?: boolean;
}) {
  return (
    <>
      <MonthsCard list={p.pool} cur={p.cur} phone={p.phone} />
      <SourcesCard list={p.list} cur={p.cur} phone={p.phone} />
      <EffectsCard
        list={p.list}
        all={p.all}
        moves={p.moves}
        start={p.start}
        cur={p.cur}
        phone={p.phone}
      />
    </>
  );
}
