// Цілі v4 — дрібні частини: іконки, кільце, графік прогресії, рубежі, ілюстрація.
import { useState, type CSSProperties, type ReactNode } from "react";
import type { GoalType } from "@/hooks/useGoals";
import {
  ladderLevels,
  money,
  num,
  odds,
  type Cur,
  type LadderBar,
  type LadderVm,
  type Milestone,
} from "./goalsModel";

const P: Record<string, ReactNode> = {
  amount: (
    <path d="M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6.5 12h.01M17.5 12h.01" />
  ),
  roi: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  winrate: (
    <path d="M19 5 5 19M7.5 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM16.5 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z" />
  ),
  ladder: <path d="M4 20h4v-4h4v-4h4V8h4V4" />,
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  down: <path d="m6 9 6 6 6-6" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
};

export function Ico({
  n,
  s = 16,
  w = 1.8,
}: {
  n: string;
  s?: number;
  w?: number;
}) {
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={w}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {P[n]}
    </svg>
  );
}
export const TypeIco = ({ t, s = 16 }: { t: GoalType; s?: number }) => (
  <Ico n={t} s={s} />
);

/** Round progress: a conic ring with the label inside. */
function track(color: string, dark?: boolean) {
  return /^#[0-9a-f]{6}$/i.test(color)
    ? `${color}${dark ? "47" : "40"}`
    : dark
      ? "#ffffff1f"
      : "#d7dce4";
}

export function Ring({
  p,
  label,
  color,
  aria,
  dark,
  red,
}: {
  p: number;
  label: string;
  color: string;
  aria: string;
  dark?: boolean;
  red?: boolean;
}) {
  // the same look as the win ring in the public profile: a faded track in the
  // goal's colour, a round-capped arc, the share big and «5 із 17» under it
  const q = Math.max(0, Math.min(p, 1));
  const R = 44;
  const C = 2 * Math.PI * R;
  const frac = /^(\d+)\s*\/\s*(\d+)$/.exec(label.trim());
  const big = frac ? `${Math.round(q * 100)}%` : label;
  const small = frac ? `${frac[1]} із ${frac[2]}` : null;
  return (
    <span
      className={`mq4g-ring${dark ? " is-dark" : ""}`}
      role="img"
      aria-label={aria}
    >
      <svg viewBox="0 0 104 104" aria-hidden="true">
        <circle
          cx="52"
          cy="52"
          r={R}
          fill="none"
          stroke={track(color, dark)}
          strokeWidth="10"
        />
        {q > 0 && (
          <circle
            className="mq4g-ring-arc"
            cx="52"
            cy="52"
            r={R}
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${Math.max(0.001, q * C)} ${C}`}
          />
        )}
      </svg>
      <span
        className="mq4g-ring-t"
        style={red ? { color: "#c23a26" } : undefined}
      >
        <b>{big}</b>
        {small && <small>{small}</small>}
      </span>
    </span>
  );
}

/* ── Ladder chart ── */
const HATCH =
  "repeating-linear-gradient(115deg,#ffffff38 0 3px,#ffffff17 3px 6px)";

export function LadderChart({ l, phone }: { l: LadderVm; phone?: boolean }) {
  const [sel, setSel] = useState<number | null>(null);
  const uah = (n: number) => money(n, l.cur);
  const N = l.bars.length;
  const dense = N > 16;
  /** Too many steps for every number: show each k-th one. */
  const every = N > 30 ? 5 : 1;
  const tip = (b: LadderBar) =>
    `${b.state === "plan" ? "≈" : ""}${uah(b.to)}${b.mark && b.mark !== "★" ? ` · ${b.mark}` : ""}`;
  const info = sel != null ? l.bars[sel - 1] : null;
  const curI = l.bars.findIndex((b) => b.state === "cur");
  // one label at a time: a picked step shows its own, the current one steps aside
  const labelI = sel != null ? sel - 1 : curI;
  /** Bars right next to the shown label hide their ×N marks so they don't collide. */
  const nearMe = (i: number) =>
    labelI >= 0 && Math.abs(i - labelI) <= (phone ? 3 : dense ? 2 : 1);
  /** the step label near the finish would cover the flag; the sum is under the chart. */
  const nearEnd = labelI >= 0 && (N - 1 - labelI) / N < 0.25;
  return (
    <>
      <div className={`mq4g-cbox${phone ? " is-phone" : ""}`}>
        <div
          className={`mq4g-chart${phone ? " is-phone" : ""}`}
          role="group"
          aria-label="Кроки прогресії — натисніть сходинку"
        >
          {ladderLevels(l.bars).map((v) => (
            <span
              key={v.value}
              className="mq4g-lvl"
              aria-hidden="true"
              style={{
                bottom: `calc(30px + (100% - ${phone ? 64 : 80}px) * ${v.at.toFixed(3)})`,
              }}
            >
              <em>{uah(v.value)}</em>
            </span>
          ))}
          {l.bars.map((b, i) => {
            const on = sel === b.n;
            const style: CSSProperties = {
              left: `${((i * 100) / N).toFixed(2)}%`,
              width: `${((100 / N) * (dense ? 0.8 : 0.9)).toFixed(2)}%`,
              height: `calc(30px + (100% - ${phone ? 64 : 80}px) * ${(N > 1 ? i / (N - 1) : 1).toFixed(3)})`,
              background:
                b.state === "done"
                  ? "#00a045"
                  : b.state === "cur"
                    ? "#3a3f4b"
                    : HATCH,
              animationDelay: `${(i * 0.04).toFixed(2)}s`,
            };
            return (
              <button
                key={b.n}
                type="button"
                className={`mq4g-bar is-${b.state}${on ? " is-sel" : ""}`}
                style={style}
                aria-pressed={on}
                aria-label={`Крок ${b.n}, ${uah(b.from)}${b.over ? ", коефіцієнт вищий за ціль" : ""}`}
                onClick={() => setSel(on ? null : b.n)}
              >
                <span className="mq4g-bar-top" />
                {b.over && (
                  <span
                    className="mq4g-bar-over"
                    title="Коефіцієнт вищий за ціль"
                  >
                    !
                  </span>
                )}
                {(b.n % every === 0 || b.n === 1 || b.state === "cur") && (
                  <span className={`mq4g-bar-n${dense ? " is-sm" : ""}`}>
                    {b.n}
                  </span>
                )}
                {on && b.state !== "cur" && (
                  <span
                    className={`mq4g-bar-tip is-${b.state}${i < 2 ? " is-l" : i > N - 3 ? " is-r" : ""}`}
                  >
                    {tip(b)}
                  </span>
                )}
                {!on &&
                  b.mark &&
                  b.mark !== "★" &&
                  b.state !== "cur" &&
                  !nearMe(i) && (
                    <span className={`mq4g-bar-ms is-${b.state}`}>
                      {b.mark}
                    </span>
                  )}
                {i === N - 1 && !on && b.state !== "cur" && !nearEnd && (
                  // the target sits on the last bar, not floating above the chart
                  <span className="mq4g-flag">⚑ {uah(l.target)}</span>
                )}
                {i === curI && labelI === curI && (
                  <>
                    <span
                      className={`mq4g-here${(i + 0.4) / N < 0.18 ? " is-l" : (i + 0.4) / N > 0.82 ? " is-r" : ""}`}
                    >
                      Крок {b.n} · {uah(b.from)}
                    </span>
                    <span className="mq4g-here-a" />
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {info && (
        <span className="mq4g-binfo" aria-live="polite">
          <b>
            Крок {info.n} ·{" "}
            {info.state === "done"
              ? `виграно${info.odds ? ` з коеф. ${odds(info.odds)}` : ""}${info.over ? " · ! вище цілі" : ""}`
              : info.state === "cur"
                ? "зараз"
                : "план"}
          </b>
          <span>
            {info.state === "plan" ? "≈" : ""}
            {uah(info.from)} → {info.state === "plan" ? "≈" : ""}
            {uah(info.to)}
          </span>
        </span>
      )}
    </>
  );
}

export function MilestoneTile({
  m,
  phone,
  cur = "₴",
}: {
  m: Milestone;
  phone?: boolean;
  cur?: Cur;
}) {
  return (
    <span
      className={`mq4g-ms${m.next ? " is-next" : ""}${m.reached ? " is-done" : ""}${phone ? " is-phone" : ""}`}
    >
      <span className="mq4g-ms-h">
        {m.target ? "★ Ціль" : `${m.reached ? "✓" : "◇"} Рубіж ${m.label}`}
        {m.next && !m.target && (phone ? <em>наступний</em> : " · наступний")}
      </span>
      <b>{money(m.value, cur)}</b>
      <span className="mq4g-cap">
        {m.reached ? "пройдено · " : ""}після кроку {m.step}
      </span>
    </span>
  );
}

/** «Як рахуємо» — the chance box under the ladder. */
export function ChanceText({ l }: { l: LadderVm }) {
  const lose = l.strict
    ? "Решта закінчується після першого програшу."
    : "У м’якому режимі після програшу прогресія починається знову зі старту.";
  return (
    <>
      <span>
        {lose}
        {l.chanceNext != null && l.nextMs && (
          <>
            {" "}
            До рубежу {l.nextMs.label} шанс{" "}
            <b className="mq4g-gold">{Math.round(l.chanceNext * 100)}%</b>.
          </>
        )}
      </span>
      <span className="mq4g-cap">
        {l.ownWr != null
          ? `Оцінка за вашими ${num(l.ownN)} записами на ${odds(l.min)}–${odds(l.max)}: виграно ${Math.round(l.ownWr * 100)}%.`
          : `Оцінка за коеф. ~${odds(l.estOdds)}. На ${odds(l.min)}–${odds(l.max)} у вас ${num(l.ownN)} ${l.ownN === 1 ? "запис" : l.ownN >= 2 && l.ownN <= 4 ? "записи" : "записів"} — замало для вашої статистики.`}
      </span>
    </>
  );
}

/** Empty-state art: the target, the steps and the example card. */
export function EmptyArt() {
  return (
    <div className="mq4g-ill" aria-hidden="true">
      <svg
        width="400"
        height="290"
        viewBox="0 0 400 290"
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
      >
        <defs>
          <pattern
            id="mq4g-h"
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(25)"
          >
            <rect width="7" height="7" fill="#3ddc84" />
            <rect width="3" height="7" fill="#2fc070" />
          </pattern>
          <radialGradient id="mq4g-g" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#3ddc84" stopOpacity=".35" />
            <stop offset="1" stopColor="#3ddc84" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle
          className="ilGlow"
          cx="318"
          cy="86"
          r="96"
          fill="url(#mq4g-g)"
        />
        <circle cx="318" cy="86" r="66" fill="#ffffff" />
        <circle cx="318" cy="86" r="52" fill="#1c212d" />
        <circle cx="318" cy="86" r="38" fill="#ffffff" />
        <circle cx="318" cy="86" r="24" fill="#3ddc84" />
        <circle cx="318" cy="86" r="10" fill="#ffffff" />
        <g className="ilArrow">
          <line
            x1="318"
            y1="86"
            x2="262"
            y2="30"
            stroke="#f3d58a"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M262 30 l-14 -2 l6 -6 z M262 30 l-2 -14 l-6 6 z"
            fill="#f3d58a"
          />
        </g>
        <circle cx="318" cy="86" r="4" fill="#111318" />
        <rect
          className="ilB3"
          x="126"
          y="172"
          width="46"
          height="102"
          rx="10"
          fill="url(#mq4g-h)"
        />
        <rect
          className="ilB2"
          x="72"
          y="204"
          width="46"
          height="70"
          rx="10"
          fill="url(#mq4g-h)"
        />
        <rect
          className="ilB1"
          x="18"
          y="232"
          width="46"
          height="42"
          rx="10"
          fill="url(#mq4g-h)"
        />
        <rect
          className="ilB4"
          x="180"
          y="140"
          width="46"
          height="134"
          rx="10"
          fill="#2a303c"
          stroke="#ffffff26"
          strokeDasharray="4 5"
        />
        <path
          className="ilPath"
          d="M41 222 C 90 190, 140 150, 203 128 S 270 104, 300 96"
          fill="none"
          stroke="#ffffff55"
          strokeWidth="2"
          strokeDasharray="3 6"
          strokeLinecap="round"
        />
        <line
          x1="203"
          y1="140"
          x2="203"
          y2="104"
          stroke="#ffffff"
          strokeWidth="2"
        />
        <path
          className="ilFlag"
          d="M203 104 h22 l-6 7 l6 7 h-22 z"
          fill="#ff8a7a"
        />
      </svg>
      <span className="ilT ilT1">×2</span>
      <span className="ilT ilT2">×10</span>
      <span className="ilT ilT3">ви тут</span>
      <div className="ilCard">
        <span className="ilCard-h">
          <span>Банк 100 000 ₴</span>
          <em>приклад</em>
        </span>
        <b>64 300 ₴</b>
        <span className="ilCard-bar">
          <span />
        </span>
        <span className="ilCard-f">↗ дійдете ~26 листоп.</span>
      </div>
    </div>
  );
}
