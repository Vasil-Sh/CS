import { useState, type ReactNode } from "react";
import { apiUrl } from "@/lib/apiClient";
import type { ChannelMoney } from "./useTelegramV4";
import {
  initials,
  pct,
  RELIABILITY_LABEL,
  reliability,
  toneOf,
  TRUST_LABEL,
  words,
  type SetStats,
  type Trust,
} from "./tgModel";

export const C = {
  green: "#3ddc84",
  red: "#ff8a7a",
  yellow: "#f3d58a",
  muted: "#8f95a3",
  soft: "#aab0bd",
};
export const roiColor = (v: number | null, dim = C.soft) =>
  v == null ? dim : v > 0 ? C.green : v < 0 ? C.red : dim;

const icons: Record<string, ReactNode> = {
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  ext: (
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  ),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  chev: <path d="m9 6 6 6-6 6" />,
  down: <path d="m6 9 6 6 6-6" />,
  plane: <path d="M21 4 3 11l6 2 2 6 3-4 5 4 2-15ZM9 13l8-6" />,
  warn: (
    <>
      <path d="M12 4 2.5 20h19L12 4Z" />
      <path d="M12 10v4M12 17h.01" />
    </>
  ),
  star: (
    <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
  ),
  check: <path d="m5 12 5 5 9-10" />,
  pen: <path d="M4 20h4L19 9l-4-4L4 16v4ZM14 6l4 4" />,
  ticket: (
    <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4V8ZM14 6v12" />
  ),
};
export function Ico({
  n,
  s = 16,
}: {
  n: keyof typeof icons | string;
  s?: number;
}) {
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[n]}
    </svg>
  );
}

/** Initials on the group's tone; the channel photo fades in over them. */
export function GroupAvatar({
  name,
  handle,
  size = 40,
  ring,
}: {
  name: string;
  handle?: string;
  size?: number;
  ring?: string;
}) {
  const [ok, setOk] = useState(false);
  const [failed, setFailed] = useState(false);
  const bg = toneOf(name);
  return (
    <span
      className="mq4t-av"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size * 0.3)),
        background: bg,
        color: bg === "#ff8a6a" || bg === "#3ddc84" ? "#111318" : "#fff",
        boxShadow: ring ? `0 0 0 2px ${ring}` : undefined,
      }}
      aria-hidden="true"
    >
      {initials(name)}
      {handle && !failed && (
        <img
          src={apiUrl(`/telegram-avatar/${handle}`)}
          alt=""
          loading="lazy"
          className={ok ? "is-on" : ""}
          onLoad={() => setOk(true)}
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}

export function TrustChip({ t, small }: { t: Trust | null; small?: boolean }) {
  if (!t) return null;
  return (
    <span className={`mq4t-trust is-${t}${small ? " is-sm" : ""}`}>
      {TRUST_LABEL[t]}
    </span>
  );
}

export function RelChip({
  settled,
  dark,
}: {
  settled: number;
  dark?: boolean;
}) {
  const r = reliability(settled);
  return (
    <span className={`mq4t-rel is-${r}${dark ? " is-dark" : ""}`}>
      {RELIABILITY_LABEL[r]}
    </span>
  );
}

/** Last five records: green win, red loss, yellow pending, grey empty. */
export function Last5({
  last,
  small,
  dark,
}: {
  last: ("W" | "L" | "P")[];
  small?: boolean;
  dark?: boolean;
}) {
  const cells = [...last, ...Array(5).fill(null)].slice(0, 5);
  return (
    <span
      className={`mq4t-last${small ? " is-sm" : ""}${dark ? " is-dark" : ""}`}
      aria-label={`Останні 5: ${last.map((r) => (r === "W" ? "виграш" : r === "L" ? "програш" : "очікує")).join(", ") || "немає"}`}
    >
      {cells.map((r, i) => (
        <i key={i} className={r ? `is-${r}` : ""} />
      ))}
    </span>
  );
}

/** Cumulative ROI as a thin line (Канали загалом · Ваш вибір · Власний аналіз). */
export function Spark({ curve, color }: { curve: number[]; color: string }) {
  const pts = curve.length > 1 ? curve : [0, ...(curve.length ? curve : [0])];
  const lo = Math.min(0, ...pts);
  const hi = Math.max(0, ...pts);
  const span = hi - lo || 1;
  const d = pts
    .map((v, i) => {
      const x = (i / (pts.length - 1)) * 100;
      const y = 30 - ((v - lo) / span) * 26 - 2;
      return `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
  const zero = 30 - ((0 - lo) / span) * 26 - 2;
  return (
    <svg
      className="mq4t-spark"
      viewBox="0 0 100 30"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <line
        x1="0"
        x2="100"
        y1={zero}
        y2={zero}
        stroke="#ffffff1f"
        strokeDasharray="2 3"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Ten segments out of 50 settled records — how far the number is from «надійно». */
export function Segs({ settled, dim }: { settled: number; dim?: boolean }) {
  const on = Math.min(10, Math.ceil(settled / 5));
  const solid = settled >= 50;
  return (
    <span className="mq4t-segs" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => (
        <i
          key={i}
          style={
            i < on
              ? {
                  background: solid ? C.green : C.muted,
                  opacity: dim ? 0.6 : 1,
                }
              : undefined
          }
        />
      ))}
    </span>
  );
}

/** Bar from the middle: right green for profit, left red for loss (±100 %). */
export function HalfBar({ roi }: { roi: number | null }) {
  const w = roi == null ? 0 : Math.min(50, Math.abs(roi) / 2);
  return (
    <span className="mq4t-half" aria-hidden="true">
      {w > 0 && (
        <span
          className={roi! > 0 ? "is-up" : "is-down"}
          style={{ width: `${Math.max(w, 0.5)}%` }}
        />
      )}
      <i />
    </span>
  );
}

export const roiText = (s: SetStats) => (s.settled ? pct(s.roi) : "—");

const usdFmt = new Intl.NumberFormat("uk-UA", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export const usd = (v: number, signed = false) =>
  `${signed && v > 0 ? "+" : v < 0 ? "−" : ""}${usdFmt.format(Math.abs(v))} $`;
export const usdShort = (v: number) =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.round(Math.abs(v)).toLocaleString("uk-UA")} $`;

const bw = (n: number) => words(n, "ставка", "ставки", "ставок");

/** «Гроші каналу за квитками» — the same numbers as in the admin panel. */
export function ChannelMoneyCard({
  m,
  tips,
  compact,
}: {
  m: ChannelMoney;
  tips?: number;
  compact?: boolean;
}) {
  const noSum = tips != null ? Math.max(0, tips - m.bets - m.openBets) : 0;
  const settledNoSum = (tips ?? 0) > 0 ? noSum : 0;
  return (
    <div className={`mq4t-money${compact ? " is-compact" : ""}`}>
      <span className="mq4t-money-h">
        <span className="mq4t-cap is-soft">Гроші каналу за квитками</span>
        <b style={{ color: roiColor(m.profit) }}>{usd(m.profit, true)}</b>
      </span>
      <div className="mq4t-money-k">
        <span>
          <em>Поставив</em>
          <b>{usd(m.staked)}</b>
          <i>
            {m.bets} {bw(m.bets)}
            {settledNoSum ? ` · ${settledNoSum} без суми` : ""}
          </i>
        </span>
        <span className="is-g">
          <em>Виграв</em>
          <b>{usd(m.won, true)}</b>
          <i>
            {m.wins} {bw(m.wins)}
          </i>
        </span>
        <span className="is-r">
          <em>Програв</em>
          <b>{usd(-Math.abs(m.lost))}</b>
          <i>
            {m.losses} {bw(m.losses)}
          </i>
        </span>
      </div>
      <span className="mq4t-money-f">
        {m.roi != null && (
          <span>
            Окупність грошей{" "}
            <b style={{ color: roiColor(m.roi) }}>
              {m.roi > 0 ? "+" : m.roi < 0 ? "−" : ""}
              {Math.abs(m.roi)}%
            </b>{" "}
            — прибуток на кожні 100 поставлених
          </span>
        )}
        {m.openBets > 0 && (
          <span>
            Ще в грі: {usd(m.open)} · {m.openBets} {bw(m.openBets)}
          </span>
        )}
        {m.weekBets > 0 && (
          <span>
            За 7 днів:{" "}
            <b style={{ color: roiColor(m.week) }}>{usd(m.week, true)}</b> ·{" "}
            {m.weekBets} {bw(m.weekBets)}
          </span>
        )}
      </span>
    </div>
  );
}
