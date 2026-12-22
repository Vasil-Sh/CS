// «Додати запис» v4 (макети «Додати запис» · веб і мобільна).
// The form logic (validation, strategy rules, tilt pause, saving) stays in
// useBettingForm; this file is only the new look on top of it.
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import {
  useBettingForm,
  type CS2BettingFormProps,
  type MatchPrefillData,
} from "@/hooks/useBettingForm";
import { useMatches, type Match } from "@/hooks/useMatches";
import type { Bet } from "@/types/betting";
import type { Goal as FullGoal } from "@/hooks/useGoals";
import { UserDataService } from "@/lib/userDataService";
import { calcKellyCriterion } from "@/lib/betCalculations";
import { colorOfStatus, levelOfStatus } from "@/components/risk/v4/riskModel";
import {
  readSources,
  readTrust,
  statsOf as tgStats,
  type TgGroup,
} from "@/components/telegram/v4/tgModel";
import { cardVm } from "@/components/goals/v4/goalsModel";
import { markOf } from "@/components/matches/v4/matchesV4Model";
import {
  scheduleDate,
  scheduleTime,
} from "@/components/matches/matchScheduleModel";
import { LogoVersion, useLogosFor } from "@/components/journal/v4/teamLogos";
import {
  StrategyBlockDialog,
  StrategyWarnDialog,
} from "@/components/betting-form/StrategyStates";
import {
  checksOf,
  expressStakes,
  HC_LINES,
  headStats,
  isMapMarket,
  lastStake,
  levelOfConf,
  lineLabel,
  marketOf,
  money,
  moneyR,
  num,
  o2,
  ordinal,
  parseNum,
  pct,
  pickShort,
  pickText,
  quickMarkets,
  quickStakes,
  shortTeam,
  signed,
  stamp,
  streakText,
  teamHistory,
  whenText,
  worst,
  type MarketKey,
} from "./addV4Model";
import { Checks, ChecksFold, Ico, Logo, Pair } from "./AddV4Parts";
import {
  ConfidencePick,
  GoalList,
  MarketsDialog,
  Pop,
  SourceList,
  StrategyList,
  type SourceRow,
} from "./AddV4Pickers";
import "@/components/profile/v4/ProfileV4.css";
import "@/components/telegram/v4/TelegramV4.css";
import "./AddV4.css";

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
const FOOT =
  "Запис — ваша особиста нотатка. MatchIQ — інструмент обліку, не букмекер: не приймає ставки й не зберігає кошти. 21+ · Відповідальна гра: ліміти в Профілі.";

const sameTeam = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();
const tsOf = (m: Match) => new Date(m.date).getTime();
const fmtOf = (m: Match) => m.matchType.toUpperCase();
const prefillOf = (m: Match): MatchPrefillData => {
  const t = scheduleTime(m.date);
  return {
    team1: m.team1,
    team2: m.team2,
    tournament: m.context,
    format: m.matchType,
    date: scheduleDate(m.date),
    time: t === "—" ? undefined : t,
    matchUrl: m.url || "",
    logoTeam1: m.logoTeam1,
    logoTeam2: m.logoTeam2,
    tournamentLogo: m.tournamentLogo,
    game: m.game,
  };
};
const oddsStr = (n: number) => (n > 1 ? n.toFixed(2) : "");

interface Saved {
  title: string;
  sub: string;
  again: MatchPrefillData | null;
}

export interface AddV4Props extends CS2BettingFormProps {
  username: string;
  bets: Bet[];
  bank: { uah: number; usd: number };
  onJournal: () => void;
  onEditBank: () => void;
}

export default function AddV4(p: AddV4Props) {
  const phone = useIsPhone();
  const navigate = useNavigate();
  const [saved, setSaved] = useState<Saved | null>(null);
  const snap = useRef<Saved | null>(null);
  const h = useBettingForm({
    prefillData: p.prefillData,
    onPrefillConsumed: p.onPrefillConsumed,
    expressMatchesData: p.expressMatchesData,
    onExpressMatchesConsumed: p.onExpressMatchesConsumed,
    onRecordAdded: () => {
      p.onRecordAdded?.();
      if (snap.current) setSaved(snap.current);
    },
  });
  const m = useMatches();
  const d = h.formData;
  const set = useCallback(
    (patch: Partial<typeof d>) =>
      h.setFormData((prev) => ({ ...prev, ...patch })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [h.setFormData],
  );
  const user = p.username;
  const express = d.betCategory === "Експрес";
  const C = d.currency;
  const bank = C === "USD" ? p.bank.usd : p.bank.uah;
  const bets = p.bets;

  /* ── matches nearby ── */
  const [q, setQ] = useState("");
  const [gameF, setGameF] = useState<"all" | "CS2" | "Dota2">("all");
  const [picked, setPicked] = useState<Match | null>(null);
  const [now] = useState(() => Date.now());
  const upcoming = useMemo(
    () =>
      m.matches
        .filter(
          (x) =>
            x.team1 &&
            x.team2 &&
            x.matchStatus !== "finished" &&
            x.matchStatus !== "cancelled" &&
            tsOf(x) > now - 3 * 3600000,
        )
        .sort((a, b) => tsOf(a) - tsOf(b)),
    [m.matches, now],
  );
  const isUrl = /^(https?:\/\/|www\.|hltv\.org|tips\.gg)/i.test(q.trim());
  const nearest = useMemo(() => {
    const s = q.trim().toLowerCase();
    const inEx = (x: Match) =>
      h.expressEvents.some(
        (e) =>
          e.match.toLowerCase() === `${x.team1} vs ${x.team2}`.toLowerCase(),
      );
    return upcoming
      .filter((x) => gameF === "all" || x.game === gameF)
      .filter((x) => !inEx(x))
      .filter(
        (x) =>
          !s ||
          isUrl ||
          `${x.team1} ${x.team2} ${x.context}`.toLowerCase().includes(s),
      )
      .slice(0, isUrl ? 0 : s ? 6 : 4);
  }, [upcoming, q, gameF, isUrl, h.expressEvents]);
  const logoV = useLogosFor(
    [
      ...nearest.flatMap((x) => [
        { name: x.team1, game: x.game },
        { name: x.team2, game: x.game },
      ]),
      { name: d.team1, game: d.game },
      { name: d.team2, game: d.game },
      ...h.expressEvents.flatMap((e) =>
        e.match.split(" vs ").map((n) => ({ name: n, game: e.game })),
      ),
    ].filter((x) => x.name),
  );
  // a match that came from «Матчі» (or «Повторити»): find it for odds and marks
  useEffect(() => {
    if (!d.team1 || !d.team2) {
      setPicked(null);
      return;
    }
    if (
      picked &&
      sameTeam(picked.team1, d.team1) &&
      sameTeam(picked.team2, d.team2)
    )
      return;
    const f = upcoming.find(
      (x) => sameTeam(x.team1, d.team1) && sameTeam(x.team2, d.team2),
    );
    setPicked(f || null);
  }, [d.team1, d.team2, upcoming, picked]);
  const mark = (team: string, game: string) =>
    markOf(m.getTeamRiskInfo(team, game as "CS2" | "Dota2"), team);
  const oddsFor = (team: string) =>
    picked
      ? sameTeam(team, picked.team1)
        ? picked.odds.team1
        : sameTeam(team, picked.team2)
          ? picked.odds.team2
          : 0
      : 0;

  /* ── defaults from the last record ── */
  const last = useMemo(
    () => [...bets].sort((a, b) => stamp(b) - stamp(a))[0] || null,
    [bets],
  );
  const lastAmt = useMemo(() => lastStake(bets), [bets]);
  const filledFromLast = useRef(false);
  useEffect(() => {
    if (filledFromLast.current || !last) return;
    filledFromLast.current = true;
    const goals = h.activeGoals;
    if (!d.goalId && last.goalId && goals.some((g) => g.id === last.goalId))
      set({ goalId: last.goalId });
    if (!h.source && last.id) {
      const s = readSources(user)[String(last.id)];
      if (s) h.setSource(s);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last, h.activeGoals]);

  /* ── picking ── */
  const pickMatch = (x: Match) => {
    h.applyMatch(prefillOf(x));
    setPicked(x);
    setQ("");
    setManual(false);
  };
  const market = marketOf(d.betType);
  const pickTeam = (team: string) => {
    const bt0 = d.betType || "Match Winner";
    // a handicap belongs to its team: the other team gets the mirrored line
    const hc = bt0.match(/^Handicap ([+-])(\d\.5)$/);
    const other = d.selection && !sameTeam(d.selection, team);
    const bt =
      hc && other ? `Handicap ${hc[1] === "-" ? "+" : "-"}${hc[2]}` : bt0;
    const o = bt === "Match Winner" ? oddsFor(team) : 0;
    set({
      selection: team,
      betType: bt,
      // odds typed for the other team don't fit this one
      ...(o ? { odds: oddsStr(o) } : other ? { odds: "" } : {}),
    });
  };
  const pickMarket = (k: MarketKey) => {
    const sel = d.selection || d.team1;
    const bt =
      k === "win"
        ? "Match Winner"
        : k === "hc"
          ? `Handicap ${sameTeam(sel, d.team1) ? "-1.5" : "+1.5"}`
          : k === "tot"
            ? "Total Maps Over 2.5"
            : `Map${k.slice(3)}_MapWinner`;
    const fromMatch =
      d.odds &&
      oddsFor(sel) &&
      Math.abs(parseNum(d.odds) - oddsFor(sel)) < 0.001;
    set({
      betType: bt,
      selection: sel,
      ...(k === "win" && oddsFor(sel)
        ? { odds: oddsStr(oddsFor(sel)) }
        : k !== "win" && fromMatch
          ? { odds: "" }
          : {}),
    });
  };

  /* ── manual match ── */
  const [manual, setManual] = useState(false);
  const [mt, setMt] = useState({
    team1: "",
    team2: "",
    game: "CS2" as "CS2" | "Dota2",
    date: d.date,
    format: "BO3",
  });
  const teamNames = useMemo(
    () =>
      (h.availableTeams || [])
        .filter((t) =>
          mt.game === "Dota2"
            ? /dota|дота/i.test(t.game)
            : /cs|кс/i.test(t.game),
        )
        .map((t) => t.name),
    [h.availableTeams, mt.game],
  );
  const manualOk =
    mt.team1.trim() && mt.team2.trim() && !sameTeam(mt.team1, mt.team2);
  const applyManual = () => {
    if (!manualOk) return;
    const pf: MatchPrefillData = {
      team1: mt.team1.trim(),
      team2: mt.team2.trim(),
      tournament: "",
      format: mt.format,
      date: mt.date,
      game: mt.game,
    };
    if (express) {
      h.pushExpressEvent({
        match: `${pf.team1} vs ${pf.team2}`,
        betType: "Match Winner",
        selection: pf.team1,
        odds: "",
        game: pf.game,
      });
      setEditEv(h.expressEvents.length);
    } else {
      h.applyMatch(pf);
      setPicked(null);
    }
    setManual(false);
    setMt((s) => ({ ...s, team1: "", team2: "" }));
  };

  /* ── «Новий матч» for a single: link or fields, bound to the form ── */
  const [link, setLink] = useState("");
  const [linkRes, setLinkRes] = useState<null | "ok" | "bad">(null);
  const [okBanner, setOkBanner] = useState(false);
  const [editTeams, setEditTeams] = useState(false);
  const [editWhen, setEditWhen] = useState(false);
  const [mtime, setMtime] = useState("");
  const linkTimer = useRef<number | undefined>(undefined);
  const looksLink = (v: string) =>
    /hltv\.org\/matches\/|dota2|tips\.gg|https?:\/\//i.test(v.trim());
  const runLink = async (url: string) => {
    const r = await h.parseMatchFromUrl(url.trim(), true);
    if (!r) {
      setLinkRes("bad");
      return;
    }
    const x = upcoming.find(
      (m) => sameTeam(m.team1, r.team1) && sameTeam(m.team2, r.team2),
    );
    if (x) {
      // the match is in «Матчі»: take it with odds and time
      pickMatch(x);
      set({ matchUrl: url.trim() });
      resetManual();
      return;
    }
    setLinkRes("ok");
    setOkBanner(true);
    setEditTeams(false);
  };
  const onLink = (v: string) => {
    setLink(v);
    setLinkRes(null);
    window.clearTimeout(linkTimer.current);
    if (looksLink(v))
      linkTimer.current = window.setTimeout(() => void runLink(v), 400);
  };
  const openManual = (withLink = "") => {
    setManual(true);
    setPicked(null);
    set({
      team1: "",
      team2: "",
      tournament: "",
      matchUrl: "",
      selection: "",
      betType: "",
      odds: "",
    });
    h.prefillLogosRef.current = {};
    setEditTeams(!withLink);
    setEditWhen(false);
    setLink(withLink);
    setLinkRes(null);
    setOkBanner(false);
    setQ("");
    if (withLink) void runLink(withLink);
  };
  const resetManual = () => {
    setManual(false);
    setLink("");
    setLinkRes(null);
    setOkBanner(false);
    setEditTeams(false);
    setEditWhen(false);
  };
  const backToSearch = () => {
    resetManual();
    set({
      team1: "",
      team2: "",
      tournament: "",
      matchUrl: "",
      selection: "",
      betType: "",
      odds: "",
    });
  };
  useEffect(() => {
    h.prefillTimeRef.current = mtime || undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mtime]);

  /* ── express ── */
  const [editEv, setEditEv] = useState<number | null>(null);
  const [evMkt, setEvMkt] = useState<number | null>(null);
  const [clearAsk, setClearAsk] = useState(false);
  // what the sum and currency were before a goal changed them
  const preGoal = useRef<{ currency: typeof d.currency; stake: string } | null>(
    null,
  );
  const addEvent = (x: Match, team: string) => {
    const o = sameTeam(team, x.team1) ? x.odds.team1 : x.odds.team2;
    const ok = h.pushExpressEvent({
      match: `${x.team1} vs ${x.team2}`,
      betType: "Match Winner",
      selection: team,
      odds: oddsStr(o),
      game: x.game,
      logoTeam1: x.logoTeam1,
      logoTeam2: x.logoTeam2,
    });
    if (ok) setQ("");
  };
  const evMatch = (i: number) => {
    const ev = h.expressEvents[i];
    if (!ev) return null;
    const [a, b] = ev.match.split(" vs ");
    return (
      upcoming.find(
        (x) => sameTeam(x.team1, a) && sameTeam(x.team2, b || ""),
      ) || null
    );
  };
  // events from «Матчі» come without odds: take them from the schedule once
  const oddsFilled = useRef(false);
  useEffect(() => {
    if (oddsFilled.current || !upcoming.length || !h.expressEvents.length)
      return;
    oddsFilled.current = true;
    h.expressEvents.forEach((ev, i) => {
      if (ev.odds) return;
      const x = evMatch(i);
      const o = x
        ? sameTeam(ev.selection, x.team1)
          ? x.odds.team1
          : x.odds.team2
        : 0;
      if (o > 1) h.updateExpressEvent(i, "odds", oddsStr(o));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upcoming.length, h.expressEvents.length]);
  const changeCategory = (cat: "Ординар" | "Експрес") => {
    if (cat === d.betCategory) return;
    if (cat === "Ординар" && h.expressEvents.length > 1) {
      if (!window.confirm("Перейти до ординара? Події експресу буде очищено."))
        return;
    }
    if (cat === "Експрес" && d.team1 && d.team2 && d.selection && d.odds) {
      // the single becomes the first event
      h.pushExpressEvent({
        match: `${d.team1} vs ${d.team2}`,
        betType: d.betType || "Match Winner",
        selection: d.selection,
        odds: d.odds,
        game: d.game,
        logoTeam1: h.prefillLogosRef.current.logoTeam1,
        logoTeam2: h.prefillLogosRef.current.logoTeam2,
      });
      set({
        team1: "",
        team2: "",
        selection: "",
        betType: "",
        odds: "",
        betCategory: cat,
      });
      return;
    }
    if (cat === "Ординар") {
      const ev = h.expressEvents[0];
      if (ev) {
        const [a, b] = ev.match.split(" vs ");
        h.applyMatch({
          team1: a,
          team2: b || "",
          tournament: "",
          format: d.format,
          date: d.date,
          game: (ev.game as "CS2" | "Dota2") || "CS2",
          logoTeam1: ev.logoTeam1,
          logoTeam2: ev.logoTeam2,
        });
        window.setTimeout(
          () =>
            set({
              selection: ev.selection,
              betType: ev.betType,
              odds: ev.odds,
            }),
          0,
        );
      }
      h.expressEvents.forEach(() => h.removeExpressEvent(0));
    }
    set({ betCategory: cat });
  };

  /* ── numbers ── */
  const odds = express ? h.totalExpressOdds : parseNum(d.odds);
  const stake = parseNum(d.stake);
  const okNums =
    Number.isFinite(odds) && odds > 1 && Number.isFinite(stake) && stake > 0;
  const payout = okNums ? stake * odds : 0;
  const profit = okNums ? payout - stake : 0;
  const overBank = bank > 0 && stake > bank;
  const share = bank > 0 && stake > 0 ? (stake / bank) * 100 : 0;
  const breakeven = odds > 1 ? 100 / odds : 0;
  const kelly = useMemo(() => {
    const k = calcKellyCriterion(
      d.betCategory,
      h.expressEvents,
      d.odds,
      d.confidence,
      bank,
      h.maxStakePercent,
    );
    return k && !k.isNegative ? k.halfKellyAmount : 0;
  }, [
    d.betCategory,
    h.expressEvents,
    d.odds,
    d.confidence,
    bank,
    h.maxStakePercent,
  ]);
  const stakes = express
    ? expressStakes(bank)
    : quickStakes(lastAmt, bank, kelly);

  /* ── strategy, goal, source ── */
  const stats = useMemo(
    () => headStats(bets, h.primaryStrategy),
    [bets, h.primaryStrategy],
  );
  const goals = h.activeGoals as unknown as FullGoal[];
  const goal = goals.find((g) => g.id === d.goalId) || null;
  const goalVm = goal ? cardVm(goal, bets, 0) : null;
  const goalAdd =
    goal && goal.type === "amount" && goal.targetAmount && profit > 0
      ? `цей виграш додасть +${pct((profit / goal.targetAmount) * 100)}`
      : goalVm?.sub || "";
  const groups = useMemo(
    () =>
      user
        ? UserDataService.getUserData<TgGroup[]>(user, "tg_groups", []) || []
        : [],
    [user],
  );
  const trust = useMemo(() => (user ? readTrust(user) : {}), [user]);
  const sourceRows: SourceRow[] = useMemo(() => {
    const src = user ? readSources(user) : {};
    return groups
      .map((g) => {
        const key = g._backendId || g.id;
        const mine = bets.filter((b) => src[String(b.id)] === key);
        const s = tgStats(mine);
        return {
          key,
          g,
          trust: trust[key],
          mine: { n: mine.length, roi: s.roi },
        };
      })
      .sort((a, b) => (b.mine.roi ?? -999) - (a.mine.roi ?? -999));
  }, [groups, trust, bets, user]);
  const ownStats = useMemo(() => {
    const src = user ? readSources(user) : {};
    const mine = bets.filter((b) => src[String(b.id)] === "own");
    return { n: mine.length, roi: tgStats(mine).roi };
  }, [bets, user]);
  const srcRow = sourceRows.find((r) => r.key === h.source) || null;
  const srcName = h.source === "own" ? "Власний аналіз" : srcRow?.g.name || "";

  /* ── checks ── */
  const risky = (d.riskyTeams || []).map((t) => ({
    name: t.name,
    status: t.status,
    level: levelOfStatus(t.status),
    notes: t.notes,
  }));
  const selTeams = express
    ? h.expressEvents.map((e) => e.selection)
    : [d.selection];
  const checks = checksOf({
    strategy: h.primaryStrategy,
    violations: h.strategyViolations,
    odds,
    format: d.format,
    todayN: stats.today,
    express,
    risky: risky.map((r) => ({
      ...r,
      // in an express the team you bet on is the one that matters
      name: r.name,
    })),
    selection: express
      ? selTeams.find((s) => risky.some((r) => sameTeam(r.name, s))) || ""
      : d.selection,
    tilt: {
      blocked: h.tiltBlock.blocked,
      minutesLeft: h.tiltBlock.minutesLeft,
      losses: h.tiltBlock.losses,
    },
    last3: stats.last7.slice(-3).reverse(),
    source: srcRow
      ? {
          name: srcRow.g.name,
          trust: srcRow.trust,
          roi: srcRow.mine.n
            ? `ваш вибір з каналу ${srcRow.mine.roi != null ? `${srcRow.mine.roi > 0 ? "+" : ""}${Math.round(srcRow.mine.roi)}%` : "—"} · ${srcRow.mine.n} записи${srcRow.mine.n < 10 ? ", мало даних" : ""}`
            : undefined,
        }
      : null,
  });
  if (express && h.expressEvents.length > 1) {
    const names = h.expressEvents.flatMap((e) =>
      e.match.split(" vs ").map((t) => t.trim()),
    );
    const low = names.map((t) => t.toLowerCase());
    const dup = names.find((t, i) => t && low.indexOf(t.toLowerCase()) !== i);
    checks.unshift(
      dup
        ? {
            tone: "warn",
            t: "Події пов’язані",
            s: `${dup} — у двох подіях, перевірте кореляцію`,
          }
        : { tone: "ok", t: "Усі події в різних матчах", s: "кореляції немає" },
    );
  }
  const tone = worst(checks);
  const skipSource = srcRow?.trust === "skip";
  const [skipOk, setSkipOk] = useState(false);
  useEffect(() => setSkipOk(false), [h.source]);
  const hist = !express ? teamHistory(bets, d.selection) : null;

  /* ── saving ── */
  const [error, setError] = useState("");
  const matchReady = express
    ? h.expressEvents.length > 0
    : !!(d.team1.trim() && d.team2.trim() && !sameTeam(d.team1, d.team2));
  const pickReady = express
    ? h.allExpressEventsComplete
    : !!(d.selection && d.betType);
  const canSave =
    matchReady &&
    pickReady &&
    okNums &&
    !overBank &&
    !(skipSource && !skipOk) &&
    !(h.tiltBlock.blocked && !h.tiltOverride) &&
    !h.isSubmitting;
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (h.isSubmitting) return;
    let msg = "";
    if (express && !h.expressEvents.length)
      msg = "Додайте хоча б одну подію до експресу.";
    else if (!express && (!d.team1.trim() || !d.team2.trim()))
      msg = "Оберіть матч.";
    else if (!express && !(d.selection && d.betType))
      msg = "Оберіть команду й ринок для прогнозу.";
    else if (express && !h.allExpressEventsComplete)
      msg = "Заповніть коефіцієнти для кожної події.";
    else if (!okNums)
      msg = "Введіть коефіцієнт більший за 1 та суму більшу за 0.";
    else if (overBank)
      msg = `Сума більша за поточний банк — ${moneyR(bank, C)}.`;
    setError(msg);
    if (msg) return;
    snap.current = express
      ? {
          title: `Експрес · ${h.expressEvents.length} ${h.expressEvents.length < 5 ? "події" : "подій"}`,
          sub: `${money(stake, C)} × ${o2(odds)} · виплата ${moneyR(payout, C)}`,
          again: null,
        }
      : {
          title: `${shortTeam(d.team1)} — ${shortTeam(d.team2)} · ${pickText(d.betType, shortTeam(d.selection), d.format)}`,
          sub: `${money(stake, C)} × ${o2(odds)}`,
          again: {
            team1: d.team1,
            team2: d.team2,
            tournament: d.tournament,
            format: d.format,
            date: d.date,
            time: picked ? prefillOf(picked).time : undefined,
            matchUrl: d.matchUrl,
            logoTeam1: h.prefillLogosRef.current.logoTeam1,
            logoTeam2: h.prefillLogosRef.current.logoTeam2,
            tournamentLogo: h.prefillLogosRef.current.tournamentLogo,
            game: d.game,
          },
        };
    void h.handleSubmit((e || { preventDefault() {} }) as FormEvent);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (canSave) submit();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });
  const clear = () => {
    resetManual();
    h.clearForm();
    setPicked(null);
    setError("");
    setQ("");
  };

  /* ── pickers ── */
  const [pop, setPop] = useState<
    null | "goal" | "strategy" | "source" | "conf"
  >(null);
  const [marketsOpen, setMarketsOpen] = useState(false);
  const closePop = useCallback(() => setPop(null), []);
  const strategyInput = {
    odds: express
      ? h.expressEvents.map((e) => parseNum(e.odds)).filter((o) => o > 0)
      : [parseNum(d.odds)].filter((o) => o > 0),
    format: d.format,
    express,
    events: h.expressEvents.length,
  };
  const confLvl = levelOfConf(d.confidence);
  const ev =
    confLvl && odds > 1 ? (parseNum(d.confidence) / 100) * odds - 1 : null;

  /* ═════════ pieces ═════════ */
  const gameSeg = (
    <span className="mq4ad-gseg" role="group" aria-label="Гра">
      {(
        [
          ["all", "Усі"],
          ["CS2", "CS2"],
          ["Dota2", "Dota 2"],
        ] as const
      ).map(([k, l]) => (
        <button
          key={k}
          type="button"
          aria-pressed={gameF === k}
          onClick={() => setGameF(k)}
        >
          {l}
        </button>
      ))}
    </span>
  );
  const search = (
    <span className="mq4ad-search">
      <i className="mq4ad-sico2">{Ico.search}</i>
      <input
        value={q}
        onChange={(e) => {
          const v = e.target.value;
          if (!express && looksLink(v) && /\/|\.org|\.gg/.test(v))
            openManual(v);
          else setQ(v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && isUrl) {
            e.preventDefault();
            void h.parseMatchFromUrl(q.trim());
          }
        }}
        placeholder={
          express
            ? "Наступна подія: команда або посилання HLTV"
            : "Команда або посилання HLTV / tips.gg"
        }
        aria-label="Пошук матчу"
      />
      {isUrl ? (
        <button
          type="button"
          className="mq4p-btn is-blue mq4ad-parse"
          disabled={h.isParsingMatch}
          onClick={() => void h.parseMatchFromUrl(q.trim())}
        >
          {h.isParsingMatch ? "Розпізнаємо…" : "Розпізнати"}
        </button>
      ) : (
        !phone && !express && gameSeg
      )}
    </span>
  );
  const manualBtn = (
    <button
      type="button"
      className="mq4ad-manual"
      onClick={() => (express ? setManual(true) : openManual())}
    >
      <i>{Ico.plus}</i>
      {phone ? "Вручну" : "Додати матч вручну"}
    </button>
  );
  const markChip = (x: Match) => {
    const ms = [mark(x.team1, x.game), mark(x.team2, x.game)].filter(Boolean);
    const mm = ms.sort((a, b) =>
      a!.level === "block" ? -1 : b!.level === "block" ? 1 : 0,
    )[0];
    if (!mm) return null;
    return (
      <span className={`mq4ad-mk is-${mm.level}`}>
        {shortTeam(mm.team)} · {mm.status}
      </span>
    );
  };
  const matchRow = (x: Match) => {
    const on = !!picked && picked.id === x.id;
    const when = `${whenText(scheduleDate(x.date), undefined, new Date(now)).replace(/^./, (c) => c.toUpperCase())} ${scheduleTime(x.date)}`;
    if (phone)
      return (
        <button
          key={x.id}
          type="button"
          className={`mq4ad-mrow is-ph${on ? " is-on" : ""}`}
          onClick={() => pickMatch(x)}
        >
          <span className="mq4ad-mrow-top">
            <b>{when}</b>
            <span>
              {x.game === "Dota2" ? "Dota 2" : "CS2"} · {fmtOf(x)}
            </span>
          </span>
          <span className="mq4ad-mrow-mid">
            <Pair
              a={{ name: x.team1, logo: x.logoTeam1 }}
              b={{ name: x.team2, logo: x.logoTeam2 }}
              game={x.game}
              size={26}
            />
            <span className="mq4ad-mrow-t">
              <b>
                {x.team1} <em>vs</em> {x.team2}
              </b>
              <span>{x.context}</span>
            </span>
            <span className="mq4ad-odds">
              <i>{o2v(x.odds.team1)}</i>
              <i>{o2v(x.odds.team2)}</i>
            </span>
          </span>
          {markChip(x)}
        </button>
      );
    return (
      <button
        key={x.id}
        type="button"
        className={`mq4ad-mrow${on ? " is-on" : ""}`}
        onClick={() => pickMatch(x)}
      >
        <span className="mq4ad-mrow-w">
          <b>{when}</b>
          <span>
            {x.game === "Dota2" ? "Dota 2" : "CS2"} · {fmtOf(x)}
          </span>
        </span>
        <Pair
          a={{ name: x.team1, logo: x.logoTeam1 }}
          b={{ name: x.team2, logo: x.logoTeam2 }}
          game={x.game}
          size={28}
        />
        <span className="mq4ad-mrow-t">
          <b>
            {x.team1} <em>vs</em> {x.team2}
          </b>
          <span>{x.context}</span>
        </span>
        {markChip(x) || <span />}
        <span className="mq4ad-odds">
          <i>{o2v(x.odds.team1)}</i>
          <i>{o2v(x.odds.team2)}</i>
        </span>
      </button>
    );
  };
  const parsedRow =
    express && d.team1 && d.team2 ? (
      <span className="mq4ad-erow">
        <Pair
          a={{ name: d.team1 }}
          b={{ name: d.team2 }}
          game={d.game}
          size={28}
        />
        <span className="mq4ad-mrow-t">
          <b>
            {d.team1} <em>vs</em> {d.team2}
          </b>
          <span>з посилання · {d.format}</span>
        </span>
        <span className="mq4ad-eadd">
          {[d.team1, d.team2].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                h.pushExpressEvent({
                  match: `${d.team1} vs ${d.team2}`,
                  betType: "Match Winner",
                  selection: t,
                  odds: "",
                  game: d.game,
                });
                setEditEv(h.expressEvents.length);
                set({ team1: "", team2: "", matchUrl: "" });
                setQ("");
              }}
            >
              {shortTeam(t)} <i>{Ico.plus}</i>
            </button>
          ))}
        </span>
      </span>
    ) : null;
  const manualForm = (
    <div className="mq4ad-man">
      <span className="mq4ad-man-h">
        <b>Новий матч</b>
        <button type="button" onClick={() => setManual(false)}>
          ← До пошуку
        </button>
      </span>
      <span className="mq4ad-man-g">
        {(["CS2", "Dota2"] as const).map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={mt.game === g}
            onClick={() => setMt((s) => ({ ...s, game: g }))}
          >
            {mt.game === g && Ico.check} {g === "Dota2" ? "Dota 2" : "CS2"}
          </button>
        ))}
      </span>
      <span className="mq4ad-man-r">
        {(["team1", "team2"] as const).map((k, i) => (
          <label key={k}>
            <span>Команда {i + 1}</span>
            <input
              list="mq4ad-teams"
              value={mt[k]}
              onChange={(e) => setMt((s) => ({ ...s, [k]: e.target.value }))}
              placeholder={i ? "Напр. G2 Esports" : "Напр. Natus Vincere"}
            />
          </label>
        ))}
        <datalist id="mq4ad-teams">
          {teamNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </span>
      <span className="mq4ad-man-r">
        <label>
          <span>Дата</span>
          <input
            type="date"
            value={mt.date}
            onChange={(e) => setMt((s) => ({ ...s, date: e.target.value }))}
          />
        </label>
        <label>
          <span>Формат</span>
          <select
            value={mt.format}
            onChange={(e) => setMt((s) => ({ ...s, format: e.target.value }))}
          >
            {["BO1", "BO2", "BO3", "BO5"].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
      </span>
      {mt.team1 && mt.team2 && sameTeam(mt.team1, mt.team2) && (
        <span className="mq4ad-err">Вкажіть дві різні команди</span>
      )}
      <button
        type="button"
        className="mq4p-btn is-green mq4ad-man-go"
        disabled={!manualOk}
        onClick={applyManual}
      >
        {express ? "Додати подію" : "Обрати матч"}
      </button>
    </div>
  );
  const linkHost = (() => {
    const v = link.toLowerCase();
    return v.includes("dota") ? "D" : v.includes("tips.gg") ? "T" : "H";
  })();
  const fmts = ["BO1", "BO3", "BO5"];
  const nmMarks = [d.team1, d.team2]
    .map((t) => (t ? mark(t, d.game) : null))
    .filter((x): x is NonNullable<typeof x> => !!x);
  const fromLink = linkRes === "ok" && !!d.team1 && !!d.team2;
  const dateTxt = d.date ? d.date.split("-").reverse().join(".") : "";
  const newMatch = (
    <div className="mq4ad-nm">
      <p className="mq4ad-nm-d">
        Матчу немає в списку — вставте посилання на матч, і гра, команди й
        турнір підтягнуться самі. Або заповніть поля вручну.
      </p>
      <span className="mq4ad-nm-f">
        <span className="mq4ad-nm-l">Посилання на матч</span>
        <span
          className={`mq4ad-link${linkRes === "ok" ? " is-ok" : linkRes === "bad" ? " is-bad" : ""}`}
        >
          {link && <i>{linkHost}</i>}
          <input
            value={link}
            onChange={(e) => onLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void runLink(link);
              }
            }}
            placeholder="hltv.org/matches/… або посилання на матч Dota"
            aria-label="Посилання на матч"
            inputMode="url"
          />
          {h.isParsingMatch && <i className="mq4ad-spin is-d" />}
          {link && (
            <button
              type="button"
              aria-label="Очистити посилання"
              onClick={() => {
                setLink("");
                setLinkRes(null);
                setOkBanner(false);
                setEditTeams(true);
              }}
            >
              {Ico.x}
            </button>
          )}
        </span>
        {fromLink && okBanner && (
          <span className="mq4ad-okb" role="status">
            <i>{Ico.check}</i>
            <span>
              <b>Розпізнано:</b> {d.team1} vs {d.team2}
              {d.tournament ? ` · ${d.tournament}` : ""}. Перевірте дату й
              формат.
            </span>
            <button
              type="button"
              aria-label="Закрити"
              onClick={() => setOkBanner(false)}
            >
              {Ico.x}
            </button>
          </span>
        )}
        {linkRes === "bad" && (
          <span className="mq4ad-badb" role="alert">
            Не вдалося розпізнати посилання — заповніть поля нижче.
          </span>
        )}
        <span className="mq4ad-nm-h">
          CS2 — HLTV чи tips.gg, Dota 2 — посилання на матч Dota. Без посилання
          з’явиться вибір гри.
        </span>
      </span>
      {fromLink && !editTeams ? (
        <div className="mq4ad-nm-card">
          <span className="mq4ad-nm-top">
            <span>
              {d.game === "Dota2" ? "Dota 2" : "CS2"}
              {d.tournament ? ` · ${d.tournament}` : ""}
            </span>
            <em>з посилання</em>
          </span>
          <span className="mq4ad-nm-vs">
            <span>
              <Logo name={d.team1} game={d.game} size={26} dark />
              <b>{d.team1}</b>
            </span>
            <i>vs</i>
            <span>
              <Logo name={d.team2} game={d.game} size={26} />
              <b>{d.team2}</b>
            </span>
          </span>
          <span className="mq4ad-nm-when">
            <span>Дата й час</span>
            {editWhen ? (
              <>
                <input
                  type="date"
                  value={d.date}
                  onChange={(e) => set({ date: e.target.value })}
                  aria-label="Дата"
                />
                <span className="mq4ad-time">
                  <input
                    type="time"
                    value={mtime}
                    onChange={(e) => setMtime(e.target.value)}
                    aria-label="Час"
                  />
                  {!mtime && <em aria-hidden="true">--:--</em>}
                </span>
              </>
            ) : (
              <b>
                {dateTxt}
                {mtime ? ` · ${mtime}` : ""}
              </b>
            )}
            <button type="button" onClick={() => setEditWhen((v) => !v)}>
              {editWhen ? "Готово" : "Змінити"}
            </button>
          </span>
          {nmMarks.map((x) => (
            <span key={x.team} className="mq4ad-nm-mk">
              <i className={`is-${x.level}`} />
              <span>
                <b>{x.team}</b> є у вашому реєстрі команд ·{" "}
                <button type="button" onClick={() => navigate("/app/risks")}>
                  Переглянути
                </button>
              </span>
            </span>
          ))}
          <button
            type="button"
            className="mq4ad-nm-edit"
            onClick={() => setEditTeams(true)}
          >
            Редагувати команди чи турнір
          </button>
        </div>
      ) : (
        <div className="mq4ad-nm-fields">
          {!fromLink && (
            <span className="mq4ad-nm-g" role="group" aria-label="Гра">
              {(["CS2", "Dota2"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={d.game === g}
                  onClick={() => set({ game: g })}
                >
                  {g === "Dota2" ? "Dota 2" : "CS2"}
                </button>
              ))}
            </span>
          )}
          <span className="mq4ad-nm-2">
            {(["team1", "team2"] as const).map((k, i) => (
              <label key={k}>
                <span>Команда {i + 1}</span>
                <input
                  list="mq4ad-teams2"
                  value={d[k]}
                  onChange={(e) => set({ [k]: e.target.value })}
                  placeholder={i ? "Напр. G2 Esports" : "Напр. Natus Vincere"}
                />
              </label>
            ))}
            <datalist id="mq4ad-teams2">
              {(h.availableTeams || [])
                .filter((t) =>
                  d.game === "Dota2"
                    ? /dota|дота/i.test(t.game)
                    : /cs|кс/i.test(t.game),
                )
                .map((t) => (
                  <option key={t.name} value={t.name} />
                ))}
            </datalist>
          </span>
          <label className="mq4ad-nm-1">
            <span>Турнір · необов’язково</span>
            <input
              value={d.tournament}
              onChange={(e) => set({ tournament: e.target.value })}
              placeholder="Напр. IEM Katowice"
            />
          </label>
          <span className="mq4ad-nm-2">
            <label>
              <span>Дата</span>
              <input
                type="date"
                value={d.date}
                onChange={(e) => set({ date: e.target.value })}
              />
            </label>
            <label>
              <span>Час · необов’язково</span>
              <span className="mq4ad-time">
                <input
                  type="time"
                  value={mtime}
                  onChange={(e) => setMtime(e.target.value)}
                />
                {!mtime && <em aria-hidden="true">Напр. 19:00</em>}
              </span>
            </label>
          </span>
          {d.team1 && d.team2 && sameTeam(d.team1, d.team2) && (
            <span className="mq4ad-err">Вкажіть дві різні команди</span>
          )}
          {fromLink && (
            <button
              type="button"
              className="mq4ad-nm-edit"
              onClick={() => setEditTeams(false)}
            >
              Готово
            </button>
          )}
        </div>
      )}
      <span className="mq4ad-nm-f">
        <span className="mq4ad-nm-l">Формат</span>
        <span className="mq4ad-nm-fmt" role="group" aria-label="Формат">
          {fmts.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={d.format === f}
              onClick={() => set({ format: f })}
            >
              {f}
            </button>
          ))}
        </span>
      </span>
      <p className="mq4ad-nm-n">
        Матч збережемо лише у вашому записі. Якщо він з’явиться в розділі
        «Матчі», підтягнемо коефіцієнти.
      </p>
    </div>
  );
  const finder = (
    <>
      {manual ? (
        manualForm
      ) : (
        <>
          <span className="mq4ad-find">
            {search}
            {!phone && manualBtn}
          </span>
          {phone && !express && (
            <span className="mq4ad-find-ph">
              {gameSeg}
              {manualBtn}
            </span>
          )}
          {parsedRow}
          {nearest.length > 0 && (
            <span className="mq4ad-lcap">
              <b>
                {express
                  ? "Найближчі матчі · один клік додає подію"
                  : "Найближчі матчі · з розділу «Матчі»"}
              </b>
              {!express && (
                <span>{phone ? "П1 · П2" : "коефіцієнти: П1 · П2"}</span>
              )}
            </span>
          )}
          {express ? (
            <span className="mq4ad-elist">
              {nearest.map((x) => {
                const repeat = h.expressEvents.find((e) =>
                  e.match
                    .split(" vs ")
                    .some((t) => sameTeam(t, x.team1) || sameTeam(t, x.team2)),
                );
                return (
                  <span key={x.id} className="mq4ad-erow">
                    <Pair
                      a={{ name: x.team1, logo: x.logoTeam1 }}
                      b={{ name: x.team2, logo: x.logoTeam2 }}
                      game={x.game}
                      size={phone ? 26 : 30}
                    />
                    <span className="mq4ad-mrow-t">
                      <b>
                        {x.team1} <em>vs</em> {x.team2}
                      </b>
                      <span>
                        {whenText(
                          scheduleDate(x.date),
                          scheduleTime(x.date),
                          new Date(now),
                        )}{" "}
                        · {fmtOf(x)} · {x.context}
                      </span>
                      {repeat && (
                        <span className="mq4ad-ewarn">
                          Той самий учасник, що й у події — перевірте кореляцію
                        </span>
                      )}
                    </span>
                    <span className="mq4ad-eadd">
                      {[x.team1, x.team2].map((t, i) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => addEvent(x, t)}
                        >
                          <span>{shortTeam(t).slice(0, 4).toUpperCase()}</span>
                          <b>{o2v(i ? x.odds.team2 : x.odds.team1)}</b>
                          <i>{Ico.plus}</i>
                        </button>
                      ))}
                    </span>
                  </span>
                );
              })}
            </span>
          ) : (
            <span className="mq4ad-mlist">{nearest.map(matchRow)}</span>
          )}
          {!express && (
            <span className="mq4ad-lfoot">
              <span>
                Вставте посилання з HLTV чи tips.gg — розпізнаємо матч і
                коефіцієнти.
                {!phone && " Немає в списку — додайте вручну."}
              </span>
              <button type="button" onClick={() => navigate("/app/matches")}>
                Усі матчі →
              </button>
            </span>
          )}
          {!nearest.length && !isUrl && q.trim() && (
            <span className="mq4ad-none">
              Матчу «{q.trim()}» немає серед найближчих.{" "}
              <button
                type="button"
                onClick={() => (express ? setManual(true) : openManual())}
              >
                Додати вручну
              </button>
            </span>
          )}
        </>
      )}
    </>
  );

  /* match card (picked) */
  const m1 = d.team1 ? mark(d.team1, d.game) : null;
  const m2 = d.team2 ? mark(d.team2, d.game) : null;
  const timeTxt = picked ? scheduleTime(picked.date) : "";
  const dayTxt = whenText(d.date, undefined, new Date(now));
  const matchCard = (
    <>
      <div className={`mq4ad-mcard${phone ? " is-ph" : ""}`}>
        {[d.team1, d.team2].map((t, i) => {
          const mk = i ? m2 : m1;
          const side = (
            <span className={`mq4ad-mside${i ? " is-rt" : ""}`} key={t + i}>
              <Logo
                src={
                  i
                    ? h.prefillLogosRef.current.logoTeam2
                    : h.prefillLogosRef.current.logoTeam1
                }
                name={t}
                game={d.game}
                size={phone ? 40 : 52}
              />
              <span>
                <b>{t}</b>
                {mk && !phone ? (
                  <span className={`mq4ad-st is-${mk.level}`}>{mk.status}</span>
                ) : (
                  !phone && (
                    <span className="mq4ad-cap2">немає приміток у реєстрі</span>
                  )
                )}
              </span>
            </span>
          );
          return i === 0
            ? [
                side,
                <span className="mq4ad-mmid" key="mid">
                  <b>{timeTxt || dayTxt}</b>
                  <span>
                    {timeTxt ? `${dayTxt} · ` : ""}
                    {d.format}
                  </span>
                </span>,
              ]
            : side;
        })}
      </div>
      <span className="mq4ad-gchips">
        <span className="mq4ad-gchip">
          {d.game === "Dota2" ? "Dota 2" : "CS2"}
        </span>
        {d.tournament && <span className="mq4ad-gchip">{d.tournament}</span>}
        {!phone && <span className="mq4ad-gchip">{d.format}</span>}
        {d.matchUrl && (
          <a
            className="mq4ad-src"
            href={d.matchUrl}
            target="_blank"
            rel="noreferrer"
          >
            {(() => {
              try {
                return new URL(d.matchUrl).hostname.replace(/^www\./, "");
              } catch {
                return "джерело";
              }
            })()}
          </a>
        )}
      </span>
      {[m1, m2]
        .filter(
          (x): x is NonNullable<typeof x> =>
            !!x && x.level !== "good" && x.level !== "remind",
        )
        .map((x) => (
          <span
            key={x.team}
            className={`mq4ad-note is-risk is-${x.level}`}
            // the status's own colour from «Ризики» (e.g. «Раки» red), not a generic yellow
            style={
              colorOfStatus(x.status)
                ? ({ "--st": colorOfStatus(x.status) } as React.CSSProperties)
                : undefined
            }
          >
            <b>
              {shortTeam(x.team)} · {x.status}
            </b>
            <span>
              {x.notes ? `«${x.notes}» · ` : ""}діє, коли ставите на{" "}
              {shortTeam(x.team)}
            </span>
          </span>
        ))}
    </>
  );

  /* prediction */
  const teamTile = (t: string, i: number) => {
    const on = sameTeam(d.selection, t);
    const o = oddsFor(t);
    return (
      <button
        key={t + i}
        type="button"
        className="mq4ad-team"
        aria-pressed={on}
        onClick={() => pickTeam(t)}
      >
        <Logo
          src={
            i
              ? h.prefillLogosRef.current.logoTeam2
              : h.prefillLogosRef.current.logoTeam1
          }
          name={t}
          game={d.game}
          size={phone ? 34 : 40}
        />
        <span>
          <span>{phone ? shortTeam(t) : t}</span>
          <span>{on && phone ? "ваш прогноз" : "перемагає"}</span>
        </span>
        {o > 1 && <b>{o2(o)}</b>}
        {on && <i className="mq4ad-tick">{Ico.check}</i>}
      </button>
    );
  };
  const qm = quickMarkets(d.format, d.game);
  const otherCount =
    d.game === "Dota2" ? 6 : 6 + qm.filter((x) => isMapMarket(x.k)).length * 6;
  const marketChips = (
    <span className="mq4ad-chips">
      {qm.map((x) => (
        <button
          key={x.k}
          type="button"
          aria-pressed={market === x.k}
          onClick={() => pickMarket(x.k)}
        >
          {x.l}
        </button>
      ))}
      <button
        type="button"
        className="mq4ad-more"
        aria-pressed={market === "other"}
        onClick={() => setMarketsOpen(true)}
      >
        {market === "other"
          ? pickText(d.betType, shortTeam(d.selection), d.format)
          : "Інші ринки"}
        <i>+{otherCount}</i>
      </button>
    </span>
  );
  const lines =
    market === "hc" ? (
      <span className="mq4ad-lines">
        <span>Лінія для {shortTeam(d.selection || d.team1)}:</span>
        {HC_LINES.map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={d.betType === `Handicap ${l}`}
            onClick={() => set({ betType: `Handicap ${l}` })}
          >
            {lineLabel(l)}
          </button>
        ))}
      </span>
    ) : market === "tot" ? (
      <span className="mq4ad-lines">
        <span>Карт у матчі:</span>
        {(["Under", "Over"] as const).map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={d.betType === `Total Maps ${l} 2.5`}
            onClick={() => set({ betType: `Total Maps ${l} 2.5` })}
          >
            {l === "Over" ? "Більше 2.5" : "Менше 2.5"}
          </button>
        ))}
      </span>
    ) : null;
  const pickTxt =
    d.betType && d.selection ? pickText(d.betType, d.selection, d.format) : "";

  /* stake */
  const oddsCaption =
    market === "win" && oddsFor(d.selection) ? "з Матчів" : "";
  const oddsInput = (
    <label className="mq4ad-fld">
      <span className="mq4ad-fl">
        <span>{express ? "Загальний коефіцієнт" : "Коефіцієнт"}</span>
        {!phone && (
          <em>
            {express
              ? "порахували самі"
              : oddsCaption
                ? "з Матчів · ваш у букмекера може відрізнятись"
                : "ваш у букмекера"}
          </em>
        )}
      </span>
      <input
        id="odds"
        className="mq4ad-big is-c"
        inputMode="decimal"
        value={express ? (odds > 1 ? o2(odds) : "") : d.odds.replace(".", ",")}
        readOnly={express}
        placeholder="0,00"
        onChange={(e) => set({ odds: e.target.value.replace(",", ".") })}
        aria-label="Коефіцієнт"
      />
    </label>
  );
  const curSeg = (
    <span className="mq4ad-cur" role="group" aria-label="Валюта">
      {(["UAH", "USD"] as const).map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={C === c}
          onClick={() => set({ currency: c })}
        >
          {c === "USD" ? "$" : "₴"}
        </button>
      ))}
    </span>
  );
  const stakeInput = (
    <label className="mq4ad-fld">
      <span className="mq4ad-fl">
        <span>Сума ставки{phone ? `, ${C === "USD" ? "$" : "₴"}` : ""}</span>
      </span>
      <span className="mq4ad-stk">
        <input
          className={`mq4ad-big${phone ? " is-c" : ""}${overBank ? " is-bad" : ""}`}
          inputMode="decimal"
          value={d.stake}
          placeholder="0"
          onChange={(e) => set({ stake: e.target.value.replace(",", ".") })}
          aria-label="Сума ставки"
        />
        {!phone && curSeg}
      </span>
    </label>
  );
  const stakeChips = stakes.length > 0 && (
    <span className="mq4ad-qs">
      {stakes.map((s) => (
        <button
          key={s.hint}
          type="button"
          aria-pressed={stake === s.v}
          onClick={() => set({ stake: String(s.v) })}
        >
          <b>
            {s.l} {C === "USD" ? "$" : "₴"}
          </b>{" "}
          {s.hint}
        </button>
      ))}
    </span>
  );
  const overBankNote = overBank && (
    <span className="mq4ad-err">
      Більше за поточний банк — {moneyR(bank, C)}
    </span>
  );
  /* «Оцінка»: ваша впевненість × коефіцієнт → шанс, EV і сума за Келлі */
  const myP = confLvl ? parseNum(d.confidence) : 0;
  const kellyR = Math.round(kelly);
  const evBox = !express && (
    <div className={`mq4ad-est${confLvl ? "" : " is-hint"}`}>
      {confLvl ? (
        <>
          <span className="mq4ad-est-r">
            <span>
              <span>Шанс, що зайде</span>
              <b>≈ {Math.round(myP)}%</b>
            </span>
            <span>
              <span>Ринок</span>
              <b>{breakeven ? `${Math.round(breakeven)}%` : "—"}</b>
            </span>
            <span className={ev != null ? (ev >= 0 ? "is-g" : "is-r") : ""}>
              <span>EV</span>
              <b>
                {ev != null
                  ? `${ev >= 0 ? "+" : "−"}${Math.abs(Math.round(ev * 100))}%`
                  : "—"}
              </b>
            </span>
          </span>
          {odds > 1 &&
            (kellyR > 0 ? (
              <span className="mq4ad-est-k">
                <span>
                  Келлі ½ за вашою оцінкою: <b>{moneyR(kellyR, C)}</b>
                </span>
                {stake !== kellyR && (
                  <button
                    type="button"
                    onClick={() => set({ stake: String(kellyR) })}
                  >
                    Поставити {moneyR(kellyR, C)}
                  </button>
                )}
              </span>
            ) : (
              <span className="mq4ad-est-k is-r">
                За вашою оцінкою ставка невигідна — EV від’ємний, Келлі радить
                не ставити.
              </span>
            ))}
        </>
      ) : (
        <>
          <span>
            Вкажіть впевненість — порахуємо шанс, що ставка зайде, EV і суму за
            Келлі.
          </span>
          <button type="button" onClick={() => setPop("conf")}>
            Вказати
          </button>
        </>
      )}
    </div>
  );
  const resTiles = (
    <span className="mq4ad-res">
      <span>
        <span>Виплата</span>
        <b>{okNums ? moneyR(payout, C) : "—"}</b>
      </span>
      <span className="is-g">
        <span>Чистий прибуток</span>
        <b>{okNums ? signed(profit, C) : "—"}</b>
      </span>
      <span>
        <span>Частка банку</span>
        <b>{share ? pct(share) : "—"}</b>
      </span>
      <span>
        <span>Беззбитковість</span>
        <b>{breakeven ? `${Math.round(breakeven)}%` : "—"}</b>
      </span>
    </span>
  );

  /* additional */
  const extraField = (
    k: "goal" | "strategy" | "source" | "conf",
    icon: ReactNode,
    label: string,
    value: ReactNode,
    right?: ReactNode,
    below?: ReactNode,
  ) => (
    <span className="mq4ad-xw">
      <button
        type="button"
        className="mq4ad-x"
        aria-haspopup="listbox"
        aria-expanded={pop === k}
        onClick={() => setPop(pop === k ? null : k)}
      >
        <i>{icon}</i>
        <span>
          <span>{label}</span>
          <b>{value}</b>
          {below}
        </span>
        {right}
        {phone && <em>{Ico.chev}</em>}
      </button>
      {!phone && pop === k && popFor(k)}
    </span>
  );
  const confBars = (
    <span className="mq4ad-cbars">
      {Array.from({ length: 10 }, (_, i) => (
        <i key={i} className={i < confLvl ? "is-on" : ""} />
      ))}
    </span>
  );
  const popFor = (k: "goal" | "strategy" | "source" | "conf") => {
    if (k === "goal")
      return (
        <Pop
          open
          phone={phone}
          title="Ціль"
          onClose={closePop}
          foot={
            <>
              <button
                type="button"
                className="mq4p-btn is-outline"
                onClick={() => navigate("/app/goals")}
              >
                Нова ціль
              </button>
              <button
                type="button"
                className="mq4p-btn is-outline"
                onClick={() => navigate("/app/goals")}
              >
                Усі цілі →
              </button>
            </>
          }
        >
          <GoalList
            goals={goals}
            bets={bets}
            value={d.goalId}
            profit={profit}
            onPick={(id) => {
              if (!id) {
                // «Без цілі»: the sum and currency go back to what they were
                const pg = preGoal.current;
                preGoal.current = null;
                set({
                  goalId: "",
                  ...(pg ? { currency: pg.currency, stake: pg.stake } : {}),
                });
                setPop(null);
                return;
              }
              if (!d.goalId)
                preGoal.current = { currency: d.currency, stake: d.stake };
              // a goal with a stake of its own (ladder step, last stake on it)
              // fills the sum
              const st = h.getLastStakeForGoal(id);
              const g = goals.find((x) => x.id === id);
              set({
                goalId: id,
                ...(st ? { stake: st } : {}),
                // a dollar goal counts in dollars: the record follows it
                ...(g?.currency ? { currency: g.currency } : {}),
              });
              setPop(null);
            }}
          />
        </Pop>
      );
    if (k === "strategy")
      return (
        <Pop
          open
          phone={phone}
          title="Стратегія"
          onClose={closePop}
          wide
          foot={
            <>
              <button
                type="button"
                className="mq4p-btn is-outline"
                onClick={() => navigate("/app/strategy")}
              >
                Нова стратегія
              </button>
              <button
                type="button"
                className="mq4p-btn is-outline"
                onClick={() => navigate("/app/strategy")}
              >
                Усі стратегії →
              </button>
            </>
          }
        >
          <StrategyList
            list={h.strategies}
            value={d.strategy}
            input={strategyInput}
            onPick={(n) => {
              h.chooseStrategy(n);
              setPop(null);
            }}
          />
        </Pop>
      );
    if (k === "source")
      return (
        <Pop
          open
          phone={phone}
          title="Джерело прогнозу"
          onClose={closePop}
          foot={
            <button
              type="button"
              className="mq4p-btn is-outline"
              onClick={() => navigate("/app/telegram")}
            >
              Додати канал
            </button>
          }
        >
          <SourceList
            rows={sourceRows}
            value={h.source}
            own={ownStats}
            onPick={(s) => {
              h.setSource(s);
              setPop(null);
            }}
          />
        </Pop>
      );
    return (
      <Pop
        open
        phone={phone}
        title="Впевненість"
        onClose={closePop}
        foot={
          <button
            type="button"
            className="mq4p-btn is-blue mq4ad-done"
            onClick={closePop}
          >
            Готово
          </button>
        }
      >
        <ConfidencePick
          value={d.confidence}
          odds={odds}
          bets={bets}
          onPick={(c) => h.handleConfidenceChange(c)}
        />
      </Pop>
    );
  };
  const strategyRight =
    phone && h.primaryStrategy ? (
      <small
        className={`mq4ad-xr is-${h.strategyViolations.length ? "warn" : "ok"}`}
      >
        {h.strategyViolations.length ? "відхилення" : "у межах"}
      </small>
    ) : null;
  const extraFields = (
    <span className="mq4ad-xs">
      {extraField(
        "goal",
        Ico.target,
        "Ціль",
        goal?.name || "Без цілі",
        phone && goalVm ? (
          <small className="mq4ad-xr">
            {Math.round(Math.min(1, goalVm.ring.p) * 100)}%
          </small>
        ) : null,
      )}
      {extraField(
        "strategy",
        Ico.star,
        "Стратегія",
        d.strategy || "Без стратегії",
        strategyRight,
      )}
      {extraField(
        "source",
        Ico.send,
        "Джерело прогнозу",
        srcName || "Не вказано",
        phone && srcRow?.trust ? (
          <small className="mq4ad-xr">
            {srcRow.trust === "trust"
              ? "Довіряю"
              : srcRow.trust === "careful"
                ? "Обережно"
                : "Не беру"}
          </small>
        ) : null,
      )}
      {extraField(
        "conf",
        Ico.gauge,
        "Впевненість",
        confLvl ? (
          <>
            {confLvl} / 10
            {ev != null
              ? ` · EV ${ev >= 0 ? "+" : "−"}${Math.abs(Math.round(ev * 100))}%`
              : ""}
          </>
        ) : (
          "Не вказано"
        ),
        undefined,
        confLvl ? confBars : null,
      )}
    </span>
  );
  const noteField = (
    <label className="mq4ad-notef">
      <span>Нотатка</span>
      <input
        value={d.notes}
        onChange={(e) => set({ notes: e.target.value })}
        placeholder="Чому ця ставка? Побачите при розрахунку"
      />
    </label>
  );

  /* section head */
  const sec = (
    n: number,
    title: string,
    done: boolean,
    right?: ReactNode,
    off?: boolean,
  ) => (
    <span className={`mq4ad-sh${off ? " is-plain" : ""}`}>
      <i className={done ? "is-done" : off ? "" : "is-cur"}>
        {done ? Ico.check : n}
      </i>
      <b>{title}</b>
      {right && <span className="mq4ad-sh-r">{right}</span>}
    </span>
  );

  /* ticket */
  const ticketPair = (
    <span className="mq4ad-tk-m">
      <Pair
        a={{ name: d.team1, logo: h.prefillLogosRef.current.logoTeam1 }}
        b={{ name: d.team2, logo: h.prefillLogosRef.current.logoTeam2 }}
        game={d.game}
        size={40}
      />
      <span>
        <b>
          {d.team1} — {d.team2}
        </b>
        <span>
          {d.game === "Dota2" ? "Dota 2" : "CS2"} · {d.format} · {dayTxt}
          {timeTxt ? ` ${timeTxt}` : ""}
        </span>
      </span>
    </span>
  );
  const eventsInTicket = (
    <span className="mq4ad-tk-evs">
      {h.expressEvents.map((e, i) => {
        const [a, b] = e.match.split(" vs ");
        return (
          <button
            key={i}
            type="button"
            className={`mq4ad-tk-ev${editEv === i ? " is-on" : ""}`}
            onClick={() => setEditEv(i)}
          >
            <Pair
              a={{ name: a, logo: e.logoTeam1 }}
              b={{ name: b || "", logo: e.logoTeam2 }}
              game={e.game}
              size={28}
            />
            <span>
              <b>{pickText(e.betType, e.selection)}</b>
              <span>
                <i />
                {a} – {b}
              </span>
            </span>
            <em>{e.odds ? o2(parseNum(e.odds)) : "—"}</em>
          </button>
        );
      })}
    </span>
  );
  const allProb = express
    ? h.expressEvents.reduce(
        (s, e) => s * (parseNum(e.odds) > 1 ? 1 / parseNum(e.odds) : 1),
        1,
      )
    : 0;
  const saveLabel = h.isSubmitting
    ? "Збереження…"
    : !express && matchReady && !d.selection
      ? "Оберіть команду"
      : !express && matchReady && !okNums
        ? "Вкажіть коефіцієнт і суму"
        : express
          ? `Зберегти експрес${stake > 0 ? ` · ${moneyR(stake, C)}` : ""}`
          : tone === "bad" && !skipSource
            ? "Зберегти з позначкою"
            : "Зберегти запис";
  const saveHint = !matchReady
    ? "Спершу оберіть матч"
    : !pickReady
      ? express
        ? "Заповніть кожну подію"
        : "Оберіть прогноз"
      : !okNums
        ? "Вкажіть коефіцієнт і суму"
        : overBank
          ? "Сума більша за банк"
          : express
            ? `Запис піде в Журнал одним рядком «Експрес · ${h.expressEvents.length}»`
            : srcName && h.source !== "own"
              ? `Запис піде в Журнал із джерелом «${srcName}»`
              : "Ctrl + Enter — зберегти · запис піде в Журнал зі статусом «Очікує»";
  const skipBox = skipSource && (
    <label className="mq4ad-skip">
      <input
        type="checkbox"
        checked={skipOk}
        onChange={(e) => setSkipOk(e.target.checked)}
      />
      Розумію, зберегти попри позначку
    </label>
  );
  const saveBox = (
    <div className="mq4ad-save">
      {skipBox}
      <button
        type="submit"
        form="mq4ad-form"
        className={`mq4ad-savebtn${tone === "bad" && !skipSource ? " is-gold" : ""}`}
        disabled={!canSave}
      >
        {h.isSubmitting && <i className="mq4ad-spin" />}
        {skipSource ? "Зберегти як відхилення" : saveLabel}
      </button>
      {!phone && !express && (
        <span className="mq4ad-save-r">
          <button
            type="button"
            className="mq4ad-outbtn"
            disabled={!(d.team1 && d.selection && parseNum(d.odds) > 1)}
            onClick={() => changeCategory("Експрес")}
          >
            {Ico.plus} Додати подію · експрес
          </button>
          <button
            type="button"
            className="mq4p-round mq4ad-clr"
            aria-label="Очистити форму"
            title="Очистити"
            onClick={clear}
          >
            {Ico.trash}
          </button>
        </span>
      )}
      <span className="mq4ad-save-h">{saveHint}</span>
    </div>
  );
  const empty = !matchReady;
  const ticketEmpty = (
    <>
      <span className="mq4ad-tk-h">
        <span>
          <span className="mq4ad-lab">Квиток запису</span>
          <b>Тут з’явиться ваш запис</b>
        </span>
      </span>
      <span className="mq4ad-ghost" aria-hidden="true">
        <span className="mq4ad-ghost-r">
          <i />
          <i />
          <span>
            <em />
            <em />
          </span>
        </span>
        <span className="mq4ad-ghost-g">
          <em />
          <em />
        </span>
        <em className="is-g" />
      </span>
      <ol className="mq4ad-steps">
        {[
          ["Оберіть матч", "Пошук, посилання або найближчі"],
          ["Додайте прогноз", "На кого ставите й ринок"],
          ["Вкажіть суму", "Виплату й ризики порахуємо одразу"],
          ["Збережіть", "Запис піде в Журнал зі статусом «Очікує»"],
        ].map(([t, s], i) => (
          <li key={t} className={i === 0 ? "is-cur" : ""}>
            <i>{i + 1}</i>
            <span>
              <b>{t}</b>
              <span>{s}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mq4ad-tk-note">
        Ще до збереження тут видно перевірку стратегії, цілі та статусів команд.
      </p>
    </>
  );
  const ticketFull = (
    <>
      <span className="mq4ad-tk-h">
        <span>
          <span className="mq4ad-lab">Квиток запису</span>
          <b>
            {express
              ? `Експрес · ${h.expressEvents.length} ${h.expressEvents.length === 1 ? "подія" : h.expressEvents.length < 5 ? "події" : "подій"}`
              : "Ординар · 1 подія"}
          </b>
        </span>
        <span className="mq4ad-st is-warn">Очікує</span>
      </span>
      {express ? (
        eventsInTicket
      ) : (
        <>
          {ticketPair}
          <span className="mq4ad-tk-p">
            Прогноз: <b>{pickTxt || "оберіть команду й ринок"}</b>
          </span>
        </>
      )}
      <span className="mq4ad-cut" aria-hidden="true" />
      <span className={`mq4ad-tk-t${express ? " is-3" : ""}`}>
        <span>
          <b>{stake > 0 ? moneyR(stake, C) : "—"}</b>
          <span>Сума</span>
        </span>
        <span>
          <b>{odds > 1 ? o2(odds) : "—"}</b>
          <span>{express ? "Коеф." : "Коефіцієнт"}</span>
        </span>
        <span>
          <b>{okNums ? moneyR(payout, C) : "—"}</b>
          <span>Виплата</span>
        </span>
        {!express && (
          <span>
            <b>{okNums && bank ? moneyR(bank + profit, C) : "—"}</b>
            <span>Банк після виграшу</span>
          </span>
        )}
      </span>
      {express ? (
        <span className="mq4ad-tk-win is-x">
          <span>
            <span>Якщо зайдуть усі</span>
            <b>{okNums ? signed(profit, C) : "—"}</b>
          </span>
          <span className="is-r">
            <span>якщо ні</span>
            <b>{stake > 0 ? `−${moneyR(stake, C)}` : "—"}</b>
          </span>
        </span>
      ) : (
        <span className="mq4ad-tk-win">
          <span>
            <b>Чистий прибуток</b>
            <span>якщо прогноз зайде</span>
          </span>
          <em>{okNums ? signed(profit, C) : "—"}</em>
        </span>
      )}
      {express && h.expressEvents.length > 1 && (
        <span className="mq4ad-tk-ch">
          <span>
            <span>Шанс, що зайдуть усі</span>
            <b>≈ {Math.round(allProb * 100)}%</b>
          </span>
          <i>
            <em style={{ width: `${Math.round(allProb * 100)}%` }} />
          </i>
          <span className="mq4ad-cap2">
            Кожна подія окремо:{" "}
            {h.expressEvents
              .map((e) =>
                parseNum(e.odds) > 1
                  ? `${Math.round(100 / parseNum(e.odds))}%`
                  : "—",
              )
              .join(" · ")}
          </span>
        </span>
      )}
      {checks.length > 0 && (
        <span className="mq4ad-tk-sec">
          <span className="mq4ad-lab">Перевірка перед збереженням</span>
          <Checks list={checks} />
        </span>
      )}
      {hist && (
        <span className="mq4ad-tk-sec">
          <span className="mq4ad-tk-hh">
            <span className="mq4ad-lab">
              Ваша історія з {shortTeam(d.selection)}
            </span>
            <b className={hist.sum >= 0 ? "is-g" : "is-r"}>
              {hist.wins} з {hist.total} · {signed(hist.sum)}
            </b>
          </span>
          <span className="mq4ad-hist">
            {hist.rows.map((r, i) => (
              <span key={i}>
                <span>
                  {r.when} · {r.vs}
                </span>
                <b className={r.p >= 0 ? "is-g" : "is-r"}>{signed(r.p)}</b>
              </span>
            ))}
          </span>
        </span>
      )}
      {error && (
        <p className="mq4ad-err is-box" role="alert">
          {error}
        </p>
      )}
      {saveBox}
    </>
  );
  const ticket = (
    <aside className="mq4ad-tk" aria-label="Квиток запису">
      {empty ? (
        <>
          {ticketEmpty}
          <div className="mq4ad-save">
            <button type="button" className="mq4ad-savebtn" disabled>
              Зберегти запис
            </button>
            <span className="mq4ad-save-h">Спершу оберіть матч</span>
          </div>
        </>
      ) : (
        ticketFull
      )}
    </aside>
  );

  /* express events editor */
  const evCard = (i: number) => {
    const e = h.expressEvents[i];
    const [a, b = ""] = e.match.split(" vs ");
    const x = evMatch(i);
    const mk = [mark(a, e.game || "CS2"), mark(b, e.game || "CS2")].find(
      (k) => k && (k.level === "warn" || k.level === "block"),
    );
    const open = editEv === i;
    const oddsOf = (t: string) =>
      x
        ? sameTeam(t, x.team1)
          ? x.odds.team1
          : sameTeam(t, x.team2)
            ? x.odds.team2
            : 0
        : 0;
    const fmt = x ? fmtOf(x) : d.format;
    return (
      <div key={i} className={`mq4ad-ev${open ? " is-open" : ""}`}>
        <button
          type="button"
          className="mq4ad-ev-h"
          onClick={() => setEditEv(open ? null : i)}
        >
          <i className="mq4ad-ev-n">{i + 1}</i>
          {!phone && (
            <Pair
              a={{ name: a, logo: e.logoTeam1 }}
              b={{ name: b, logo: e.logoTeam2 }}
              game={e.game}
              size={38}
            />
          )}
          <span className="mq4ad-ev-t">
            <b>
              {phone ? (
                <>
                  {shortTeam(a)} – {shortTeam(b)}
                </>
              ) : (
                <>
                  {a} <em>vs</em> {b}
                </>
              )}
              {mk &&
                (phone ? (
                  <i className={`mq4ad-dot is-${mk.level}`} />
                ) : (
                  <span className={`mq4ad-mk is-${mk.level}`}>
                    {shortTeam(mk.team)} · {mk.status}
                  </span>
                ))}
            </b>
            <span>
              <span className="mq4ad-ev-p">
                {phone
                  ? pickShort(e.betType, e.selection)
                  : pickText(e.betType, e.selection, fmt)}
                {phone && " ▾"}
              </span>
              {x
                ? `${whenText(scheduleDate(x.date), scheduleTime(x.date), new Date(now))} · ${phone ? (x.game === "Dota2" ? "Dota 2" : "CS2") : `${fmt} · ${x.context}`}`
                : e.game === "Dota2"
                  ? "Dota 2"
                  : "CS2"}
            </span>
          </span>
          <b className="mq4ad-ev-o">{e.odds ? o2(parseNum(e.odds)) : "—"}</b>
          <span
            role="button"
            tabIndex={0}
            className="mq4ad-ev-x"
            aria-label="Прибрати подію"
            onClick={(ev) => {
              ev.stopPropagation();
              h.removeExpressEvent(i);
              setEditEv(null);
            }}
            onKeyDown={(ev) => {
              if (ev.key === "Enter") {
                ev.stopPropagation();
                h.removeExpressEvent(i);
              }
            }}
          >
            {Ico.x}
          </span>
        </button>
        {open && (
          <div className="mq4ad-ev-b">
            <span className="mq4ad-lab is-d">Хто виграє / що зайде</span>
            <span className="mq4ad-teams">
              {[a, b].map((t, k) => {
                const on = sameTeam(e.selection, t);
                const o = oddsOf(t);
                return (
                  <button
                    key={t + k}
                    type="button"
                    className="mq4ad-team is-sm"
                    aria-pressed={on}
                    onClick={() => {
                      h.updateExpressEvent(i, "selection", t);
                      if (e.betType === "Match Winner" && o > 1)
                        h.updateExpressEvent(i, "odds", oddsStr(o));
                    }}
                  >
                    <Logo
                      src={k ? e.logoTeam2 : e.logoTeam1}
                      name={t}
                      game={e.game}
                      size={30}
                    />
                    <span>
                      <span>{t}</span>
                      <span>перемагає</span>
                    </span>
                    {o > 1 && <b>{o2(o)}</b>}
                    {on && <i className="mq4ad-tick">{Ico.check}</i>}
                  </button>
                );
              })}
            </span>
            <button
              type="button"
              className="mq4ad-pmkt is-ev"
              onClick={() => setEvMkt(i)}
            >
              <span>Ринок</span>
              <b>
                {(() => {
                  const t = pickText(e.betType, e.selection, fmt).replace(
                    `${e.selection} — `,
                    "",
                  );
                  return t.charAt(0).toUpperCase() + t.slice(1);
                })()}
              </b>
              <em>Усі ринки {Ico.chev}</em>
            </button>
            <span className="mq4ad-ev-f">
              <label>
                <span>Коефіцієнт</span>
                <input
                  inputMode="decimal"
                  value={e.odds}
                  placeholder="1,85"
                  onChange={(ev) =>
                    h.updateExpressEvent(
                      i,
                      "odds",
                      ev.target.value.replace(",", "."),
                    )
                  }
                />
              </label>
              <span className="mq4ad-cap2">
                {x && e.betType === "Match Winner" && oddsOf(e.selection) > 1
                  ? `Коефіцієнт підставлено з Матчів · ${o2(oddsOf(e.selection))}`
                  : "Введіть коефіцієнт вашого букмекера"}
              </span>
              <button
                type="button"
                className="mq4ad-done-d"
                onClick={(ev) => {
                  // the card folds up and the keyboard goes away: keep the card
                  // where it was instead of jumping to the list below
                  const card =
                    ev.currentTarget.closest<HTMLElement>(".mq4ad-ev");
                  const top = card?.getBoundingClientRect().top ?? null;
                  (document.activeElement as HTMLElement | null)?.blur?.();
                  setEditEv(null);
                  const keep = () => {
                    if (!card || top == null || !card.isConnected) return;
                    const dy = card.getBoundingClientRect().top - top;
                    if (Math.abs(dy) > 2) window.scrollBy({ top: dy });
                  };
                  requestAnimationFrame(keep);
                  // iOS resizes the viewport a moment later, when the keyboard closes
                  window.setTimeout(keep, 320);
                }}
              >
                Готово
              </button>
            </span>
          </div>
        )}
      </div>
    );
  };

  /* ═════════ layouts ═════════ */
  const head = (
    <>
      <div className="mq4t-head mq4ad-head">
        <span className="mq4ad-head-l">
          <h1>Додати запис</h1>
          {!phone && (
            <span className="mq4ad-tabs" role="group" aria-label="Розділ">
              <button type="button" aria-pressed="true">
                Новий запис
              </button>
              <button type="button" aria-pressed="false" onClick={p.onJournal}>
                Журнал <i>{bets.length}</i>
              </button>
            </span>
          )}
        </span>
        <button
          type="button"
          className="mq4ad-bank"
          aria-label="Банк — відкрити в Профілі"
          onClick={p.onEditBank}
        >
          {phone ? (
            <span>
              <span>Банк</span>
              <b>{moneyR(p.bank.uah)}</b>
            </span>
          ) : (
            <>
              <span>
                <span>Банк · гривні</span>
                <b>{moneyR(p.bank.uah)}</b>
              </span>
              <span>
                <span>Банк · долари</span>
                <b>{moneyR(p.bank.usd, "USD")}</b>
              </span>
            </>
          )}
          <i aria-hidden="true">{Ico.pen}</i>
        </button>
      </div>
      <p className="mq4ad-sub">
        {express
          ? phone
            ? "Експрес: 2–10 подій"
            : "Експрес: додайте 2–10 подій — загальний коефіцієнт і ризик рахуємо самі."
          : phone
            ? "Матч → прогноз → ставка"
            : "Матч → прогноз → ставка. Коефіцієнт, суму й перевірки підставимо самі."}
      </p>
      {phone && (
        <span className="mq4ad-mtabs" role="group" aria-label="Розділ">
          <button type="button" aria-pressed="true">
            Новий запис
          </button>
          <button type="button" aria-pressed="false" onClick={p.onJournal}>
            Журнал · {bets.length}
          </button>
        </span>
      )}
    </>
  );
  const goalTile = goal || goals[0];
  const goalTileVm = goalTile ? cardVm(goalTile, bets, 0) : null;
  const statTiles = (
    <>
      <span className="mq4ad-stat">
        <span className="mq4ad-stat-l">
          <i>{Ico.cal}</i>Сьогодні за стратегією
        </span>
        <span className="mq4ad-stat-v">
          <b>{ordinal(stats.today + 1)} запис</b>
          {stats.limit != null && (
            <span className="mq4ad-stat-r">
              {stats.today + 1}
              <small>/{stats.limit}</small>
            </span>
          )}
        </span>
        <span className="mq4ad-stat-s">
          {stats.strategy
            ? `${stats.strategy}${stats.limit != null ? ` · ліміт ${stats.limit}` : ""}`
            : "основну стратегію не обрано"}
        </span>
      </span>
      <span className="mq4ad-stat">
        <span className="mq4ad-stat-l">
          <i>{Ico.wallet}</i>Банк за 30 днів
        </span>
        <b className={stats.month > 0 ? "is-g" : stats.month < 0 ? "is-r" : ""}>
          {signed(stats.month)}
        </b>
        <span className="mq4ad-stat-s">
          {num(p.bank.uah)} ₴ · у грі {num(stats.pending)} ₴
        </span>
      </span>
      <span className="mq4ad-stat">
        <span className="mq4ad-stat-row">
          <span>
            <span className="mq4ad-stat-l">
              <i>{Ico.pulse}</i>Форма · останні {stats.last7.length || 7}
            </span>
            <b
              className={
                stats.streak.win ? "is-g" : stats.streak.n ? "is-r" : ""
              }
            >
              {streakText(stats.streak)}
            </b>
            <span className="mq4ad-stat-s">
              {stats.plus7} з {stats.last7.length} у плюс
            </span>
          </span>
          {!phone && stats.last7.length > 0 && (
            <span className="mq4ad-form">
              <i className="mq4ad-form-ax" />
              {stats.last7.map((r, i) => (
                <span key={i}>
                  <i className={r === "W" ? "is-w" : "is-l"} />
                </span>
              ))}
            </span>
          )}
        </span>
      </span>
      {!phone && (
        <span className="mq4ad-stat">
          <span className="mq4ad-stat-row">
            <span>
              <span className="mq4ad-stat-l">
                <i>{Ico.target}</i>
                {goalTile
                  ? `Ціль · ${goalTileVm?.of.replace(/^і?з\s*/, "") || goalTile.name}`
                  : "Ціль"}
              </span>
              <b>{goalTileVm ? goalTileVm.val : "—"}</b>
              <span className="mq4ad-stat-s">
                {goalTile ? (goal ? goalAdd : goalTile.name) : "цілі ще немає"}
              </span>
            </span>
            {goalTileVm && (
              <span
                className="mq4ad-ring2"
                style={{ ["--p" as string]: Math.min(1, goalTileVm.ring.p) }}
              >
                <b>{Math.round(Math.min(1, goalTileVm.ring.p) * 100)}%</b>
              </span>
            )}
          </span>
        </span>
      )}
    </>
  );
  const strip = (
    <section
      className={`mq4t-card mq4ad-strip${phone ? " is-ph" : ""}`}
      aria-label="Коротко"
    >
      {statTiles}
      {!phone && (
        <button type="button" className="mq4ad-jr" onClick={p.onJournal}>
          <i>{Ico.book}</i>
          Журнал
        </button>
      )}
    </section>
  );
  const hero = (
    <section className="mq4t-card mq4ad-hero" aria-label="Новий запис">
      <span className="mq4ad-hero-t">
        <span className="mq4ad-lab">Новий запис</span>
        <h2>Три кроки — і рішення в журналі</h2>
        <p>
          Оберіть матч зі списку або додайте вручну. Коефіцієнт, суму як
          минулого разу й перевірку стратегії підставимо самі.
        </p>
      </span>
      <span className="mq4ad-hero-s" aria-hidden="true">
        <span className="mq4ad-hsteps">
          <span className="mq4ad-hline" />
          {[
            [
              <span key="p" className="mq4ad-hpair">
                <span>NA</span>
                <span>G2</span>
              </span>,
              "Матч",
              "з Матчів або вручну",
            ],
            [
              <svg
                key="t"
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#7aa2ff"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="12" r="5" />
                <circle cx="12" cy="12" r="1.5" fill="#7aa2ff" />
              </svg>,
              "Прогноз",
              "команда й ринок",
            ],
            [
              <b key="c" className="mq4ad-hcur">
                ₴
              </b>,
              "Сума",
              "коеф. підставимо",
            ],
          ].map(([ico, t, sub], i) => (
            <span key={i} className="mq4ad-hstep">
              <i style={{ animationDelay: `${i * 1.2}s` }}>{ico}</i>
              <span>
                <b>{t}</b>
                <span>{sub}</span>
              </span>
            </span>
          ))}
        </span>
        <span className="mq4ad-hcard-w">
          <span className="mq4ad-hcard">
            <span>
              <b>Ординар</b>
              <i>Очікує</i>
            </span>
            <span className="is-b">NAVI — перемога</span>
            <span>
              <span>300 ₴ × 1,72</span>
              <b>+216 ₴</b>
            </span>
          </span>
        </span>
      </span>
    </section>
  );
  const notchTabs = (cls: string) => (
    <div className={cls} role="group" aria-label="Тип запису">
      <button
        type="button"
        aria-pressed={!express}
        onClick={() => changeCategory("Ординар")}
      >
        Ординар {!phone && <i>1</i>}
        {phone && !express && <i>1</i>}
      </button>
      <button
        type="button"
        aria-pressed={express}
        onClick={() => changeCategory("Експрес")}
      >
        Експрес{" "}
        <i>
          {express && h.expressEvents.length ? h.expressEvents.length : "2+"}
        </i>
      </button>
      <button
        type="button"
        aria-pressed="false"
        onClick={() => navigate("/app/telegram")}
      >
        З Telegram <i>{Ico.arrow}</i>
      </button>
    </div>
  );

  /* web: the four sections */
  const singleManual = !express && manual;
  const secMatch = (
    <section className="mq4ad-sec">
      {sec(
        1,
        singleManual ? "Новий матч" : "Матч",
        matchReady && !express && !singleManual,
        singleManual ? (
          <button type="button" className="mq4ad-back" onClick={backToSearch}>
            ← До пошуку
          </button>
        ) : matchReady && !express ? (
          <button type="button" className="mq4ad-clrbtn" onClick={clear}>
            {Ico.trash}
            Очистити
          </button>
        ) : (
          <span className="mq4ad-cap2">
            почніть із пошуку — решту заповнимо самі
          </span>
        ),
      )}
      {singleManual ? newMatch : matchReady && !express ? matchCard : finder}
    </section>
  );
  const secPick = (
    <section className="mq4ad-sec">
      {sec(
        2,
        "Прогноз",
        !!pickTxt,
        pickTxt ? (
          <span className="mq4ad-cap2">
            Прогноз: <b>{pickTxt}</b>
          </span>
        ) : undefined,
      )}
      <span className={`mq4ad-teams${d.selection ? "" : " is-ask"}`}>
        {[d.team1, d.team2].map(teamTile)}
      </span>
      {marketChips}
      {lines}
    </section>
  );
  const secStake = (
    <section className="mq4ad-sec">
      {sec(express ? 3 : 3, "Ставка", okNums && !overBank)}
      <span className="mq4ad-oddstake">
        {oddsInput}
        {stakeInput}
      </span>
      {overBankNote}
      {stakeChips}
      {resTiles}
      {evBox}
    </section>
  );
  const secExtra = (
    <section className="mq4ad-sec is-last">
      {sec(
        4,
        "Додатково",
        false,
        <span className="mq4ad-cap2">
          необов’язково{last ? " · підставлено з минулого запису" : ""}
        </span>,
        true,
      )}
      {extraFields}
      {noteField}
    </section>
  );
  const offSec = (n: number, t: string, s: string) => (
    <section className="mq4ad-sec is-off">
      <span className="mq4ad-sh is-off">
        <i>{n}</i>
        <b>{t}</b>
        <span className="mq4ad-cap2">{s}</span>
      </span>
    </section>
  );
  const secEvents = (
    <section className="mq4ad-sec">
      {sec(
        1,
        `Події · ${h.expressEvents.length}`,
        h.expressEvents.length > 1 && h.allExpressEventsComplete,
        <>
          <span className="mq4ad-cap2">виграш — лише якщо зайдуть усі</span>
          {h.expressEvents.length > 0 && (
            <button
              type="button"
              className="mq4ad-clrbtn"
              onClick={() => setClearAsk(true)}
            >
              Очистити
            </button>
          )}
        </>,
      )}
      {h.expressEvents.length > 0 && (
        <span className="mq4ad-hint">
          <i>{Ico.info}</i>
          Натисніть на подію або на синій прогноз — відкриється вибір команди й
          ринку.
        </span>
      )}
      <span className="mq4ad-evs">
        {h.expressEvents.map((_, i) => [
          i > 0 ? (
            <span key={`x${i}`} className="mq4ad-evx" aria-hidden="true">
              ×
            </span>
          ) : null,
          evCard(i),
        ])}
      </span>
      {h.expressEvents.length > 1 && (
        <span className="mq4ad-prod">
          <span>
            {h.expressEvents
              .map((e) => (parseNum(e.odds) > 1 ? o2(parseNum(e.odds)) : "—"))
              .join(" × ")}{" "}
            = <b>{odds > 1 ? o2(odds) : "—"}</b>
          </span>
          <span>
            ймовірність, що зайдуть усі ≈ <b>{Math.round(allProb * 100)}%</b>
          </span>
        </span>
      )}
    </section>
  );
  const secAddEvent = (
    <section className="mq4ad-sec">
      {sec(
        2,
        h.expressEvents.length ? "Додати ще подію" : "Додайте першу подію",
        false,
        <span className="mq4ad-cap2">до 10 подій</span>,
      )}
      {finder}
    </section>
  );

  const form = (children: ReactNode) => (
    <form
      id="mq4ad-form"
      onSubmit={submit}
      noValidate
      className="mq4ad-formwrap"
    >
      {children}
    </form>
  );

  const dialogs = (
    <>
      <StrategyWarnDialog
        open={h.showViolationDialog}
        strategyName={h.primaryStrategy?.name || ""}
        violations={h.strategyViolations}
        onCancel={h.handleViolationCancel}
        onConfirm={h.handleViolationConfirm}
      />
      <StrategyBlockDialog
        open={h.showBlockDialog}
        strategyName={h.primaryStrategy?.name || ""}
        violations={h.strategyViolations}
        onFix={() => {
          h.handleBlockCancel();
          window.setTimeout(
            () => document.getElementById("odds")?.focus(),
            250,
          );
        }}
        onSave={(reason) => void h.handleBlockSave(reason)}
      />
      <MarketsDialog
        open={marketsOpen}
        phone={phone}
        team1={d.team1}
        team2={d.team2}
        game={d.game}
        format={d.format}
        odds1={oddsFor(d.team1) || null}
        odds2={oddsFor(d.team2) || null}
        title={`${shortTeam(d.team1)} vs ${shortTeam(d.team2)} · ${d.game === "Dota2" ? "Dota 2" : "CS2"} · ${d.format}`}
        value={d.betType}
        selection={d.selection}
        onClose={() => setMarketsOpen(false)}
        onPick={(bt, sel) => {
          const o = bt === "Match Winner" ? oddsFor(sel) : 0;
          set({
            betType: bt,
            selection: sel,
            ...(o
              ? { odds: oddsStr(o) }
              : bt !== "Match Winner" && market === "win"
                ? { odds: "" }
                : {}),
          });
        }}
      />
      <Dialog open={clearAsk} onOpenChange={(o) => !o && setClearAsk(false)}>
        <SwipeSheet
          className="mq4p-dialog mq4t-dlg is-narrow mq4ad-clrdlg"
          onClose={() => setClearAsk(false)}
        >
          <div className="mq4t-dlg-body">
            <DialogTitle>Очистити експрес?</DialogTitle>
            <DialogDescription className="mq4ad-clr-d">
              {h.expressEvents.length}{" "}
              {h.expressEvents.length === 1
                ? "подію"
                : h.expressEvents.length < 5
                  ? "події"
                  : "подій"}{" "}
              буде прибрано зі списку. Сума й додаткові поля залишаться.
            </DialogDescription>
          </div>
          <div className="mq4t-dlg-foot is-split">
            <button
              type="button"
              className="mq4p-btn is-outline"
              onClick={() => setClearAsk(false)}
            >
              Скасувати
            </button>
            <button
              type="button"
              className="mq4p-btn is-danger is-solid"
              onClick={() => {
                h.clearExpressEvents();
                setEditEv(null);
                setClearAsk(false);
              }}
            >
              Очистити
            </button>
          </div>
        </SwipeSheet>
      </Dialog>
      {evMkt != null &&
        h.expressEvents[evMkt] &&
        (() => {
          const e = h.expressEvents[evMkt];
          const [ta, tb = ""] = e.match.split(" vs ");
          const x = evMatch(evMkt);
          const fo = (t: string) =>
            x
              ? sameTeam(t, x.team1)
                ? x.odds.team1
                : sameTeam(t, x.team2)
                  ? x.odds.team2
                  : 0
              : 0;
          const fmt = x ? fmtOf(x) : "BO3";
          return (
            <MarketsDialog
              open
              phone={phone}
              team1={ta}
              team2={tb}
              game={e.game || "CS2"}
              format={fmt}
              odds1={fo(ta) || null}
              odds2={fo(tb) || null}
              title={`${shortTeam(ta)} vs ${shortTeam(tb)} · ${e.game === "Dota2" ? "Dota 2" : "CS2"} · ${fmt}`}
              value={e.betType}
              selection={e.selection}
              onClose={() => setEvMkt(null)}
              onPick={(bt, sel) => {
                h.updateExpressEvent(evMkt, "betType", bt);
                h.updateExpressEvent(evMkt, "selection", sel);
                const o = bt === "Match Winner" ? fo(sel) : 0;
                h.updateExpressEvent(evMkt, "odds", o > 1 ? oddsStr(o) : "");
              }}
            />
          );
        })()}
      {phone && pop && popFor(pop)}
      <Dialog open={!!saved} onOpenChange={(o) => !o && setSaved(null)}>
        <DialogContent className="mq4ad-saved" hideCloseButton>
          <span className="mq4ad-saved-i">{Ico.check}</span>
          <DialogTitle>Запис додано</DialogTitle>
          <DialogDescription>
            {saved?.title} · {saved?.sub}
            <br />
            Статус «Очікує» — позначте результат у Журналі
          </DialogDescription>
          <button
            type="button"
            className="mq4ad-savebtn"
            onClick={() => setSaved(null)}
          >
            Новий запис
          </button>
          {saved?.again && (
            <button
              type="button"
              className="mq4ad-outbtn is-l"
              onClick={() => {
                if (saved.again) {
                  h.applyMatch(saved.again);
                  setPicked(null);
                }
                setSaved(null);
              }}
            >
              Ще прогноз на цей матч
            </button>
          )}
          <button
            type="button"
            className="mq4ad-link"
            onClick={() => {
              setSaved(null);
              p.onJournal();
            }}
          >
            Відкрити в журналі →
          </button>
        </DialogContent>
      </Dialog>
    </>
  );

  /* ═════════ phone ═════════ */
  if (phone) {
    const card = (
      n: number,
      title: ReactNode,
      right: ReactNode,
      body: ReactNode,
      done = false,
      cls = "",
    ) => (
      <section className={`mq4ad-pc ${cls}`}>
        <span className="mq4ad-pc-h">
          <i className={done ? "is-done" : ""}>{done ? Ico.check : n}</i>
          <b>{title}</b>
          {right && <span className="mq4ad-pc-r">{right}</span>}
        </span>
        {body}
      </section>
    );
    const singleBody = (
      <>
        {card(
          1,
          singleManual ? "Новий матч" : "Матч",
          singleManual ? (
            <button
              type="button"
              className="mq4ad-plink"
              onClick={backToSearch}
            >
              ← До пошуку
            </button>
          ) : matchReady ? (
            <button
              type="button"
              className="mq4ad-plink"
              onClick={backToSearch}
            >
              Змінити
            </button>
          ) : (
            <span className="mq4ad-cap2">почніть із пошуку</span>
          ),
          singleManual ? newMatch : matchReady ? matchCard : finder,
          matchReady && !singleManual,
        )}
        {matchReady ? (
          card(
            2,
            "Прогноз і ставка",
            <span className="mq4ad-cap2">
              {oddsCaption || (picked && picked.odds.team1 > 1)
                ? "коеф. з Матчів"
                : "коефіцієнт вручну"}
            </span>,
            <>
              <span className={`mq4ad-teams${d.selection ? "" : " is-ask"}`}>
                {[d.team1, d.team2].map(teamTile)}
              </span>
              {!d.selection && (
                <span className="mq4ad-ask">Оберіть, на кого ставите</span>
              )}
              <button
                type="button"
                className="mq4ad-pmkt"
                onClick={() => setMarketsOpen(true)}
              >
                <span>Ринок</span>
                <b>
                  {d.betType
                    ? (() => {
                        const t = pickText(
                          d.betType,
                          d.selection,
                          d.format,
                        ).replace(`${d.selection} — `, "");
                        return t.charAt(0).toUpperCase() + t.slice(1);
                      })()
                    : "Оберіть ринок"}
                </b>
                <em>Усі ринки {Ico.chev}</em>
              </button>
              {lines}
              <span className="mq4ad-psep" />
              <span className="mq4ad-oddstake">
                {oddsInput}
                {stakeInput}
              </span>
              {overBankNote}
              <span className="mq4ad-pcaps">
                <span>{oddsCaption ? "з Матчів" : "з вашої лінії"}</span>
                <span>{share ? `${pct(share)} банку` : ""}</span>
              </span>
              <span className="mq4ad-pres">
                <span>
                  <b>{okNums ? moneyR(payout, C) : "—"}</b>
                  <span>Виплата</span>
                </span>
                <span className="is-g">
                  <b>{okNums ? signed(profit, C) : "—"}</b>
                  <span>Прибуток</span>
                </span>
                <span>
                  <b>{share ? pct(share) : "—"}</b>
                  <span>
                    банку
                    {h.maxStakePercent ? ` · ліміт ${h.maxStakePercent}%` : ""}
                  </span>
                </span>
              </span>
              {evBox}
              <span className="mq4ad-psep" />
              {checks.length > 0 && (
                <ChecksFold
                  tone={tone}
                  label={
                    tone === "ok"
                      ? "Перевірки пройдено"
                      : tone === "warn"
                        ? "Є попередження"
                        : "Поза правилами"
                  }
                  list={checks}
                />
              )}
              {error && (
                <p className="mq4ad-err is-box" role="alert">
                  {error}
                </p>
              )}
              {skipBox}
              <span className="mq4ad-pbtns">
                <button
                  type="button"
                  className="mq4ad-outbtn is-l"
                  disabled={!(d.selection && parseNum(d.odds) > 1)}
                  onClick={() => changeCategory("Експрес")}
                >
                  + Експрес
                </button>
                <button
                  type="submit"
                  form="mq4ad-form"
                  className={`mq4ad-savebtn${tone === "bad" && !skipSource ? " is-gold" : ""}`}
                  disabled={!canSave}
                >
                  {h.isSubmitting && <i className="mq4ad-spin" />}
                  {skipSource ? "Зберегти як відхилення" : saveLabel}
                </button>
              </span>
              <span className="mq4ad-cap2 is-c">
                Додаткове нижче підставлено з минулого запису — можна не чіпати
              </span>
            </>,
            !!pickTxt && okNums,
          )
        ) : (
          <section className="mq4ad-pc is-off">
            <span className="mq4ad-sh is-off">
              <i>2</i>
              <span>
                <b>Прогноз і ставка</b>
                <span className="mq4ad-cap2">
                  команда, ринок і сума — коефіцієнт підставимо з Матчів
                </span>
              </span>
            </span>
            <span className="mq4ad-sh is-off">
              <i>3</i>
              <span>
                <b>Додатково</b>
                <span className="mq4ad-cap2">
                  ціль, стратегія, джерело — підставимо з минулого запису
                </span>
              </span>
            </span>
          </section>
        )}
        {matchReady &&
          card(
            3,
            "Додатково",
            <span className="mq4ad-cap2">з минулого запису</span>,
            <>
              {extraFields}
              {noteField}
            </>,
          )}
        {matchReady ? (
          <details className="mq4ad-ptk">
            <summary>
              <span>
                <span className="mq4ad-lab">Квиток запису · деталі</span>
                <b>Ординар · 1 подія</b>
                <span className="mq4ad-cap2">
                  {stake > 0
                    ? `${moneyR(stake, C)} × ${odds > 1 ? o2(odds) : "—"}`
                    : "сума не вказана"}
                  {okNums ? ` · виплата ${moneyR(payout, C)}` : ""}
                  <br />
                  {tone === "ok" ? "Перевірки пройдено" : "Є попередження"}
                </span>
              </span>
              <span className="mq4ad-st is-warn">Очікує</span>
              <i className="mq4p-round">{Ico.down}</i>
            </summary>
            <div className="mq4ad-ptk-b">
              {ticketPair}
              <span className="mq4ad-tk-p">
                Прогноз: <b>{pickTxt || "—"}</b>
              </span>
              <span className="mq4ad-tk-t">
                <span>
                  <b>{okNums && bank ? moneyR(bank + profit, C) : "—"}</b>
                  <span>Банк після виграшу</span>
                </span>
                <span>
                  <b>{breakeven ? `${Math.round(breakeven)}%` : "—"}</b>
                  <span>Беззбитковість</span>
                </span>
              </span>
              {hist && (
                <span className="mq4ad-tk-sec">
                  <span className="mq4ad-tk-hh">
                    <span className="mq4ad-lab">
                      Історія з {shortTeam(d.selection)}
                    </span>
                    <b className={hist.sum >= 0 ? "is-g" : "is-r"}>
                      {hist.wins} з {hist.total} · {signed(hist.sum)}
                    </b>
                  </span>
                </span>
              )}
            </div>
          </details>
        ) : (
          <aside className="mq4ad-tk is-ph">
            {ticketEmpty}
            <div className="mq4ad-save">
              <button type="button" className="mq4ad-savebtn" disabled>
                Зберегти запис
              </button>
              <span className="mq4ad-save-h">Спершу оберіть матч</span>
            </div>
          </aside>
        )}
      </>
    );
    const exBody = (
      <>
        <section className="mq4ad-pc">
          <span className="mq4ad-pc-h is-col">
            <span>
              <b>
                Експрес · {h.expressEvents.length}{" "}
                {h.expressEvents.length === 1
                  ? "подія"
                  : h.expressEvents.length < 5
                    ? "події"
                    : "подій"}
              </b>
              <span className="mq4ad-cap2">
                натисніть на подію, щоб змінити
              </span>
            </span>
            {h.expressEvents.length > 0 && (
              <button
                type="button"
                className="mq4ad-plink is-d"
                onClick={() => setClearAsk(true)}
              >
                Очистити
              </button>
            )}
          </span>
          <span className="mq4ad-evs is-ph">
            {h.expressEvents.map((_, i) => evCard(i))}
          </span>
          {manual ? (
            manualForm
          ) : (
            <>
              <span className="mq4ad-find">
                <span className="mq4ad-search is-add">
                  <i>{Ico.plus}</i>
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Додати подію або посилання"
                    aria-label="Додати подію"
                  />
                </span>
                {manualBtn}
              </span>
              {parsedRow}
              {nearest.length > 0 && (
                <span className="mq4ad-elist is-ph2">
                  <span className="mq4ad-elist-h">
                    {q.trim()
                      ? "Знайдені матчі"
                      : h.expressEvents.length
                        ? "Додати ще · найближчі матчі"
                        : "Найближчі матчі"}
                    <span>оберіть, на кого ставите</span>
                  </span>
                  {nearest.map((x) => (
                    <span key={x.id} className="mq4ad-erow2">
                      <span className="mq4ad-erow2-t">
                        <Pair
                          a={{ name: x.team1, logo: x.logoTeam1 }}
                          b={{ name: x.team2, logo: x.logoTeam2 }}
                          game={x.game}
                          size={28}
                        />
                        <span className="mq4ad-mrow-t">
                          <b>
                            {shortTeam(x.team1)} <em>vs</em>{" "}
                            {shortTeam(x.team2)}
                          </b>
                          <span>
                            {whenText(
                              scheduleDate(x.date),
                              scheduleTime(x.date),
                              new Date(now),
                            )}{" "}
                            · {x.game === "Dota2" ? "Dota 2" : "CS2"}
                          </span>
                        </span>
                      </span>
                      <span className="mq4ad-eadd2">
                        {[x.team1, x.team2].map((t, i) => {
                          const o = i ? x.odds.team2 : x.odds.team1;
                          return (
                            <button
                              key={t + i}
                              type="button"
                              onClick={() => addEvent(x, t)}
                              aria-label={`Додати: ${t} перемагає`}
                            >
                              <i aria-hidden="true">{Ico.plus}</i>
                              <span>
                                П{i + 1} · {shortTeam(t)}
                              </span>
                              {o > 1 && <b>{o2(o)}</b>}
                            </button>
                          );
                        })}
                      </span>
                    </span>
                  ))}
                  <button
                    type="button"
                    className="mq4ad-tomt"
                    onClick={() => navigate("/app/matches")}
                  >
                    Усі матчі — вибрати кілька в експрес →
                  </button>
                </span>
              )}
            </>
          )}
        </section>
        <section className="mq4ad-pc">
          <span className="mq4ad-pc-h">
            <b>Сума ставки</b>
            <span className="mq4ad-pc-r mq4ad-cap2">
              {share ? `${pct(share)} банку` : ""}
            </span>
          </span>
          <span className={`mq4ad-step${overBank ? " is-bad" : ""}`}>
            <button
              type="button"
              aria-label="Менше"
              onClick={() =>
                set({ stake: String(Math.max(0, (stake || 0) - 50)) })
              }
            >
              {Ico.minus}
            </button>
            <input
              inputMode="decimal"
              value={d.stake}
              placeholder="0"
              onChange={(e) => set({ stake: e.target.value.replace(",", ".") })}
              aria-label="Сума ставки"
            />
            <em>{C === "USD" ? "$" : "₴"}</em>
            <button
              type="button"
              aria-label="Більше"
              onClick={() => set({ stake: String((stake || 0) + 50) })}
            >
              {Ico.plus}
            </button>
          </span>
          <span className="mq4ad-cap2 is-c">
            натисніть на суму, щоб ввести · ± 50 {C === "USD" ? "$" : "₴"}
          </span>
          {overBankNote}
          <span className="mq4ad-xlist">{extraFields}</span>
          {h.strategyViolations.length > 0 && (
            <span className="mq4ad-pwarn">
              <i />
              {h.strategyViolations[0].mode === "block"
                ? "Поза стратегією"
                : "Відхилення"}
              : {h.strategyViolations[0].message}
            </span>
          )}
          {checks.length > 0 && (
            <ChecksFold
              tone={tone}
              label={tone === "ok" ? "Перевірки пройдено" : "Є попередження"}
              list={checks}
            />
          )}
          {error && (
            <p className="mq4ad-err is-box" role="alert">
              {error}
            </p>
          )}
        </section>
        <div className="mq4ad-pbar">
          <span>
            <b>
              {h.expressEvents.length}{" "}
              {h.expressEvents.length === 1
                ? "подія"
                : h.expressEvents.length < 5
                  ? "події"
                  : "подій"}{" "}
              · {odds > 1 ? o2(odds) : "—"} ·{" "}
              {stake > 0 ? moneyR(stake, C) : "—"}
            </b>
            <span>
              зайдуть усі{" "}
              <em className="is-g">{okNums ? signed(profit, C) : "—"}</em> · ні{" "}
              <em className="is-r">
                {stake > 0 ? `−${moneyR(stake, C)}` : "—"}
              </em>
            </span>
          </span>
          <button
            type="submit"
            form="mq4ad-form"
            className={`mq4ad-savebtn${tone === "bad" ? " is-gold" : ""}`}
            disabled={!canSave}
          >
            {h.isSubmitting ? "…" : "Зберегти"}
          </button>
        </div>
      </>
    );
    return (
      <LogoVersion.Provider value={logoV}>
        <div className="mq4p mq4m mq4t mq4ad">
          {head}
          {!express && (empty || singleManual) && hero}
          {notchTabs("mq4ad-ptabs")}
          {!express && !empty && !singleManual && strip}
          {form(express ? exBody : singleBody)}
          <p className="mq4t-foot">{FOOT}</p>
          {dialogs}
        </div>
      </LogoVersion.Provider>
    );
  }

  /* ═════════ web ═════════ */
  return (
    <LogoVersion.Provider value={logoV}>
      <div className="mq4p mq4t mq4ad">
        {head}
        {empty && !express ? hero : strip}
        <section className="mq4ad-board" aria-label="Новий запис">
          {notchTabs("mq4t-notch mq4ad-notch")}
          <div className="mq4ad-grid">
            {form(
              express ? (
                <>
                  {secEvents}
                  {secAddEvent}
                  {h.expressEvents.length > 0 && secStake}
                  {h.expressEvents.length > 0 && secExtra}
                </>
              ) : empty ? (
                <>
                  {secMatch}
                  {offSec(
                    2,
                    "Прогноз",
                    "команди й ринки з’являться після вибору матчу",
                  )}
                  {offSec(
                    3,
                    "Ставка",
                    "коефіцієнт підставимо з Матчів, суму вкажете самі",
                  )}
                  {offSec(
                    4,
                    "Додатково",
                    "ціль, стратегія, джерело — підставимо з минулого запису",
                  )}
                </>
              ) : (
                <>
                  {secMatch}
                  {secPick}
                  {secStake}
                  {secExtra}
                </>
              ),
            )}
            {ticket}
          </div>
        </section>
        <p className="mq4t-foot">{FOOT}</p>
        {dialogs}
      </div>
    </LogoVersion.Provider>
  );
}

const o2v = (n: number | null | undefined) => (n && n > 1 ? o2(n) : "—");
