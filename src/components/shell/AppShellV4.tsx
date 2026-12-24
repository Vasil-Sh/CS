import { UserName } from "./UserName";
// ═══════════════════════════════════════════
// App shell v4 — top pill navigation on the web, bottom bar on phones
// (макет: «Профіль v4 · Main» хедер, «Меню акаунта і вихід», «Мобільна · меню відкрите»)
// ═══════════════════════════════════════════

import { journalProfit } from "@/components/mybets/journalModel";
import { IqMark } from "@/components/brand/IqMark";
import UserAvatar from "@/components/UserAvatar";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { activeCur, isPro } from "./account";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import { FeedbackDialog, openFeedback } from "./FeedbackDialog";
import { useTheme } from "@/hooks/useTheme";
import { useDocumentBackground } from "@/hooks/useDocumentBackground";
import { getLang, onLangChange, type Lang } from "@/lib/i18n";
import { useData } from "@/contexts/DataContext";
// Page styles that every app screen used to get through the old shell.
import "@/pages/Profile.css";
import "@/pages/ProfileLanding.css";
import "./AppShellV4.css";

export const SUPPORT_TG = "https://t.me/cs2beet";

type Key = "mt" | "jr" | "an" | "st" | "gl" | "rt" | "tg" | "pf";

const L: Record<Lang, Record<string, string>> = {
  uk: {
    mt: "Матчі",
    jr: "Журнал",
    an: "Аналітика",
    st: "Стратегії",
    gl: "Цілі",
    rt: "Ризики",
    tg: "Telegram",
    pf: "Профіль",
    menu: "Меню",
    close: "Закрити",
    add: "Додати запис",
    main: "Основна навігація",
    bottom: "Нижня навігація",
    sections: "Розділи",
    account: "Акаунт",
    myProfile: "Мій профіль",
    publicPage: "Публічна сторінка",
    publicProfile: "Публічний профіль",
    backup: "Бекап і відновлення",
    settings: "Мова й курс",
    write: "Написати нам у Telegram",
    help: "Допомога та підтримка",
    logout: "Вийти з акаунта",
    bank: "Банк",
    today: "Сьогодні",
  },
  en: {
    mt: "Matches",
    jr: "Journal",
    an: "Analytics",
    st: "Strategies",
    gl: "Goals",
    rt: "Risks",
    tg: "Telegram",
    pf: "Profile",
    menu: "Menu",
    close: "Close",
    add: "Add record",
    main: "Main navigation",
    bottom: "Bottom navigation",
    sections: "Sections",
    account: "Account",
    myProfile: "My profile",
    publicPage: "Public page",
    publicProfile: "Public profile",
    backup: "Backup & restore",
    settings: "Language & rate",
    write: "Message us on Telegram",
    help: "Help & support",
    logout: "Log out",
    bank: "Bank",
    today: "Today",
  },
};

const NAV: {
  k: Key;
  href: string;
  match: (path: string, search: string) => boolean;
}[] = [
  { k: "mt", href: "/app/matches", match: (p) => p.startsWith("/app/matches") },
  {
    k: "jr",
    href: "/app/my-bets?tab=records",
    // the add form lives on the same route: only the journal tab is «Журнал»
    match: (p, s) =>
      p.startsWith("/app/my-bets") &&
      /[?&](tab=records|goalId=|strategy=)/.test(s),
  },
  {
    k: "an",
    href: "/app/analytics",
    match: (p) => p.startsWith("/app/analytics"),
  },
  {
    k: "st",
    href: "/app/strategy",
    match: (p) => p.startsWith("/app/strategy"),
  },
  { k: "gl", href: "/app/goals", match: (p) => p.startsWith("/app/goals") },
  {
    k: "rt",
    href: "/app/risky-teams",
    match: (p) => p.startsWith("/app/risky-teams"),
  },
  {
    k: "tg",
    href: "/app/telegram",
    match: (p) => p.startsWith("/app/telegram"),
  },
  { k: "pf", href: "/app/profile", match: (p) => p.startsWith("/app/profile") },
];
const DEFAULT_BAR: Key[] = ["mt", "jr", "an", "pf"];
/** Порядок розділів у боковому меню (макет «Мобільна · меню»). */
const PANEL: Key[] = ["mt", "jr", "an", "gl", "st", "rt", "tg"];
/** Нижня панель: 4 розділи з Профіль → Налаштування → «Нижня панель» (меню — вгорі). */
function readBar(username: string): Key[] {
  try {
    const raw = localStorage.getItem(`user_${username}_profile_prefs`);
    const bar = raw ? (JSON.parse(raw) as { navBar?: string[] }).navBar : null;
    const keys = NAV.map((n) => n.k as string);
    if (!bar || !bar.every((k) => keys.includes(k))) return DEFAULT_BAR;
    if (bar.length === 4) return bar as Key[];
    if (bar.length === 3) {
      // older 3-item choice: add one more section
      const extra = DEFAULT_BAR.find((k) => !bar.includes(k))!;
      return [...(bar as Key[]).slice(0, 1), extra, ...(bar as Key[]).slice(1)];
    }
    return DEFAULT_BAR;
  } catch {
    return DEFAULT_BAR;
  }
}
/** Screens already on the dark v4 look: the shell shares their background. */
const DARK_V4 = [
  "/app/profile",
  "/app/telegram",
  "/app/risky-teams",
  "/app/goals",
  "/app/strategy",
  "/app/analytics",
  "/app/matches",
  "/app/my-bets",
];

const ICON: Record<
  | Key
  | "menu"
  | "close"
  | "plus"
  | "tgPlane"
  | "chev"
  | "out"
  | "eye"
  | "help"
  | "fb"
  | "door",
  ReactNode
> = {
  mt: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </>
  ),
  jr: (
    <>
      <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" />
      <path d="M9 9h6M9 13h6" />
    </>
  ),
  an: (
    <>
      <path d="M4 19h16" />
      <rect x="6" y="11" width="3" height="6" rx="1" />
      <rect x="11" y="7" width="3" height="10" rx="1" />
      <rect x="16" y="13" width="3" height="4" rx="1" />
    </>
  ),
  st: (
    <>
      <path d="M4 19h16M6 15l4-4 3 3 5-6" />
      <circle cx="18" cy="8" r="2" />
    </>
  ),
  gl: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  rt: (
    <>
      <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
      <path d="M12 8v5M12 16h.01" />
    </>
  ),
  tg: (
    <>
      <path d="m22 2-7 20-4-9-9-4z" />
      <path d="M22 2 11 13" />
    </>
  ),
  pf: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  tgPlane: (
    <>
      <path d="m22 2-7 20-4-9-9-4z" />
      <path d="M22 2 11 13" />
    </>
  ),
  chev: <path d="m6 9 6 6 6-6" />,
  out: <path d="M7 17 17 7M8 7h9v9" />,
  eye: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h.01" />
    </>
  ),
  fb: (
    <>
      <path d="m8 2 1.9 1.9M16 2l-1.9 1.9" />
      <path d="M9 7.1V6a3 3 0 0 1 6 0v1.1" />
      <path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6Z" />
      <path d="M12 20v-9M6.5 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4" />
    </>
  ),
  door: (
    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l-5-5 5-5M5 12h12" />
  ),
};

export function ShellIcon({
  k,
  size = 18,
}: {
  k: keyof typeof ICON;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICON[k]}
    </svg>
  );
}

function Brand() {
  return (
    <Link
      to="/app/matches"
      className="mq4s-brand"
      aria-label="MatchIQ — до матчів"
    >
      <span className="mq4s-brand-mark">
        <IqMark small />
      </span>
      <span>MatchIQ</span>
    </Link>
  );
}

const money = (v: number) =>
  `${v < 0 ? "−" : v > 0 ? "+" : ""}${new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 }).format(Math.abs(Math.round(v)))} ₴`;

export default function AppShellV4({
  username,
  onLogout,
  children,
}: {
  username: string;
  onLogout: () => void;
  children: ReactNode;
}) {
  useTheme();
  const [lang, setLang] = useState<Lang>(getLang);
  useEffect(() => onLangChange(setLang), []);
  const t = L[lang] || L.uk;
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { bets, bankroll } = useData();
  const dark =
    DARK_V4.some((p) => pathname.startsWith(p)) ||
    (pathname.startsWith("/app/my-bets") &&
      /[?&](tab=records|goalId=|strategy=)/.test(search));
  useDocumentBackground(dark ? "#070c18" : null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [BAR, setBar] = useState<Key[]>(() => readBar(username));
  useEffect(() => {
    const sync = () => setBar(readBar(username));
    sync();
    window.addEventListener("mq-prefs", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("mq-prefs", sync);
      window.removeEventListener("storage", sync);
    };
  }, [username]);
  const [accOpen, setAccOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const accRef = useRef<HTMLDivElement>(null);

  // Close menus on navigation.
  useEffect(() => {
    setMenuOpen(false);
    setAccOpen(false);
  }, [pathname, search]);

  // Account dropdown: click outside / Esc closes it.
  useEffect(() => {
    if (!accOpen) return;
    const onDown = (e: MouseEvent) => {
      if (accRef.current && !accRef.current.contains(e.target as Node))
        setAccOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setAccOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [accOpen]);

  const telegram = (() => {
    try {
      return localStorage.getItem("telegram") || "";
    } catch {
      return "";
    }
  })();
  const today = new Date().toISOString().slice(0, 10);
  // menu bank: ₴ or $ — the switch works only when there is a $ bank / $ records
  const hasUsd =
    (bankroll.usd?.initialBank || 0) > 0 ||
    (bankroll.usd?.currentBank || 0) !== 0 ||
    bets.some((b) => b.currency === "USD");
  // opens on the bank with more records lately; a tap on ₴/$ wins until reload
  const [bankCur, setBankCur] = useState<"UAH" | "USD" | null>(null);
  const active = useMemo(() => activeCur(bets), [bets]);
  const shownCur = hasUsd ? (bankCur ?? active) : "UAH";
  const todayProfit = useMemo(
    () =>
      bets
        .filter(
          (b) =>
            (shownCur === "USD"
              ? b.currency === "USD"
              : b.currency !== "USD") &&
            b.result !== "Pending" &&
            (b.date || "").slice(0, 10) === today,
        )
        .reduce(
          (s, b) =>
            s +
            (shownCur === "USD"
              ? (journalProfit(b) ?? 0)
              : Number(b.profit) || 0),
          0,
        ),
    [bets, today, shownCur],
  );
  const pending = bets.filter((b) => b.result === "Pending").length;
  const lastBackup = localStorage.getItem("matchiq_last_backup_date");
  const unsaved = lastBackup
    ? bets.filter(
        (b) => Date.parse(b.createdAt || b.date || "") > Date.parse(lastBackup),
      ).length
    : bets.length;
  const backupAgo = lastBackup
    ? (() => {
        const d = Math.floor(
          (Date.now() - Date.parse(lastBackup)) / 86_400_000,
        );
        return d <= 0 ? "сьогодні" : `${d} дн. тому`;
      })()
    : "немає";
  const rate = localStorage.getItem("matchiq_exchange_rate") || "44.6";
  const publicHref = `/user/${encodeURIComponent(username)}`;

  const accountItems = (
    <>
      <Link to="/app/profile" role="menuitem">
        {t.myProfile}
      </Link>
      <Link to={publicHref} role="menuitem" target="_blank" rel="noreferrer">
        {t.publicPage}
        <span className="mq4s-dim">
          <ShellIcon k="out" size={13} />
        </span>
      </Link>
      <Link to="/app/profile?tab=backup" role="menuitem">
        {t.backup}
        <span className="mq4s-dim">{backupAgo}</span>
      </Link>
      <Link to="/app/profile#settings" role="menuitem">
        {t.settings}
        <span className="mq4s-dim">
          {lang.toUpperCase() === "UK" ? "UA" : "EN"} · {rate.replace(".", ",")}
        </span>
      </Link>
    </>
  );

  // Позиція синьої смужки в нижній панелі: 0–1 — розділи, 2 — «+», 3–4 — решта.
  // «Додати запис» is the «+» in the middle of the bar
  const onAdd =
    pathname.startsWith("/app/my-bets") &&
    !NAV.find((x) => x.k === "jr")!.match(pathname, search);
  const barIndex = menuOpen
    ? -1
    : onAdd
      ? 2
      : (() => {
          const at = BAR.findIndex((k) =>
            NAV.find((x) => x.k === k)!.match(pathname, search),
          );
          return at < 0 ? -1 : at < 2 ? at : at + 1;
        })();
  // a screen that is not in the bottom bar is reached through the menu — mark the menu button
  const inMenu =
    pathname.startsWith("/app/") && !onAdd && barIndex < 0 && !menuOpen;
  // off: the indicator fades where it was, instead of sliding to the first tab
  const lastBar = useRef(0);
  if (barIndex >= 0) lastBar.current = barIndex;

  // phone keyboard open: the bottom bars would float up over the keyboard and leave
  // an empty strip — hide them while a text field has focus
  useEffect(() => {
    if (!window.matchMedia?.("(pointer: coarse)").matches) return;
    const typing = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      (el.isContentEditable ||
        el instanceof HTMLTextAreaElement ||
        (el instanceof HTMLInputElement &&
          !/^(checkbox|radio|button|submit|range|color|file)$/.test(el.type)));
    const root = document.documentElement;
    const on = (e: FocusEvent) => {
      if (typing(e.target)) root.setAttribute("data-kb", "");
    };
    const off = () => {
      // focus may move straight to the next field
      window.setTimeout(() => {
        if (!typing(document.activeElement)) root.removeAttribute("data-kb");
      }, 60);
    };
    document.addEventListener("focusin", on);
    document.addEventListener("focusout", off);
    return () => {
      document.removeEventListener("focusin", on);
      document.removeEventListener("focusout", off);
      root.removeAttribute("data-kb");
    };
  }, []);

  // phone header: clear at the top of the page, solid with a fade once scrolled
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [pathname]);

  return (
    <div className={`mq4s${dark ? " is-dark" : ""}`}>
      <header className={`mq4s-head${scrolled ? " is-scrolled" : ""}`}>
        <Brand />
        <div className="mq4s-center">
          <nav className="mq4s-pill" aria-label={t.main}>
            {NAV.map((n) => {
              const on = n.match(pathname, search);
              return (
                <Link
                  key={n.k}
                  to={n.href}
                  className={on ? "is-on" : ""}
                  aria-current={on ? "page" : undefined}
                >
                  <ShellIcon k={n.k} size={15} />
                  {t[n.k]}
                </Link>
              );
            })}
          </nav>
          <a
            className="mq4s-round mq4s-wide"
            href={SUPPORT_TG}
            target="_blank"
            rel="noreferrer"
            aria-label={t.write}
            title={t.write}
          >
            <ShellIcon k="tgPlane" size={15} />
          </a>
          <button
            type="button"
            className="mq4s-round mq4s-fb"
            aria-label="Повідомити про проблему"
            title="Знайшли баг чи маєте ідею? Напишіть нам"
            onClick={() => openFeedback("problem")}
          >
            <ShellIcon k="fb" size={16} />
          </button>
        </div>
        <div className="mq4s-right" ref={accRef}>
          <button
            type="button"
            className={`mq4s-round mq4s-burger${inMenu ? " is-here" : ""}`}
            aria-label={t.menu}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <ShellIcon k="menu" size={16} />
          </button>
          <button
            type="button"
            className={`mq4s-acc${accOpen ? " is-open" : ""}`}
            aria-haspopup="menu"
            aria-expanded={accOpen}
            aria-label="Меню облікового запису"
            onClick={() => setAccOpen((v) => !v)}
          >
            <UserAvatar
              username={username}
              telegram={telegram}
              className="mq4s-ava"
            />
            <span className="mq4s-acc-name">
              <UserName username={username} />
            </span>
            <ShellIcon k="chev" size={12} />
          </button>
          {accOpen && (
            <div className="mq4s-drop" role="menu">
              <div className="mq4s-drop-user">
                <UserAvatar
                  username={username}
                  telegram={telegram}
                  className="mq4s-ava is-dark"
                />
                <span>
                  <b>
                    <UserName username={username} />
                  </b>
                  <span className="mq4s-dim">
                    matchiq · /user/
                    <UserName username={username} at={false} />
                  </span>
                </span>
              </div>
              {accountItems}
              <hr />
              <a
                href={SUPPORT_TG}
                target="_blank"
                rel="noreferrer"
                role="menuitem"
              >
                {t.write}
                <span className="mq4s-dim">
                  <ShellIcon k="out" size={13} />
                </span>
              </a>
              <hr />
              <button
                type="button"
                role="menuitem"
                className="is-red"
                onClick={() => {
                  setAccOpen(false);
                  setLogoutOpen(true);
                }}
              >
                {t.logout}
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mq4s-main">{children}</main>

      {/* Phones: bottom bar */}
      <nav
        className="mq4s-bar"
        aria-label={t.bottom}
        style={{ ["--i" as string]: barIndex < 0 ? lastBar.current : barIndex }}
        data-ind={barIndex < 0 ? "off" : "on"}
        data-on-add={onAdd ? "" : undefined}
      >
        <span className="mq4s-bar-ind" aria-hidden="true" />
        {BAR.slice(0, 2).map((k) => {
          const n = NAV.find((x) => x.k === k)!;
          const on = n.match(pathname, search);
          return (
            <Link
              key={k}
              to={n.href}
              className={on ? "is-on" : ""}
              aria-current={on ? "page" : undefined}
            >
              <ShellIcon k={k} size={20} />
              {t[k]}
            </Link>
          );
        })}
        <Link
          to="/app/my-bets?tab=add"
          aria-label={t.add}
          className={`mq4s-plus-link${onAdd ? " is-on" : ""}`}
          aria-current={onAdd ? "page" : undefined}
        >
          <span className="mq4s-plus">
            <ShellIcon k="plus" size={22} />
          </span>
        </Link>
        {BAR.slice(2).map((k) => {
          const n = NAV.find((x) => x.k === k)!;
          const on = n.match(pathname, search);
          return (
            <Link
              key={k}
              to={n.href}
              className={on ? "is-on" : ""}
              aria-current={on ? "page" : undefined}
            >
              <ShellIcon k={k} size={20} />
              {t[k]}
            </Link>
          );
        })}
      </nav>

      {/* Sections menu: phones + narrow web */}
      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent className="mq4s-panel" hideCloseButton>
          <div className="mq4s-panel-user">
            <UserAvatar
              username={username}
              telegram={telegram}
              className="mq4s-ava is-dark"
            />
            <span>
              <DialogTitle>
                <UserName username={username} />
              </DialogTitle>
              <DialogDescription className="mq4s-dim">
                {isPro(username) ? (
                  <>
                    <i className="mq4s-pro">PRO</i>облік ставок
                  </>
                ) : (
                  "MatchIQ · облік ставок"
                )}
              </DialogDescription>
            </span>
            <DialogClose className="mq4s-round is-light" aria-label={t.close}>
              <ShellIcon k="close" size={15} />
            </DialogClose>
          </div>
          <div className="mq4s-panel-stats">
            <span>
              <span className="mq4s-dim">{t.bank}</span>
              <b>
                {new Intl.NumberFormat("uk-UA", {
                  maximumFractionDigits: shownCur === "USD" ? 2 : 0,
                }).format(
                  shownCur === "USD"
                    ? bankroll.usd?.currentBank || 0
                    : Math.round(bankroll.uah.currentBank),
                )}{" "}
                {shownCur === "USD" ? "$" : "₴"}
              </b>
            </span>
            <button
              type="button"
              className="mq4s-bankcur"
              disabled={!hasUsd}
              aria-label={
                hasUsd
                  ? `Показати банк у ${shownCur === "USD" ? "гривнях" : "доларах"}`
                  : "Банку в іншій валюті немає"
              }
              title={hasUsd ? "Змінити валюту" : "Банку в іншій валюті немає"}
              onClick={() => setBankCur(shownCur === "USD" ? "UAH" : "USD")}
            >
              <span className={shownCur === "UAH" ? "is-on" : ""}>₴</span>
              <span className={shownCur === "USD" ? "is-on" : ""}>$</span>
            </button>
            <span>
              <span className="mq4s-dim">{t.today}</span>
              <b
                className={
                  todayProfit < 0 ? "is-red" : todayProfit > 0 ? "is-green" : ""
                }
              >
                {shownCur === "USD"
                  ? `${todayProfit > 0 ? "+" : todayProfit < 0 ? "−" : ""}${Math.abs(Math.round(todayProfit * 100) / 100).toLocaleString("uk-UA")} $`
                  : money(todayProfit)}
              </b>
            </span>
          </div>
          <span className="mq4s-panel-title">{t.sections}</span>
          <nav className="mq4s-panel-list" aria-label={t.sections}>
            {PANEL.map((k) => NAV.find((x) => x.k === k)!).map((n) => {
              const on = n.match(pathname, search);
              return (
                <Link
                  key={n.k}
                  to={n.href}
                  className={on ? "is-on" : ""}
                  aria-current={on ? "page" : undefined}
                >
                  <ShellIcon k={n.k} size={20} />
                  <span className="mq4s-panel-l">{t[n.k]}</span>
                  {n.k === "jr" && pending > 0 && (
                    <span className="mq4s-badge">{pending}</span>
                  )}
                </Link>
              );
            })}
          </nav>
          <span className="mq4s-panel-title">{t.account}</span>
          <div className="mq4s-panel-list">
            <Link
              to="/app/profile"
              className={pathname.startsWith("/app/profile") ? "is-on" : ""}
            >
              <ShellIcon k="pf" size={20} />
              <span className="mq4s-panel-l">{t.pf}</span>
            </Link>
            <Link to={publicHref} target="_blank" rel="noreferrer">
              <ShellIcon k="eye" size={20} />
              <span className="mq4s-panel-l">{t.publicProfile}</span>
            </Link>
            <a href={SUPPORT_TG} target="_blank" rel="noreferrer">
              <ShellIcon k="help" size={20} />
              <span className="mq4s-panel-l">{t.help}</span>
            </a>
          </div>
          <button
            type="button"
            className="mq4s-panel-out"
            onClick={() => {
              setMenuOpen(false);
              setLogoutOpen(true);
            }}
          >
            <ShellIcon k="door" size={20} />
            {lang === "en" ? "Log out" : "Вийти"}
          </button>
        </DialogContent>
      </Dialog>

      {/* Logout confirmation */}
      <Dialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <SwipeSheet
          className="mq4s-confirm"
          onClose={() => setLogoutOpen(false)}
        >
          <DialogTitle>Вийти з акаунта?</DialogTitle>
          <DialogDescription>
            Записи, стратегії й цілі на сервері нікуди не дінуться — після входу
            все буде на місці.
          </DialogDescription>
          {unsaved > 0 && (
            <p className="mq4s-warn">
              У цьому браузері є {unsaved} {unsaved === 1 ? "запис" : "записів"}
              , яких немає в останньому бекапі. Збережіть копію перед виходом.
            </p>
          )}
          <div className="mq4s-confirm-foot">
            {unsaved > 0 && (
              <button
                type="button"
                className="mq4s-link"
                onClick={() => {
                  setLogoutOpen(false);
                  navigate("/app/profile?tab=backup");
                }}
              >
                Спершу зберегти бекап
              </button>
            )}
            <DialogClose className="mq4s-btn is-outline">Скасувати</DialogClose>
            <button
              type="button"
              className="mq4s-btn is-red"
              onClick={() => {
                setLogoutOpen(false);
                onLogout();
              }}
            >
              Вийти
            </button>
          </div>
        </SwipeSheet>
      </Dialog>
      <FeedbackDialog username={username} />
    </div>
  );
}
