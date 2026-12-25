import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useData } from "@/contexts/DataContext";
import { googleSheetsRiskyTeamsService } from "@/lib/googleSheetsRiskyTeams";
import { UserDataService } from "@/lib/userDataService";
import { fetchTodaysAndUpcomingMatches } from "@/lib/csApi";
import { fetchDota2Matches } from "@/lib/dota2Api";
import type { BaseApiMatch } from "@/lib/matchTypes";
import { teamNamesMatch } from "@/lib/riskyTeamsMatcher";
import type { Bet } from "@/types/betting";
import {
  DEFAULT_STATUSES,
  FALLBACK,
  checkBet,
  gameKey,
  migrateStatus,
  teamKey,
  teamStats,
  todayIso,
  type RiskStatus,
  type Team,
  type TeamStats,
} from "./riskModel";

const TEAMS_KEY = "admin_risky_teams";
const STATUS_KEY = "risk_statuses";
const AT_KEY = "risk_updated_at";

const readJson = <T>(k: string): T | null => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
};

export interface UpcomingMatch {
  id: string;
  date: string;
  team1: string;
  team2: string;
  game: "cs2" | "dota2";
  tournament: string;
  change1: string | null;
  change2: string | null;
}
export interface TeamView {
  team: Team;
  key: string;
  status: RiskStatus;
  stats: TeamStats;
  next: UpcomingMatch | null;
  /** a pending record breaks this status's rule */
  violation: Bet | null;
  /** a suggestion based on records after the mark */
  advice: "doubt" | "promote" | null;
  rosterChanged: string | null;
}
export interface Attention {
  kind: "violation" | "doubt" | "roster" | "promote";
  view: TeamView;
  text: string;
  title: string;
}

function toUpcoming(m: BaseApiMatch, game: "cs2" | "dota2"): UpcomingMatch {
  return {
    id: `${game}:${m.id}`,
    date: m.date,
    team1: m.nameTeam1,
    team2: m.nameTeam2,
    game,
    tournament: m.tournament || "",
    change1: m.lastChangeDateTeam1,
    change2: m.lastChangeDateTeam2,
  };
}

export function useRiskV4() {
  const { bets } = useData();
  const [teams, setTeams] = useState<Team[]>([]);
  const [statuses, setStatusesState] = useState<RiskStatus[]>(DEFAULT_STATUSES);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [matches, setMatches] = useState<UpcomingMatch[]>([]);
  const ready = useRef(false);
  const teamsRef = useRef(teams);
  teamsRef.current = teams;
  const statusesRef = useRef(statuses);
  statusesRef.current = statuses;

  // Persist: device + account (debounced).
  const syncTimer = useRef<number | null>(null);
  const persist = useCallback((t: Team[], s: RiskStatus[]) => {
    const at = new Date().toISOString();
    try {
      localStorage.setItem(TEAMS_KEY, JSON.stringify(t));
      localStorage.setItem(STATUS_KEY, JSON.stringify(s));
      localStorage.setItem(AT_KEY, at);
    } catch {
      /* storage full: account copy still goes */
    }
    if (syncTimer.current) window.clearTimeout(syncTimer.current);
    syncTimer.current = window.setTimeout(() => {
      UserDataService.saveUserPrefs({
        preferences: { riskRegistry: { teams: t, statuses: s, at } },
      }).catch(() => {});
    }, 800);
  }, []);

  const commit = useCallback(
    (t: Team[], s: RiskStatus[] = statusesRef.current) => {
      setTeams(t);
      setStatusesState(s);
      teamsRef.current = t;
      statusesRef.current = s;
      persist(t, s);
    },
    [persist],
  );

  // Load: device, then the account copy if it is newer, else the old source.
  useEffect(() => {
    let alive = true;
    const localStatuses = readJson<RiskStatus[]>(STATUS_KEY);
    const st = localStatuses?.length ? localStatuses : DEFAULT_STATUSES;
    const normalize = (list: Team[], s: RiskStatus[]) =>
      list.map((t) => ({
        ...t,
        game: gameKey(t.game) === "dota2" ? "Дота" : "CS",
        status: migrateStatus(t.status, s),
        tags: t.tags || [],
      }));
    const local = readJson<Team[]>(TEAMS_KEY);
    const localAt = localStorage.getItem(AT_KEY) || "";
    const apply = (list: Team[], s: RiskStatus[]) => {
      if (!alive) return;
      const n = normalize(list, s);
      setTeams(n);
      setStatusesState(s);
      teamsRef.current = n;
      statusesRef.current = s;
      ready.current = true;
      setLoaded(true);
      // keep the migrated statuses on the device
      try {
        localStorage.setItem(TEAMS_KEY, JSON.stringify(n));
        localStorage.setItem(STATUS_KEY, JSON.stringify(s));
      } catch {
        /* ignore */
      }
    };
    if (local) apply(local, st);
    UserDataService.fetchUserPrefs()
      .then(async (res) => {
        const rr = (
          res?.preferences as
            | {
                riskRegistry?: {
                  teams?: Team[];
                  statuses?: RiskStatus[];
                  at?: string;
                };
              }
            | undefined
        )?.riskRegistry;
        if (rr?.teams && rr.at && rr.at > localAt) {
          apply(rr.teams, rr.statuses?.length ? rr.statuses : st);
          try {
            localStorage.setItem(AT_KEY, rr.at);
          } catch {
            /* ignore */
          }
          return;
        }
        if (!local) {
          const remote = await googleSheetsRiskyTeamsService.fetchRiskyTeams();
          apply(remote as Team[], st);
        }
      })
      .catch(async () => {
        if (local) return;
        try {
          const remote = await googleSheetsRiskyTeamsService.fetchRiskyTeams();
          apply(remote as Team[], st);
        } catch {
          if (alive) {
            setFailed(true);
            setLoaded(true);
          }
        }
      });
    return () => {
      alive = false;
    };
  }, []);

  // Temporary statuses that ended go back to their fallback.
  useEffect(() => {
    if (!loaded) return;
    const today = todayIso();
    const ended = teams.filter((t) => t.until && t.until < today);
    if (!ended.length) return;
    const at = new Date().toISOString();
    commit(
      teams.map((t) => {
        if (!t.until || t.until >= today) return t;
        const to = migrateStatus(t.untilNext || FALLBACK, statuses);
        return {
          ...t,
          status: to,
          until: null,
          untilNext: null,
          since: at,
          history: [
            ...(t.history || []),
            { at, from: t.status, to, reason: "Термін статусу минув" },
          ],
        };
      }),
    );
    toast(
      `${ended.length === 1 ? ended[0].name : `${ended.length} команди`}: тимчасовий статус завершився`,
    );
  }, [loaded, teams, statuses, commit]);

  // Logos for teams without one.
  const logoTried = useRef(new Set<string>());
  useEffect(() => {
    const miss = teams.filter(
      (t) => !t.logo && !logoTried.current.has(teamKey(t)),
    );
    if (!miss.length) return;
    miss.forEach((t) => logoTried.current.add(teamKey(t)));
    googleSheetsRiskyTeamsService
      .resolveLogos(miss.map((t) => ({ name: t.name, game: t.game })))
      .then((map) => {
        if (!Object.values(map).some(Boolean)) return;
        setTeams((prev) =>
          prev.map((t) =>
            !t.logo && map[t.name] ? { ...t, logo: map[t.name] } : t,
          ),
        );
      })
      .catch(() => {});
  }, [teams]);

  // Upcoming matches (cached lists from the Matches screen).
  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      fetchTodaysAndUpcomingMatches(false),
      fetchDota2Matches(false),
    ]).then(([cs, dota]) => {
      if (!alive) return;
      const now = Date.now() - 3 * 3600_000;
      const list = [
        ...(cs.status === "fulfilled"
          ? cs.value.map((m) => toUpcoming(m, "cs2"))
          : []),
        ...(dota.status === "fulfilled"
          ? dota.value.map((m) => toUpcoming(m, "dota2"))
          : []),
      ].filter((m) => Date.parse(m.date) >= now);
      list.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
      setMatches(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  const byName = useMemo(
    () => new Map(statuses.map((s) => [s.name, s])),
    [statuses],
  );

  // where a team that keeps winning goes: the «good» status without conditions,
  // whatever the user has named it
  const goodName =
    statuses.find((s) => s.level === "good" && !s.conds.length)?.name || "";

  const views = useMemo((): TeamView[] => {
    return teams.map((t) => {
      const status =
        byName.get(t.status) || byName.get(FALLBACK) || statuses[0];
      const stats = teamStats(t, bets);
      const g = gameKey(t.game);
      const next =
        matches.find(
          (m) =>
            m.game === g &&
            (teamNamesMatch(m.team1, t.name) ||
              teamNamesMatch(m.team2, t.name)),
        ) || null;
      const violation =
        stats.bets.find(
          (b) => b.result === "Pending" && checkBet(status, b, t) === "violate",
        ) || null;
      let advice: TeamView["advice"] = null;
      if (
        (status.level === "block" || status.level === "warn") &&
        stats.afterOn >= 2 &&
        stats.afterWins > stats.afterLosses
      )
        advice = "doubt";
      else if (
        goodName &&
        status.level !== "block" &&
        status.level !== "good" &&
        stats.on.length >= 3 &&
        stats.on.filter((b) => b.result === "Win").length >=
          Math.ceil(stats.on.length * 0.7)
      )
        advice = "promote";
      let rosterChanged: string | null = null;
      if (next) {
        const ch = teamNamesMatch(next.team1, t.name)
          ? next.change1
          : next.change2;
        if (ch && Date.now() - Date.parse(ch) < 21 * 86_400_000)
          rosterChanged = ch;
      }
      return {
        team: t,
        key: teamKey(t),
        status,
        stats,
        next,
        violation,
        advice,
        rosterChanged,
      };
    });
  }, [teams, byName, statuses, bets, matches, goodName]);

  const attention = useMemo((): Attention[] => {
    const out: Attention[] = [];
    for (const v of views) {
      if (v.violation)
        out.push({
          kind: "violation",
          view: v,
          title: v.violation.match,
          text: "",
        });
      else if (v.advice === "doubt")
        out.push({ kind: "doubt", view: v, title: v.team.name, text: "" });
      else if (v.rosterChanged)
        out.push({ kind: "roster", view: v, title: v.team.name, text: "" });
      else if (v.advice === "promote")
        out.push({ kind: "promote", view: v, title: v.team.name, text: "" });
    }
    const order = { violation: 0, doubt: 1, roster: 2, promote: 3 };
    return out.sort((a, b) => order[a.kind] - order[b.kind]);
  }, [views]);

  const soon = useMemo(() => {
    const limit = Date.now() + 36 * 3600_000;
    const list = matches.filter((m) => Date.parse(m.date) <= limit);
    const hits = list.filter((m) =>
      teams.some(
        (t) =>
          gameKey(t.game) === m.game &&
          (teamNamesMatch(m.team1, t.name) || teamNamesMatch(m.team2, t.name)),
      ),
    );
    const quiet = hits.filter((m) =>
      views.every(
        (v) =>
          gameKey(v.team.game) !== m.game ||
          !(
            teamNamesMatch(m.team1, v.team.name) ||
            teamNamesMatch(m.team2, v.team.name)
          ) ||
          v.status.level === "good",
      ),
    );
    return { n: hits.length, quiet: quiet.length };
  }, [matches, teams, views]);

  // ── Actions ──
  const addTeam = useCallback(
    (t: Team) => {
      const at = new Date().toISOString();
      const fresh: Team = {
        ...t,
        since: at,
        addedAt: at,
        history: [{ at, from: null, to: t.status }],
      };
      commit([fresh, ...teamsRef.current]);
      googleSheetsRiskyTeamsService
        .addTeamAndGet(t.name, t.game, t.status, t.notes)
        .then((r) => {
          if (!r?.id) return;
          commit(
            teamsRef.current.map((x) =>
              teamKey(x) === teamKey(fresh) ? { ...x, _apiId: r.id } : x,
            ),
          );
        })
        .catch(() => {});
    },
    [commit],
  );
  const updateTeam = useCallback(
    (key: string, patch: Partial<Team>, reason?: string) => {
      const at = new Date().toISOString();
      commit(
        teamsRef.current.map((t) => {
          if (teamKey(t) !== key) return t;
          const moved = patch.status && patch.status !== t.status;
          return {
            ...t,
            ...patch,
            ...(moved
              ? {
                  since: at,
                  history: [
                    ...(t.history || []),
                    { at, from: t.status, to: patch.status!, reason },
                  ],
                }
              : {}),
          };
        }),
      );
    },
    [commit],
  );
  const removeTeam = useCallback(
    (key: string) => {
      const t = teamsRef.current.find((x) => teamKey(x) === key);
      commit(teamsRef.current.filter((x) => teamKey(x) !== key));
      if (t?._apiId)
        googleSheetsRiskyTeamsService.removeTeam(t._apiId).catch(() => {});
      return t || null;
    },
    [commit],
  );
  const restoreTeam = useCallback(
    (t: Team) =>
      commit([t, ...teamsRef.current.filter((x) => teamKey(x) !== teamKey(t))]),
    [commit],
  );
  /** Save statuses; `renames` maps old name → new name so teams follow. */
  const saveStatuses = useCallback(
    (
      next: RiskStatus[],
      renames: Record<string, string> = {},
      moveTo: Record<string, string> = {},
    ) => {
      const t = teamsRef.current.map((x) => {
        const to = moveTo[x.status] || renames[x.status];
        return to ? { ...x, status: to } : x;
      });
      commit(t, next);
    },
    [commit],
  );
  const importTeams = useCallback(
    (list: Team[], mode: "merge" | "replace") => {
      const s = statusesRef.current;
      const at = new Date().toISOString();
      const norm = list.map((t) => ({
        ...t,
        game: gameKey(t.game) === "dota2" ? "Дота" : "CS",
        status: migrateStatus(t.status, s),
        tags: t.tags || [],
      }));
      if (mode === "replace") {
        commit(norm.map((t) => ({ ...t, since: at, addedAt: at })));
        return { added: norm.length, changed: 0 };
      }
      const map = new Map(teamsRef.current.map((t) => [teamKey(t), t]));
      let added = 0;
      let changed = 0;
      for (const t of norm) {
        const old = map.get(teamKey(t));
        if (!old) {
          map.set(teamKey(t), { ...t, since: at, addedAt: at });
          added++;
        } else if (
          old.status !== t.status ||
          (t.notes && old.notes !== t.notes)
        ) {
          map.set(teamKey(t), {
            ...old,
            status: t.status,
            notes: t.notes || old.notes,
            since: old.status !== t.status ? at : old.since,
            history:
              old.status !== t.status
                ? [
                    ...(old.history || []),
                    { at, from: old.status, to: t.status, reason: "Імпорт" },
                  ]
                : old.history,
          });
          changed++;
        }
      }
      commit([...map.values()]);
      return { added, changed };
    },
    [commit],
  );

  const updatedAt = useMemo(() => {
    let max = "";
    for (const t of teams) {
      const h =
        t.history?.[t.history.length - 1]?.at || t.since || t.addedAt || "";
      if (h > max) max = h;
    }
    return max || null;
  }, [teams]);

  return {
    loaded,
    failed,
    teams,
    statuses,
    goodName,
    views,
    attention,
    soon,
    matches,
    updatedAt,
    addTeam,
    updateTeam,
    removeTeam,
    restoreTeam,
    saveStatuses,
    importTeams,
  };
}
export type RiskVM = ReturnType<typeof useRiskV4>;
