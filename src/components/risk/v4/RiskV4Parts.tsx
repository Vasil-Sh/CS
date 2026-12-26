import { useState } from "react";
import { proxyLogoUrl, ownLogo } from "@/lib/logoProxy";
import {
  LEVEL,
  dayMonth,
  initials,
  type Level,
  type RiskStatus,
  type Team,
} from "./riskModel";

export function TeamAv({
  team,
  size = 34,
  dark,
}: {
  team: Team;
  size?: number;
  dark?: boolean;
}) {
  const [st, setSt] = useState<"wait" | "ok" | "no">("wait");
  const src = proxyLogoUrl(ownLogo(team.name, team.logo), team.game);
  return (
    <span
      className={`mq4r-av${dark ? " is-dark" : ""}${st === "ok" ? " has-logo" : ""}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.34)),
      }}
      aria-hidden="true"
    >
      {st !== "ok" && initials(team.name)}
      {src && st !== "no" && (
        <img
          src={src}
          alt=""
          loading="lazy"
          onLoad={(e) => setSt(e.currentTarget.naturalWidth > 1 ? "ok" : "no")}
          onError={() => setSt("no")}
          style={st === "ok" ? undefined : { opacity: 0 }}
        />
      )}
    </span>
  );
}

/** Coloured status label: «● Не ставити». */
/** The colour darkened until it reads as text on white (contrast 5.5 : 1). */
export function inkOf(hex: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#171a21";
  const rgb = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  const lin = (v: number) =>
    v <= 10.3 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4;
  for (let k = 1; k > 0.1; k -= 0.05) {
    const [r, g, b] = rgb.map((v) => Math.round(v * k));
    const l = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    if (1.05 / (l + 0.05) >= 5.5) return `rgb(${r}, ${g}, ${b})`;
  }
  return "#171a21";
}

export function StatusChip({
  s,
  dark,
  big,
  light,
}: {
  s: RiskStatus;
  dark?: boolean;
  /** on white: the same hue, dark enough to read */
  light?: boolean;
  big?: boolean;
}) {
  return (
    <span
      className={`mq4r-dl${dark ? " is-dark" : ""}${big ? " is-big" : ""}`}
      style={
        light
          ? { background: `${s.color}2e`, color: inkOf(s.color) }
          : dark
            ? { background: `${s.color}26`, color: s.color }
            : undefined
      }
    >
      <i style={{ background: s.color }} />
      {s.name}
    </span>
  );
}

export function LevelChip({ level, dark }: { level: Level; dark?: boolean }) {
  return (
    <span className={`mq4r-lvl is-${level}${dark ? " is-dark" : ""}`}>
      {LEVEL[level].chip}
    </span>
  );
}

export function ExpChip({ until }: { until: string }) {
  return (
    <span className="mq4r-exp" title="Статус тимчасовий">
      ⏱ до {dayMonth(until)}
    </span>
  );
}

const icons: Record<string, React.ReactNode> = {
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  chev: <path d="m9 6 6 6-6 6" />,
  down: <path d="m6 9 6 6 6-6" />,
  up: <path d="m6 15 6-6 6 6" />,
  pen: (
    <path d="M4 20h4L19.2 8.8a2 2 0 0 0 0-2.8L18 4.8a2 2 0 0 0-2.8 0L4 16v4ZM13.5 6.5l4 4" />
  ),
  trash: (
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" />
    </>
  ),
  sheet: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M4 9h16M4 15h16M10 3v18" />
    </>
  ),
  dl: <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />,
  grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  list: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </>
  ),
  flag: <path d="M5 21V4h11l-2 4 2 4H5" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  left: <path d="m15 6-6 6 6 6" />,
};
export function Ico({ n, s = 16 }: { n: string; s?: number }) {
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

export const profitCls = (v: number) => (v > 0 ? "is-g" : v < 0 ? "is-r" : "");
