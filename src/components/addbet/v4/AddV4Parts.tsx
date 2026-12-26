// «Додати запис» v4: small presentational pieces.
import { knownLogo, useLogoVersion } from "@/components/journal/v4/teamLogos";
import { absoluteApiUrl, proxyLogoUrl, ownLogo } from "@/lib/logoProxy";
import { useState } from "react";
import { LogoImg } from "@/components/ui/logo-img";
import { initials, TONE_COLOR, type Check } from "./addV4Model";

/** Team logo: the match's own, then the admin one, then initials. */
export function Logo({
  src: given,
  name,
  game,
  size = 30,
  dark,
}: {
  src?: string | null;
  name: string;
  game?: string | null;
  size?: number;
  dark?: boolean;
}) {
  useLogoVersion();
  const src = ownLogo(name, given);
  const own = src
    ? src.startsWith("/") || src.startsWith("data:")
      ? absoluteApiUrl(src)
      : proxyLogoUrl(src, game || "CS2") || src
    : null;
  return (
    <span
      className={`mq4ad-lg${dark ? " is-dark" : ""}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
      aria-hidden="true"
    >
      <LogoImg urls={[own, knownLogo(name, game)]} fallback={initials(name)} />
    </span>
  );
}

export function Pair({
  a,
  b,
  game,
  size = 30,
}: {
  a: { name: string; logo?: string | null };
  b: { name: string; logo?: string | null };
  game?: string | null;
  size?: number;
}) {
  return (
    <span className="mq4ad-pair">
      <Logo src={a.logo} name={a.name} game={game} size={size} />
      {/* both logos on a light disc: a dark one hid dark logos */}
      <Logo src={b.logo} name={b.name} game={game} size={size} />
    </span>
  );
}

export function Checks({ list }: { list: Check[] }) {
  return (
    <span className="mq4ad-checks">
      {list.map((c, i) => (
        <span key={i} className="mq4ad-check">
          <i style={{ background: TONE_COLOR[c.tone] }} />
          <span>
            <b>{c.t}</b>
            <span>{c.s}</span>
          </span>
        </span>
      ))}
    </span>
  );
}

export const Ico = {
  check: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  ),
  plus: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  minus: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
    </svg>
  ),
  x: (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  ),
  trash: (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  ),
  pen: (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
    </svg>
  ),
  edit: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 20h4L19 9l-4-4L4 16v4z" />
    </svg>
  ),
  chev: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  ),
  down: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  ),
  arrow: (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 17L17 7M9 7h8v8" />
    </svg>
  ),
  target: (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.5" />
    </svg>
  ),
  star: (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
    </svg>
  ),
  send: (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 4L3 11l6 2.5L11.5 20 21 4zM9 13.5l5-4" />
    </svg>
  ),
  gauge: (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4.5 16.5a8 8 0 1 1 15 0" />
      <path d="M12 16l3.5-4.5" />
      <circle cx="12" cy="16" r="1.2" fill="currentColor" />
    </svg>
  ),
  cal: (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M8 3v4M16 3v4M4 10h16" />
    </svg>
  ),
  wallet: (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 7h14a2 2 0 012 2v9a2 2 0 01-2 2H4zM4 7l11-3v3M16 13.5h.01" />
    </svg>
  ),
  pulse: (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 12h4l2-5 4 10 2-5h6" />
    </svg>
  ),
  book: (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11" />
    </svg>
  ),
  search: (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4 4" />
    </svg>
  ),
  info: (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 11v6M12 7h.01" />
    </svg>
  ),
};

/** «Перевірки пройдено · деталі»: opens and closes smoothly, the arrow turns. */
export function ChecksFold({
  tone,
  label,
  list,
}: {
  tone: "ok" | "warn" | "bad";
  label: string;
  list: Check[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`mq4ad-pchk is-${tone}${open ? " is-open" : ""}`}>
      <button
        type="button"
        className="mq4ad-pchk-s"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <i aria-hidden="true">{tone === "ok" ? Ico.check : "!"}</i>
        {label} · {open ? "сховати" : "деталі"}
        <svg
          className="mq4ad-pchk-ar"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 5v14M6 13l6 6 6-6" />
        </svg>
      </button>
      <div className="mq4ad-pchk-b" inert={!open || undefined}>
        <div>
          <Checks list={list} />
        </div>
      </div>
    </div>
  );
}
