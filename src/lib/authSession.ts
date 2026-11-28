// ═══════════════════════════════════════════
// Login helpers: «Запам'ятати мене», expired session,
// and the local pause after too many failed attempts.
// ═══════════════════════════════════════════

const SESSION_ONLY = "mqSessionOnly"; // localStorage: "1" when «Запам'ятати мене» was off
const SESSION_ALIVE = "mqSessionAlive"; // sessionStorage: set for the life of the tab
const EXPIRED = "mqSessionExpired"; // sessionStorage: path to return to after a lost session
const FAILS = "mqLoginFails"; // localStorage: { n, until }

export const MAX_ATTEMPTS = 5;
export const LOCK_MS = 10 * 60 * 1000;

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/* ── «Запам'ятати мене» ── */

export function rememberSession(remember: boolean): void {
  safe(() => {
    if (remember) localStorage.removeItem(SESSION_ONLY);
    else localStorage.setItem(SESSION_ONLY, "1");
    sessionStorage.setItem(SESSION_ALIVE, "1");
  }, undefined);
}

/** True when the stored token belongs to a session-only login whose browser session has ended. */
export function isSessionOnlyLeftover(): boolean {
  return safe(
    () =>
      localStorage.getItem(SESSION_ONLY) === "1" &&
      sessionStorage.getItem(SESSION_ALIVE) !== "1",
    false,
  );
}

export function clearSessionOnly(): void {
  safe(() => localStorage.removeItem(SESSION_ONLY), undefined);
}

/* ── Expired session ── */

export function markSessionExpired(path?: string): void {
  const where =
    path ??
    (typeof window !== "undefined"
      ? window.location.pathname
      : "/app/analytics");
  if (!where.startsWith("/app")) return;
  safe(() => sessionStorage.setItem(EXPIRED, where), undefined);
}

/** Reads and clears the «session expired» note. Returns the path to return to, or null. */
export function takeSessionExpired(): string | null {
  return safe(() => {
    const v = sessionStorage.getItem(EXPIRED);
    if (v) sessionStorage.removeItem(EXPIRED);
    return v;
  }, null);
}

const SECTION_NAMES: [string, string][] = [
  ["/app/my-bets", "Журнал"],
  ["/app/analytics", "Аналітика"],
  ["/app/matches", "Матчі"],
  ["/app/goals", "Цілі"],
  ["/app/strategy", "Стратегії"],
  ["/app/risky-teams", "Ризики"],
  ["/app/telegram", "Telegram"],
  ["/app/profile", "Профіль"],
];

export function sectionName(path: string): string | null {
  const hit = SECTION_NAMES.find(([p]) => path.startsWith(p));
  return hit ? hit[1] : null;
}

/* ── Failed attempts ── */

interface Fails {
  n: number;
  until: number;
}

export function readFails(now = Date.now()): Fails {
  const f = safe<Fails>(
    () =>
      JSON.parse(localStorage.getItem(FAILS) || "null") || { n: 0, until: 0 },
    { n: 0, until: 0 },
  );
  if (f.until && f.until <= now) return { n: 0, until: 0 };
  return f;
}

function writeFails(f: Fails): void {
  safe(() => localStorage.setItem(FAILS, JSON.stringify(f)), undefined);
}

/** Records a failed attempt; starts the pause on the fifth. */
export function addFail(now = Date.now()): Fails {
  const f = readFails(now);
  const n = f.n + 1;
  const next = { n, until: n >= MAX_ATTEMPTS ? now + LOCK_MS : 0 };
  writeFails(next);
  return next;
}

export function lockFor(ms: number, now = Date.now()): Fails {
  const next = { n: MAX_ATTEMPTS, until: now + ms };
  writeFails(next);
  return next;
}

export function resetFails(): void {
  safe(() => localStorage.removeItem(FAILS), undefined);
}

export function formatLeft(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function attemptsWord(n: number): string {
  if (n === 1) return "1 спроба";
  if (n >= 2 && n <= 4) return `${n} спроби`;
  return `${n} спроб`;
}
