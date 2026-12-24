import { journalProfit } from "@/components/mybets/journalModel";
import type { Bet as JBet } from "@/types/betting";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
// «Матчі» v4 — MtDark / MtWide / MtMobile / MtMobileFilter / MtMobileExpress / MtMobileDetail.
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { Match } from "@/hooks/useMatches";
import type { useMatches } from "@/hooks/useMatches";
import type { Bet } from "@/types/betting";
import type { CS2Strategy } from "@/types/strategy";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import { UserDataService } from "@/lib/userDataService";
import type { ScheduleAdCampaign } from "@/components/matches/ScheduleAdvertisement";
import {
  NO_FILTERS,
  countdown,
  clock,
  dayChips,
  dayKey,
  dayLong,
  filterCount,
  groupMatches,
  hhmm,
  markOf,
  matchesW,
  o2,
  readPins,
  recordsFor,
  shortName,
  tgFor,
  trackOdds,
  tsOf,
  writePins,
  type Filters,
  type Fmt,
  type Mark,
} from "./matchesV4Model";
import {
  DataCredit,
  Logo,
  MatchDetail,
  MatchRow,
  TourLogos,
  checksFor,
  tourLogoMap,
} from "./MatchesV4Parts";
import { MatchesResults } from "./MatchesResults";
import { LogoVersion, useLogosFor } from "@/components/journal/v4/teamLogos";
import "@/components/profile/v4/ProfileV4.css";
import "@/components/telegram/v4/TelegramV4.css";
import "@/components/analytics/v4/AnalyticsV4.css";
import "./MatchesV4.css";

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
function useNow(ms: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

const FOOT =
  "Коефіцієнти й голоси — з відкритих джерел (tips.gg, HLTV), можуть змінюватись. Прогнози не гарантують результату. MatchIQ — інструмент обліку, не букмекер: не приймає ставки. 21+ · Відповідальна гра: ліміти в Профілі.";
const FMTS: Fmt[] = ["Bo1", "Bo3", "Bo5"];

type Model = ReturnType<typeof useMatches>;

/** An admin-set ad link: only http(s), never javascript: or data:. */
function safeHref(u?: string | null): string | undefined {
  if (!u) return undefined;
  try {
    const url = new URL(u, window.location.origin);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

export default function MatchesV4({
  m,
  bets,
  username,
  ads,
  onNote,
}: {
  m: Model;
  bets: Bet[];
  username: string;
  ads: { top: ScheduleAdCampaign | null; bottom: ScheduleAdCampaign | null };
  onNote: (match: Match, team?: string) => void;
}) {
  const phone = useIsPhone();
  const now = useNow(1000);
  const [tab, setTab] = useState<"all" | "mine">("all");
  const [day, setDay] = useState(() => dayKey(Date.now()));
  const [q, setQ] = useState("");
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const [fOpen, setFOpen] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [pins, setPins] = useState<string[]>(() => readPins(username));
  const [pick, setPick] = useState<Record<string, 1 | 2>>({});
  const [exOpen, setExOpen] = useState(false);
  // phone: pick several matches for an express straight from the list
  const [multi, setMulti] = useState(false);
  const [more, setMore] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  // «/app/matches?view=results» opens the results straight away (from the journal)
  const [view, setView] = useState<"list" | "results">(() => {
    try {
      return new URLSearchParams(window.location.search).get("view") ===
        "results"
        ? "results"
        : "list";
    } catch {
      return "list";
    }
  });
  const [skipNext, setSkipNext] = useState<string[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem("mt_skip_next") || "[]");
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem("mt_skip_next", JSON.stringify(skipNext));
    } catch {
      /* private mode */
    }
  }, [skipNext]);
  const [allTours, setAllTours] = useState(false);
  const tourLogos = useMemo(() => tourLogoMap(m.matches), [m.matches]);
  const logoV = useLogosFor(
    m.matches.flatMap((x) => [
      { name: x.team1, game: x.game },
      { name: x.team2, game: x.game },
    ]),
  );
  const [tg, setTg] = useState<{ betData?: Record<string, unknown> }[]>([]);
  useEffect(() => {
    UserDataService.fetchTelegramBets?.()
      .then((r: unknown) => Array.isArray(r) && setTg(r as never))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (m.matches.length) trackOdds(m.matches);
  }, [m.matches]);
  useEffect(() => writePins(username, pins), [pins, username]);

  const strategy = useMemo(() => {
    const list =
      UserDataService.getUserData<CS2Strategy[]>(
        username,
        "strategies_data",
        [],
      ) || [];
    const id = UserDataService.getUserData<string>(
      username,
      "primary_strategy",
      "",
    );
    return (
      (Array.isArray(list) ? list : []).find((s) => (s.id || s.name) === id) ||
      null
    );
  }, [username]);

  const marksOf = useMemo(() => {
    const cache = new Map<string, [Mark | null, Mark | null]>();
    return (x: Match): [Mark | null, Mark | null] => {
      const c = cache.get(x.id);
      if (c) return c;
      const v: [Mark | null, Mark | null] = [
        markOf(m.getTeamRiskInfo(x.team1, x.game), x.team1),
        markOf(m.getTeamRiskInfo(x.team2, x.game), x.team2),
      ];
      cache.set(x.id, v);
      return v;
    };
  }, [m]);
  const recOf = (x: Match) => recordsFor(x, bets);
  const tgOf = (x: Match) => tgFor(x, tg);
  const isMine = (x: Match) =>
    marksOf(x).some(Boolean) ||
    recOf(x).length > 0 ||
    tgOf(x).length > 0 ||
    pins.includes(x.id);

  /* ── filtering ── */
  const tours = useMemo(
    () => [...new Set(m.matches.map((x) => x.context).filter(Boolean))],
    [m.matches],
  );
  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    let l = m.matches.filter((x) => {
      if (f.game !== "all" && x.game !== f.game) return false;
      if (f.fmts.length && !f.fmts.includes(x.matchType as Fmt)) return false;
      if (f.tours.length && !f.tours.includes(x.context)) return false;
      if (
        ql &&
        !`${x.team1} ${x.team2} ${x.context}`.toLowerCase().includes(ql)
      )
        return false;
      const mk = marksOf(x);
      if (f.mine && !mk.some(Boolean)) return false;
      if (f.tg && !tgOf(x).length) return false;
      if (f.hideBan && mk.some((k) => k?.level === "block")) return false;
      return true;
    });
    if (tab === "mine") l = l.filter(isMine);
    const byTime = (a: Match, b: Match) => tsOf(a) - tsOf(b);
    l.sort(
      f.sort === "odds"
        ? (a, b) =>
            Math.min(a.odds.team1 || 99, a.odds.team2 || 99) -
            Math.min(b.odds.team1 || 99, b.odds.team2 || 99)
        : f.sort === "mine"
          ? (a, b) => Number(isMine(b)) - Number(isMine(a)) || byTime(a, b)
          : byTime,
    );
    return l;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.matches, f, q, tab, pins, tg, bets]);
  const allCount = m.matches.filter((x) => x.matchStatus !== "finished").length;
  const mineCount = m.matches.filter(
    (x) => x.matchStatus !== "finished" && isMine(x),
  ).length;
  const g = groupMatches(filtered, day, pins, now);
  const nextId = useMemo(() => {
    const up = m.matches
      .filter(
        (x) =>
          x.matchStatus !== "live" &&
          x.matchStatus !== "finished" &&
          tsOf(x) > now &&
          !skipNext.includes(x.id),
      )
      .sort((a, b) => tsOf(a) - tsOf(b));
    return up[0]?.id || null;
  }, [m.matches, now, skipNext]);
  const nextMatch = m.matches.find((x) => x.id === nextId) || null;
  const exList = m.matches.filter((x) => m.selectedMatchIds.has(x.id));
  const pickOf = (x: Match): 1 | 2 =>
    pick[x.id] ||
    (x.odds.team1 && x.odds.team2 && x.odds.team2 < x.odds.team1 ? 2 : 1);
  const exOdds = exList.reduce(
    (s, x) => s * ((pickOf(x) === 1 ? x.odds.team1 : x.odds.team2) || 1),
    1,
  );
  const exProb = exList.reduce(
    (s, x) => s * (1 / ((pickOf(x) === 1 ? x.odds.team1 : x.odds.team2) || 2)),
    1,
  );
  const selMatch = m.matches.find((x) => x.id === sel) || null;
  // «Створити запис»: the express form with each picked team and its odds
  const navigate = useNavigate();
  const createExpress = () => {
    if (exList.length < 2) return;
    setExOpen(false);
    setMulti(false);
    navigate("/app/my-bets?tab=add", {
      state: {
        expressMatches: exList.map((x) => {
          const p = pickOf(x);
          const o = p === 1 ? x.odds.team1 : x.odds.team2;
          return {
            team1: x.team1,
            team2: x.team2,
            tournament: x.context,
            format: x.matchType,
            date: x.date,
            matchUrl: x.url || "",
            logoTeam1: x.logoTeam1,
            logoTeam2: x.logoTeam2,
            tournamentLogo: x.tournamentLogo,
            game: x.game,
            selection: p === 1 ? x.team1 : x.team2,
            odds: o && o > 1 ? String(o) : "",
          };
        }),
      },
    });
  };

  const togglePin = (id: string) => {
    const on = pins.includes(id);
    setPins(on ? pins.filter((x) => x !== id) : [...pins, id]);
    toast.success(on ? "Прибрано з обраних" : "Додано в обрані", {
      description: on ? undefined : "Матч тепер угорі розкладу.",
      duration: 3000,
    });
  };
  const toggleEx = (x: Match) => {
    const was = m.selectedMatchIds.has(x.id);
    m.toggleMatchSelection(x.id);
    // phone: the express bar already shows the count — no toast on top of it
    if (!was && !phone)
      toast.success(`${x.team1} — ${x.team2} у експресі`, {
        description: `${m.selectedMatchIds.size + 1} ${matchesW(m.selectedMatchIds.size + 1)} у списку`,
        duration: 2500,
      });
  };
  const info = (x: Match) => ({
    marks: marksOf(x),
    rec: recOf(x).length > 0,
    tg: tgOf(x).length,
    next: x.id === nextId,
    pinned: pins.includes(x.id),
    inExpress: m.selectedMatchIds.has(x.id),
  });
  const row = (x: Match) => (
    <MatchRow
      key={x.id}
      m={x}
      info={info(x)}
      phone={phone}
      selected={sel === x.id}
      onOpen={() => setSel(sel === x.id && !phone ? null : x.id)}
      onAdd={() => m.handleAddToBets(x)}
      onNote={() => onNote(x)}
      onExpress={() => toggleEx(x)}
      onPin={() => togglePin(x.id)}
      multi={multi && x.matchStatus !== "finished"}
    />
  );
  const ad = (c: ScheduleAdCampaign | null, alt?: boolean) =>
    c && c.active && c.title ? (
      <a
        className={`mq4mt-ad${alt ? " is-alt" : ""}`}
        href={safeHref(c.href)}
        target="_blank"
        rel="noreferrer sponsored"
      >
        <span>
          <span className="mq4mt-ad-k">Реклама · 21+</span>
          <b>{c.title}</b>
          {c.description && <span>{c.description}</span>}
        </span>
        <span className="mq4mt-ad-b">Детальніше</span>
      </a>
    ) : null;
  const sec = (title: string, n: number, cls = "") => (
    <span className={`mq4mt-sec${cls ? ` ${cls}` : ""}`}>
      {title}
      <i>{n}</i>
    </span>
  );
  const today = dayKey(now);
  const dayLabel = (k: string) =>
    k === today
      ? `Сьогодні · ${dayLong(new Date(k).getTime() + 3600_000)}`
      : k === dayKey(now + 86_400_000)
        ? `Завтра · ${dayLong(new Date(k).getTime() + 3600_000)}`
        : dayLong(new Date(k).getTime() + 3600_000);
  const nextKey = dayKey(new Date(day).getTime() + 86_400_000 + 3600_000);
  const shownDay = more ? g.day : g.day.slice(0, 8);
  const list = (
    <div className="mq4mt-list">
      {g.pinned.length > 0 && (
        <>
          {sec("★ Закріплені", g.pinned.length)}
          <div className="mq4mt-grp">{g.pinned.map(row)}</div>
        </>
      )}
      {g.live.length > 0 && (
        <>
          {sec("Зараз грають", g.live.length, "is-live")}
          <div className="mq4mt-grp">{g.live.map(row)}</div>
          {ad(ads.top)}
        </>
      )}
      {sec(dayLabel(day), g.day.length)}
      {g.day.length ? (
        <div className="mq4mt-grp">{shownDay.map(row)}</div>
      ) : (
        <div className="mq4mt-empty" role="status">
          <span className="mq4mt-empty-i" aria-hidden="true">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            >
              {q || filterCount(f) || tab === "mine" ? (
                <>
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </>
              ) : (
                <>
                  <rect x="4" y="5" width="16" height="15" rx="3" />
                  <path d="M8 3v4M16 3v4M4 10h16" />
                </>
              )}
            </svg>
          </span>
          <b>
            {q
              ? `«${q}» — нічого не знайдено`
              : filterCount(f) || tab === "mine"
                ? "Немає матчів за цими умовами"
                : "На цей день матчів немає"}
          </b>
          <span className="mq4a-mut">
            {q
              ? "Перевірте назву команди чи турніру або пошукайте в інші дні."
              : filterCount(f) || tab === "mine"
                ? "Змініть фільтри або перегляньте всі матчі."
                : "Оберіть інший день угорі."}
          </span>
          {(q || filterCount(f) > 0 || tab === "mine") && (
            <span className="mq4mt-empty-b">
              {q && (
                <button
                  type="button"
                  className="mq4mt-chipbtn"
                  onClick={() => setQ("")}
                >
                  Очистити пошук
                </button>
              )}
              {(filterCount(f) > 0 || tab === "mine") && (
                <button
                  type="button"
                  className="mq4mt-chipbtn is-dark"
                  onClick={() => {
                    setF(NO_FILTERS);
                    setTab("all");
                  }}
                >
                  Показати всі матчі
                </button>
              )}
            </span>
          )}
        </div>
      )}
      {g.live.length === 0 && ad(ads.top)}
      {g.day.length > 8 && !more && (
        <button
          type="button"
          className="mq4mt-more"
          onClick={() => setMore(true)}
        >
          Показати ще {g.day.length - 8} {matchesW(g.day.length - 8)}
        </button>
      )}
      {g.next.length > 0 && (
        <>
          {sec(dayLabel(nextKey), g.next.length)}
          <div className="mq4mt-grp">{g.next.slice(0, 4).map(row)}</div>
          {g.next.length > 4 && (
            <button
              type="button"
              className="mq4mt-more"
              onClick={() => {
                setDay(nextKey);
                setMore(false);
              }}
            >
              Усі матчі на {dayLong(new Date(nextKey).getTime() + 3600_000)} →
            </button>
          )}
        </>
      )}
      {ad(ads.bottom, true)}
      {g.done.length > 0 && (
        <div className="mq4mt-done">
          <button
            type="button"
            aria-expanded={doneOpen}
            onClick={() => setDoneOpen(!doneOpen)}
          >
            <b>Завершені {day === today ? "сьогодні" : ""}</b>
            <i>{g.done.length}</i>
            <span className="mq4a-mut">
              {(() => {
                const r = g.done
                  .flatMap(recOf)
                  .filter((b) => b.result !== "Pending");
                // each currency on its own: a dollar record is not shown in ₴
                const sum = (c: "UAH" | "USD") =>
                  r
                    .filter((b) => (b.currency === "USD") === (c === "USD"))
                    .reduce((a, b) => a + (journalProfit(b as JBet) ?? 0), 0);
                const fmt = (v: number, sign: string) =>
                  `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("uk-UA", { maximumFractionDigits: sign === "$" ? 2 : 0 })} ${sign}`;
                if (!r.length) return "";
                return (
                  <>
                    Ваші записи{" "}
                    {(["UAH", "USD"] as const)
                      .filter((c) =>
                        r.some((b) => (b.currency === "USD") === (c === "USD")),
                      )
                      .map((c, i) => {
                        const v = sum(c);
                        return (
                          <span key={c}>
                            {i > 0 && " · "}
                            <b className={v > 0 ? "is-g" : v < 0 ? "is-r" : ""}>
                              {fmt(v, c === "USD" ? "$" : "₴")}
                            </b>
                          </span>
                        );
                      })}
                  </>
                );
              })()}
            </span>
            <span className="mq4mt-done-c">
              {doneOpen ? "Сховати" : "Показати"} ▾
            </span>
          </button>
          {doneOpen && <div className="mq4mt-grp">{g.done.map(row)}</div>}
        </div>
      )}
    </div>
  );

  /* ── «Ваш вечір у матчах» ── */
  const evening = useMemo(() => {
    const from = now - 2 * 3600_000;
    const to = now + 10 * 3600_000;
    const ev = m.matches
      .filter((x) => {
        const t = tsOf(x);
        return (
          (x.matchStatus === "live" || (t >= from && t <= to)) &&
          x.matchStatus !== "finished"
        );
      })
      .sort((a, b) => tsOf(a) - tsOf(b));
    return { from, to, ev };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.matches, Math.floor(now / 60000)]);
  const pos = (t: number) =>
    Math.max(
      0,
      Math.min(100, ((t - evening.from) / (evening.to - evening.from)) * 100),
    );
  const liveNow = evening.ev.filter((x) => x.matchStatus === "live");
  const notable = evening.ev
    .filter((x) => x.matchStatus !== "live")
    .filter((x) => isMine(x) || x.id === nextId || pins.includes(x.id))
    .slice(0, 8);
  // cards go into two lanes (low, high) and never overlap; no room → dot only
  const cw = phone ? 25 : 19;
  // the live card is tall: it takes both lanes where it stands
  const liveEnd = liveNow.length ? cw + 1 : -100;
  const laneEnd = [liveEnd, liveEnd];
  const placed = notable.map((x) => {
    const p = pos(tsOf(x));
    const want = Math.min(100 - cw, Math.max(0, p - cw / 3));
    // a card may slide right past what stands before it, as long as it still
    // sits over its own dot
    let lane = -1;
    let left = want;
    for (const l of [0, 1]) {
      const at = Math.max(want, laneEnd[l] + 1);
      if (at <= p - 1 && at + cw <= 100) {
        lane = l;
        left = at;
        break;
      }
    }
    // «Далі» and pinned matches always get a card: if there is no room over
    // the dot (a live card stands there), it goes right after it
    if (lane < 0 && (x.id === nextId || pins.includes(x.id)))
      for (const l of [0, 1]) {
        const at = Math.max(want, laneEnd[l] + 1);
        if (at + cw <= 100) {
          lane = l;
          left = at;
          break;
        }
      }
    if (lane < 0) return { x, p, left: want, lane: -1, off: false };
    laneEnd[lane] = left + cw;
    return { x, p, left, lane, off: left > p };
  });
  const tone = (x: Match) =>
    marksOf(x).some((k) => k?.level === "block")
      ? "is-r"
      : recOf(x).length || marksOf(x).some(Boolean)
        ? "is-y"
        : tgOf(x).length
          ? "is-b"
          : "is-b";
  const nextCard = nextMatch && (
    <div className="mq4mt-nextc">
      <span className="mq4a-row">
        <span className="mq4a-mut">Далі</span>
        <span className="mq4mt-nextc-r">
          <b className="mq4mt-clock">{clock(tsOf(nextMatch), now)}</b>
          <button
            type="button"
            className="mq4mt-nextc-x"
            aria-label="Сховати цей матч із «Далі»"
            title="Не показувати в «Далі»"
            onClick={() => {
              const id = nextMatch.id;
              setSkipNext([...skipNext, id]);
              toast("Матч сховано з «Далі»", {
                duration: 4000,
                action: {
                  label: "Повернути",
                  onClick: () => setSkipNext((p) => p.filter((x) => x !== id)),
                },
                classNames: { actionButton: "mq-toast-link" },
              });
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M6 6l12 12M18 6 6 18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </span>
      </span>
      <span className="mq4mt-nextc-t">
        <Logo
          src={nextMatch.logoTeam1}
          name={nextMatch.team1}
          game={nextMatch.game}
          size={26}
        />
        <b>{shortName(nextMatch.team1)}</b>
        <span className="mq4a-mut">—</span>
        <Logo
          src={nextMatch.logoTeam2}
          name={nextMatch.team2}
          game={nextMatch.game}
          size={26}
        />
        <b>{shortName(nextMatch.team2)}</b>
      </span>
      <span className="mq4a-mut">
        {nextMatch.matchType} · {nextMatch.context}
      </span>
      {nextMatch.odds.team1 > 1 && (
        <span className="mq4mt-nextc-o">
          <span>
            П1 <b>{o2(nextMatch.odds.team1)}</b>
          </span>
          <span>
            П2 <b>{o2(nextMatch.odds.team2)}</b>
          </span>
        </span>
      )}
      <span className="mq4mt-nextc-b">
        <button
          type="button"
          className="mq4p-btn is-blue"
          onClick={() => setSel(nextMatch.id)}
        >
          Відкрити{phone ? " матч" : ""}
        </button>
        <button
          type="button"
          className="mq4p-btn is-green"
          onClick={() => m.handleAddToBets(nextMatch)}
        >
          {phone ? "+ Запис" : "Запис"}
        </button>
      </span>
    </div>
  );
  const eveningCard = (
    <section className="mq4t-card mq4mt-eve" aria-label="Ваш вечір у матчах">
      <span className="mq4mt-eve-h">
        <span>
          <span className="mq4a-lab">Ваш вечір у матчах</span>
          <span className="mq4a-mut">
            {(() => {
              // honest count: all matches on the scale, yours, live now
              const n = evening.ev.length;
              const mine = evening.ev.filter(isMine).length;
              const parts = [
                `${n} ${n % 10 === 1 && n % 100 !== 11 ? "матч" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "матчі" : "матчів"}`,
                `${mine} ${mine === 1 ? "ваш" : "ваших"}`,
                ...(liveNow.length ? [`${liveNow.length} наживо`] : []),
              ];
              return phone
                ? `${parts.join(" · ")} · гортайте вбік →`
                : `${parts.join(" · ")} · сірі точки — інші матчі`;
            })()}
          </span>
        </span>
        {
          <span className="mq4mt-eve-leg">
            <span>
              <i className="is-b" /> прогноз Telegram
            </span>
            <span>
              <i className="is-y" /> запис / позначка
            </span>
            <span>
              <i className="is-r" /> «не ставити»
            </span>
          </span>
        }
      </span>
      <div className="mq4mt-eve-row">
        <div className="mq4mt-tl-w">
          <div className="mq4mt-tl">
            <span className="mq4mt-tl-past" style={{ width: `${pos(now)}%` }}>
              <i>МИНУЛО</i>
            </span>
            <span className="mq4mt-tl-now" style={{ left: `${pos(now)}%` }}>
              <b>ЗАРАЗ {hhmm(now)}</b>
            </span>
            {liveNow.length > 0 && (
              <button
                type="button"
                className="mq4mt-tl-live"
                style={{ width: `${cw}%` }}
                onClick={() => setSel(liveNow[0].id)}
              >
                <b>
                  <i /> {liveNow.length} наживо
                </b>
                {liveNow.slice(0, 2).map((x) => (
                  <span key={x.id}>
                    {shortName(x.team1)} — {shortName(x.team2)}{" "}
                    <b>
                      {x.score1 ?? 0}:{x.score2 ?? 0}
                    </b>
                  </span>
                ))}
              </button>
            )}
            {/* every other match of the evening: a small grey dot, tap → match */}
            {evening.ev
              .filter(
                (x) =>
                  x.matchStatus !== "live" &&
                  !placed.some((q) => q.x.id === x.id),
              )
              .map((x) => (
                <button
                  key={`o-${x.id}`}
                  type="button"
                  className="mq4mt-tl-odot"
                  style={{ left: `${pos(tsOf(x))}%` }}
                  title={`${hhmm(tsOf(x))} · ${x.team1} — ${x.team2}`}
                  aria-label={`${hhmm(tsOf(x))} · ${x.team1} — ${x.team2}`}
                  onClick={() => setSel(x.id)}
                />
              ))}
            {placed.map(({ x, p, left, lane, off }) => {
              const mk = marksOf(x).filter(Boolean) as Mark[];
              return (
                <span key={x.id}>
                  <span
                    className={`mq4mt-tl-dot ${tone(x)}`}
                    style={{ left: `${p}%` }}
                  />
                  {lane >= 0 && !off && (
                    <span
                      className={`mq4mt-tl-stem ${tone(x)}${lane ? " is-hi" : ""}`}
                      style={{ left: `${p}%` }}
                    />
                  )}
                  {/* the card had to move right of its time: an elbow line
                      runs from the card down and back along the axis to it */}
                  {lane >= 0 && off && (
                    <span
                      className={`mq4mt-tl-lead ${tone(x)}${lane ? " is-hi" : ""}`}
                      style={{
                        left: `${p}%`,
                        width: `${left - p + Math.min(4, cw / 5)}%`,
                      }}
                    />
                  )}
                  {lane >= 0 && (
                    <button
                      type="button"
                      className={`mq4mt-tl-c${lane ? " is-hi" : ""}${x.id === nextId ? " is-next" : ""}${pins.includes(x.id) ? " is-pin" : ""}`}
                      style={{ left: `${left}%`, width: `${cw}%` }}
                      onClick={() => setSel(x.id)}
                    >
                      <span className="mq4a-row">
                        <b>
                          {x.id === nextId && <em>ДАЛІ</em>}
                          {pins.includes(x.id) && (
                            <em className="is-pin">★</em>
                          )}{" "}
                          {hhmm(tsOf(x))}
                        </b>
                        <span className="mq4a-mut">
                          {countdown(tsOf(x), now)}
                        </span>
                      </span>
                      <span className="mq4mt-tl-tm">
                        <span className="mq4mt-tl-lg" aria-hidden="true">
                          <Logo
                            src={x.logoTeam1}
                            name={x.team1}
                            game={x.game}
                            size={18}
                          />
                          <Logo
                            src={x.logoTeam2}
                            name={x.team2}
                            game={x.game}
                            size={18}
                          />
                        </span>
                        <span className="mq4mt-tl-nm">
                          {shortName(x.team1)} — {shortName(x.team2)}
                        </span>
                      </span>
                      <span className="mq4mt-tl-bd">
                        {recOf(x).length > 0 && <i className="is-y">Є запис</i>}
                        {mk.slice(0, 1).map((k) => (
                          <i
                            key={k.team}
                            className={k.level === "block" ? "is-r" : "is-y"}
                          >
                            {shortName(k.team)} — {k.status.toLowerCase()}
                          </i>
                        ))}
                        {tgOf(x).length > 0 && (
                          <i className="is-b">TG · {tgOf(x).length}</i>
                        )}
                      </span>
                    </button>
                  )}
                </span>
              );
            })}
            <span className="mq4mt-tl-axis">
              {[0, 0.25, 0.5, 0.75, 1].map((k) => (
                <span key={k} style={{ left: `${k * 100}%` }}>
                  {hhmm(evening.from + (evening.to - evening.from) * k)}
                </span>
              ))}
            </span>
          </div>
        </div>
        {!phone && nextCard}
      </div>
      {phone && nextCard}
    </section>
  );

  /* ── panel of filters (web) & sheet (phone) ── */
  const toggleFmt = (x: Fmt) =>
    setF({
      ...f,
      fmts: f.fmts.includes(x) ? f.fmts.filter((y) => y !== x) : [...f.fmts, x],
    });
  const toggleTour = (x: string) =>
    setF({
      ...f,
      tours: f.tours.includes(x)
        ? f.tours.filter((y) => y !== x)
        : [...f.tours, x],
    });
  const sw = (on: boolean, set: (v: boolean) => void, t: string, s: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className="mq4mt-sw"
      onClick={() => set(!on)}
    >
      <span>
        <b>{t}</b>
        <span className="mq4a-mut">{s}</span>
      </span>
      <i className={on ? "is-on" : ""}>
        <em />
      </i>
    </button>
  );
  const chips = <T extends string>(
    opts: [T, string][],
    on: (v: T) => boolean,
    set: (v: T) => void,
  ) => (
    <span className="mq4mt-chips">
      {opts.map(([k, l]) => (
        <button
          key={k}
          type="button"
          aria-pressed={on(k)}
          onClick={() => set(k)}
        >
          {l}
        </button>
      ))}
    </span>
  );
  const filterBody = (
    <>
      <span className="mq4mt-f2">
        <span>
          <span className="mq4a-lab">Гра</span>
          {chips<"all" | "CS2" | "Dota2">(
            [
              ["all", "Усі"],
              ["CS2", "CS2"],
              ["Dota2", "Dota 2"],
            ],
            (k) => f.game === k,
            (k) => setF({ ...f, game: k }),
          )}
        </span>
        <span>
          <span className="mq4a-lab">Формат</span>
          {chips<Fmt>(
            FMTS.map((x) => [x, x]),
            (k) => f.fmts.includes(k),
            toggleFmt,
          )}
        </span>
      </span>
      {tours.length > 0 && (
        <>
          <span className="mq4a-row">
            <span className="mq4a-lab">Турніри</span>
            {f.tours.length > 0 && (
              <span className="mq4a-mut">
                {f.tours.length} з {tours.length}
              </span>
            )}
          </span>
          <span className="mq4mt-tours">
            {chips<string>(
              (allTours
                ? tours
                : [
                    ...f.tours,
                    ...tours.filter((x) => !f.tours.includes(x)),
                  ].slice(0, 5)
              ).map((x) => [x, x]),
              (k) => f.tours.includes(k),
              toggleTour,
            )}
          </span>
          {tours.length > 5 && (
            <button
              type="button"
              className="mq4mt-more-t"
              aria-expanded={allTours}
              onClick={() => setAllTours(!allTours)}
            >
              {allTours ? "Згорнути" : `Усі турніри · ${tours.length}`}
              <i className={allTours ? "is-up" : ""} aria-hidden="true">
                ▾
              </i>
            </button>
          )}
        </>
      )}
      <span className="mq4a-lab">Показувати</span>
      <span className="mq4mt-sws">
        {sw(
          f.mine,
          (v) => setF({ ...f, mine: v }),
          "Лише мої команди",
          "з позначками в «Ризиках»",
        )}
        {sw(
          f.tg,
          (v) => setF({ ...f, tg: v }),
          "Є прогноз Telegram",
          "від ваших груп",
        )}
        {sw(
          f.hideBan,
          (v) => setF({ ...f, hideBan: v }),
          "Сховати «Не ставити»",
          "матчі з такими командами зникнуть",
        )}
      </span>
      <span className="mq4a-lab">Сортування</span>
      {chips<"time" | "odds" | "mine">(
        [
          ["time", "За часом"],
          ["odds", "За коефіцієнтом"],
          ["mine", "Спершу мої"],
        ],
        (k) => f.sort === k,
        (k) => setF({ ...f, sort: k }),
      )}
    </>
  );
  const nShown = filtered.filter((x) => x.matchStatus !== "finished").length;

  /* ── express ── */
  const exBarEl = exList.length > 0 && (
    <div
      className={`mq4mt-exbar${phone ? " is-ph" : ""}`}
      role="region"
      aria-label="Експрес"
    >
      {phone ? (
        <span className="mq4mt-exbar-t">
          <b>
            Експрес · {exList.length} {matchesW(exList.length)}
          </b>
          <span>коеф. {o2(exOdds)}</span>
        </span>
      ) : (
        <b>
          Експрес · {exList.length} {matchesW(exList.length)}
        </b>
      )}
      {!phone && (
        <span className="mq4mt-exbar-l">
          {exList.map((x) => (
            <span key={x.id}>
              {shortName(pickOf(x) === 1 ? x.team1 : x.team2)}{" "}
              <b>{o2(pickOf(x) === 1 ? x.odds.team1 : x.odds.team2)}</b>
            </span>
          ))}
        </span>
      )}
      {!phone && (
        <span className="mq4mt-exbar-o">
          коеф. <b>{exOdds.toFixed(2).replace(".", ",")}</b>
        </span>
      )}
      {phone ? (
        <>
          <button
            type="button"
            className="mq4p-btn is-green"
            onClick={() => setExOpen(true)}
          >
            Відкрити
          </button>
          <button
            type="button"
            className="mq4mt-exbar-x"
            aria-label="Прибрати експрес"
            onClick={() => {
              m.clearSelectedMatches();
              setMulti(false);
            }}
          >
            ×
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            className="mq4p-btn is-outline"
            onClick={m.clearSelectedMatches}
          >
            Очистити
          </button>
          <button
            type="button"
            className="mq4p-btn is-green"
            disabled={exList.length < 2}
            onClick={createExpress}
          >
            Створити запис
          </button>
        </>
      )}
    </div>
  );
  // phone: a fixed bar inside an animated (transformed) section is placed
  // relative to that section, so it goes to <body>
  const exBar =
    exBarEl && phone && typeof document !== "undefined"
      ? createPortal(
          <div className="mq4p mq4m mq4mt-portal">{exBarEl}</div>,
          document.body,
        )
      : exBarEl;
  const exSheet = (
    <Dialog open={exOpen} onOpenChange={(o) => !o && setExOpen(false)}>
      <SwipeSheet
        className="mq4p-dialog mq4t-dlg mq4a-dlg mq4mt-exs"
        onClose={() => setExOpen(false)}
      >
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head">
            <span>
              <span className="mq4t-lab is-xs">2–10 подій</span>
              <DialogTitle>
                Експрес · {exList.length} {matchesW(exList.length)}
              </DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              ✕
            </DialogClose>
          </div>
          <DialogDescription className="mq4a-mut">
            Для кожного матчу береться обраний вибір. Змінити ринок можна у
            формі запису.
          </DialogDescription>
          {exList.map((x) => (
            <span key={x.id} className="mq4mt-exr">
              <span className="mq4mt-pair">
                <Logo
                  src={x.logoTeam1}
                  name={x.team1}
                  game={x.game}
                  size={26}
                />
                <Logo
                  src={x.logoTeam2}
                  name={x.team2}
                  game={x.game}
                  size={26}
                />
              </span>
              <span>
                <b>
                  {pickOf(x) === 1 ? x.team1 : x.team2} · П{pickOf(x)}
                </b>
                <span className="mq4a-mut">
                  {x.team1} — {x.team2} · {hhmm(tsOf(x))}
                </span>
              </span>
              <b>{o2(pickOf(x) === 1 ? x.odds.team1 : x.odds.team2)}</b>
              <button
                type="button"
                className="mq4mt-exr-x"
                aria-label="Прибрати"
                onClick={() => m.toggleMatchSelection(x.id)}
              >
                ✕
              </button>
            </span>
          ))}
          <span className="mq4mt-ext">
            <span>
              <span className="mq4a-mut">Загальний коеф.</span>
              <b>{exOdds.toFixed(2).replace(".", ",")}</b>
            </span>
            <span>
              <span className="mq4a-mut">Прохідність разом</span>
              <b className="is-y">≈ {Math.round(exProb * 100)}%</b>
              <i>
                <em style={{ width: `${Math.round(exProb * 100)}%` }} />
              </i>
            </span>
          </span>
          {strategy && (
            <span className="mq4mt-exn">
              <i /> Основна стратегія «{strategy.name}»: експрес перевіриться у
              формі запису.
            </span>
          )}
        </div>
        <div className="mq4t-dlg-foot">
          <button
            type="button"
            className="mq4p-btn is-outline"
            onClick={() => {
              m.clearSelectedMatches();
              setExOpen(false);
            }}
          >
            Очистити
          </button>
          <button
            type="button"
            className="mq4p-btn is-green"
            disabled={exList.length < 2}
            onClick={createExpress}
          >
            Створити запис · {exOdds.toFixed(2).replace(".", ",")}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );

  /* ── detail ── */
  const detail = selMatch && (
    <MatchDetail
      m={selMatch}
      marks={marksOf(selMatch)}
      checks={checksFor(
        selMatch,
        pickOf(selMatch),
        marksOf(selMatch),
        strategy,
      )}
      pick={pickOf(selMatch)}
      setPick={(p) => setPick({ ...pick, [selMatch.id]: p })}
      tg={tgOf(selMatch)}
      history={bets
        .filter(
          (b) =>
            recordsFor(selMatch, [b]).length > 0 ||
            [selMatch.team1, selMatch.team2].some((t) =>
              `${b.match} ${b.team1} ${b.team2}`
                .toLowerCase()
                .includes(t.toLowerCase()),
            ),
        )
        .slice(-4)
        .reverse()}
      strategyName={strategy?.name || ""}
      pinned={pins.includes(selMatch.id)}
      inExpress={m.selectedMatchIds.has(selMatch.id)}
      phone={phone}
      onClose={() => setSel(null)}
      onAdd={() => m.handleAddToBets(selMatch)}
      onExpress={() => toggleEx(selMatch)}
      onPin={() => togglePin(selMatch.id)}
      onAi={() => m.handleAiRecommend(selMatch)}
      onNote={() => onNote(selMatch)}
    />
  );

  const loading = m.initialLoading && !m.matches.length;
  const body = loading ? (
    <div className="mq4mt-skel" aria-busy="true" aria-label="Завантаження">
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i} />
      ))}
    </div>
  ) : m.apiError && !m.matches.length ? (
    <div className="mq4a-state" role="alert">
      <span className="mq4a-state-i is-r" aria-hidden="true">
        !
      </span>
      <b>Не вдалося завантажити розклад</b>
      <span className="mq4a-mut">Перевірте з’єднання й спробуйте ще раз.</span>
      <span className="mq4a-state-b">
        <button
          type="button"
          className="mq4p-btn is-green"
          onClick={() => void m.refreshMatches()}
        >
          Спробувати ще раз
        </button>
      </span>
    </div>
  ) : (
    list
  );
  const tabs = (cls: string) => (
    <div className={cls} role="tablist" aria-label="Матчі">
      {(
        [
          ["all", "Усі", allCount],
          ["mine", "З моїми позначками", mineCount],
        ] as const
      ).map(([k, l, n]) => (
        <button
          key={k}
          type="button"
          role="tab"
          aria-selected={tab === k}
          onClick={() => setTab(k)}
        >
          {l}
          <i>{n}</i>
        </button>
      ))}
    </div>
  );
  const days = (
    <span className="mq4mt-days" role="group" aria-label="День">
      {dayChips(now).map((d) => (
        <button
          key={d.key}
          type="button"
          aria-pressed={day === d.key}
          onClick={() => {
            setDay(d.key);
            setMore(false);
          }}
        >
          <b>{d.top}</b>
          {d.sub}
        </button>
      ))}
    </span>
  );
  const search = (
    <label className="mq4mt-search">
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        placeholder="Команда або турнір"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Пошук матчів"
      />
      {q && (
        <button
          type="button"
          className="mq4mt-sclear"
          aria-label="Очистити пошук"
          onClick={() => setQ("")}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6 6 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}
    </label>
  );
  const nF = filterCount(f);
  const updated = (
    <span className="mq4mt-upd">
      <i /> {phone ? "Коефіцієнти о" : "Коефіцієнти оновлено о"} {hhmm(now)}
      <button
        type="button"
        aria-label="Оновити"
        disabled={m.isLoading}
        onClick={() => {
          void m.refreshMatches();
          toast.success("Розклад оновлено", { duration: 2500 });
        }}
      >
        ↻
      </button>
    </span>
  );

  const resultsView = (
    <MatchesResults
      bets={bets}
      phone={phone}
      onBack={() => setView("list")}
      onAdd={(x) => m.handleAddToBets(x)}
    />
  );

  /* ── Phone ── */
  if (phone && view === "results")
    return (
      <LogoVersion.Provider value={logoV}>
        <TourLogos.Provider value={tourLogos}>
          <div className="mq4p mq4m mq4t mq4mt">
            {resultsView}
            <p className="mq4t-foot">{FOOT}</p>
            <DataCredit />
          </div>
        </TourLogos.Provider>
      </LogoVersion.Provider>
    );
  if (view === "results")
    return (
      <LogoVersion.Provider value={logoV}>
        <TourLogos.Provider value={tourLogos}>
          <div className="mq4p mq4t mq4mt">
            {resultsView}
            <p className="mq4t-foot">{FOOT}</p>
            <DataCredit />
          </div>
        </TourLogos.Provider>
      </LogoVersion.Provider>
    );
  if (phone)
    return (
      <LogoVersion.Provider value={logoV}>
        <TourLogos.Provider value={tourLogos}>
          <div className="mq4p mq4m mq4t mq4mt">
            <header className="mq4mt-mtop">
              <span>
                <h1>Матчі</h1>
                <p>CS2 і Dota 2 · {dayLabel(today).toLowerCase()}</p>
              </span>
              <button
                type="button"
                className="mq4mt-res"
                onClick={() => setView("results")}
              >
                Результати
              </button>
            </header>
            {eveningCard}
            {tabs("mq4mt-mtabs")}
            {days}
            <span className="mq4mt-mtools">
              {search}
              <button
                type="button"
                className="mq4mt-fbtn"
                onClick={() => setFOpen(true)}
              >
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
                  <path d="M4 6h16M7 12h10M10 18h4" />
                </svg>
                Фільтри{nF > 0 && <i>{nF}</i>}
              </button>
            </span>
            <section className="mq4mt-board is-ph">
              <span className="mq4mt-ph-top">
                {updated}
                <button
                  type="button"
                  className={`mq4mt-multi${multi ? " is-on" : ""}`}
                  aria-pressed={multi}
                  aria-label="Вибрати кілька матчів в експрес"
                  onClick={() => setMulti(!multi)}
                >
                  {multi ? `Експрес · ${exList.length}` : "Вибрати в експрес"}
                </button>
              </span>
              {body}
            </section>
            <p className="mq4t-foot">{FOOT}</p>
            <DataCredit />
            {exBar}
            {exSheet}
            <Dialog open={fOpen} onOpenChange={(o) => !o && setFOpen(false)}>
              <SwipeSheet
                className="mq4p-dialog mq4t-dlg mq4a-dlg mq4mt-fs"
                onClose={() => setFOpen(false)}
              >
                <div className="mq4t-dlg-body">
                  <div className="mq4t-dlg-head">
                    <span>
                      <span className="mq4t-lab is-xs">Матчі</span>
                      <DialogTitle>Фільтри</DialogTitle>
                    </span>
                    <DialogClose className="mq4p-round" aria-label="Закрити">
                      ✕
                    </DialogClose>
                  </div>
                  <DialogDescription className="mq4t-sr">
                    Фільтри розкладу
                  </DialogDescription>
                  {filterBody}
                </div>
                <div className="mq4t-dlg-foot">
                  <button
                    type="button"
                    className="mq4p-btn is-outline"
                    onClick={() => setF(NO_FILTERS)}
                  >
                    Скинути
                  </button>
                  <button
                    type="button"
                    className="mq4p-btn is-green"
                    onClick={() => setFOpen(false)}
                  >
                    Показати {nShown} {matchesW(nShown)}
                  </button>
                </div>
              </SwipeSheet>
            </Dialog>
            <Dialog open={!!selMatch} onOpenChange={(o) => !o && setSel(null)}>
              <SwipeSheet
                className="mq4p-dialog mq4t-dlg mq4a-dlg mq4mt-ds"
                onClose={() => setSel(null)}
              >
                <DialogTitle className="mq4t-sr">
                  {selMatch ? `${selMatch.team1} — ${selMatch.team2}` : "Матч"}
                </DialogTitle>
                <DialogDescription className="mq4t-sr">
                  Деталі матчу
                </DialogDescription>
                <div className="mq4t-dlg-body">{detail}</div>
              </SwipeSheet>
            </Dialog>
          </div>
        </TourLogos.Provider>
      </LogoVersion.Provider>
    );

  /* ── Web ── */
  return (
    <LogoVersion.Provider value={logoV}>
      <TourLogos.Provider value={tourLogos}>
        <div className="mq4p mq4t mq4mt">
          <div className="mq4t-head mq4mt-head">
            <span>
              <h1>Матчі</h1>
              <span className="mq4t-cap">
                Розклад CS2 і Dota 2 з вашими позначками з «Ризиків», прогнозами
                Telegram і записами. Коефіцієнти й голоси — з відкритих джерел.
              </span>
            </span>
            <button
              type="button"
              className="mq4mt-res"
              onClick={() => setView("results")}
            >
              Результати
            </button>
          </div>
          {eveningCard}
          <section className="mq4mt-board" aria-label="Розклад">
            {tabs("mq4t-notch mq4mt-notch")}
            <div className="mq4mt-wtop">
              <span>
                <h2>Розклад</h2>
                {updated}
              </span>
              {search}
            </div>
            <div className="mq4mt-bar">
              {days}
              <span className="mq4mt-bar-r">
                <span className="mq4mt-gseg" role="group" aria-label="Гра">
                  {(
                    [
                      ["all", "Усі ігри"],
                      ["CS2", "CS2"],
                      ["Dota2", "Dota 2"],
                    ] as const
                  ).map(([k, l]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={f.game === k}
                      onClick={() => setF({ ...f, game: k })}
                    >
                      {l}
                    </button>
                  ))}
                </span>
                <button
                  type="button"
                  className="mq4mt-fbtn"
                  aria-expanded={fOpen}
                  onClick={() => setFOpen(!fOpen)}
                >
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
                    <path d="M4 6h16M7 12h10M10 18h4" />
                  </svg>
                  Фільтри{nF > 0 && <i>{nF}</i>}
                </button>
              </span>
            </div>
            {fOpen && (
              <div className="mq4mt-fpan">
                {filterBody}
                <span className="mq4mt-fpan-f">
                  <button
                    type="button"
                    className="mq4a-lnk is-b"
                    onClick={() => setF(NO_FILTERS)}
                  >
                    Скинути
                  </button>
                </span>
              </div>
            )}
            <div className={`mq4mt-split${selMatch ? " has-d" : ""}`}>
              {body}
              {selMatch && <aside className="mq4mt-side">{detail}</aside>}
            </div>
          </section>
          <p className="mq4t-foot">{FOOT}</p>
          <DataCredit />
          {exBar}
        </div>
      </TourLogos.Provider>
    </LogoVersion.Provider>
  );
}
