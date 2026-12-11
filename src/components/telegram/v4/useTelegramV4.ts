import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/DataContext";
import { api } from "@/lib/apiClient";
import { UserDataService } from "@/lib/userDataService";
import type { Bet } from "@/types/betting";
import { fetchPending, type TgPost } from "./tgAdmin";
import {
  gamesOf,
  handleOf,
  readSources,
  readTrust,
  reliability,
  statsOf,
  writeTrust,
  type GameKey,
  type SetStats,
  type TgGroup,
  type Trust,
} from "./tgModel";

/** Old «Telegram» screen kept its own bets per group. */
interface LegacyBet {
  id: string;
  groupId: string;
  date: string;
  match: string;
  betType: string;
  odds: number;
  amount: number;
  result: "Win" | "Loss" | "Pending";
  profit: number;
  createdAt?: number;
}

export interface VerifiedChannel {
  handle: string;
  title: string | null;
  subscribers: number | null;
  settled: number;
  winrate: number | null;
  roi: number | null;
  won?: number;
  lost?: number;
  pending?: number;
  money?: ChannelMoney | null;
}
/** The channel's real money by its bet slips (admin «Гроші каналу за квитками»), in $. */
export interface ChannelMoney {
  profit: number;
  staked: number;
  won: number;
  lost: number;
  wins: number;
  losses: number;
  bets: number;
  open: number;
  openBets: number;
  roi: number | null;
  week: number;
  weekBets: number;
}
interface AdminMoney {
  currency: string;
  profit: number;
  staked: number;
  bets: number;
  won: number;
  lost: number;
  wins: number;
  losses: number;
  open: number;
  openBets: number;
  profitUsd: number | null;
  stakedUsd: number | null;
  week?: { n?: number; profitUsd?: number | null };
}
function moneyOf(rows: AdminMoney[] | undefined): ChannelMoney | null {
  if (!rows?.length) return null;
  const m: ChannelMoney = {
    profit: 0,
    staked: 0,
    won: 0,
    lost: 0,
    wins: 0,
    losses: 0,
    bets: 0,
    open: 0,
    openBets: 0,
    roi: null,
    week: 0,
    weekBets: 0,
  };
  for (const r of rows) {
    const f =
      r.staked > 0 && r.stakedUsd != null
        ? r.stakedUsd / r.staked
        : r.currency === "USD"
          ? 1
          : 0;
    m.profit += r.profitUsd ?? r.profit * f;
    m.staked += r.stakedUsd ?? r.staked * f;
    m.won += r.won * f;
    m.lost += r.lost * f;
    m.open += r.open * f;
    m.wins += r.wins;
    m.losses += r.losses;
    m.bets += r.bets;
    m.openBets += r.openBets;
    m.week += r.week?.profitUsd ?? 0;
    m.weekBets += r.week?.n ?? 0;
  }
  m.roi = m.staked > 0 ? Math.round((m.profit / m.staked) * 100) : null;
  return m;
}
/** A parser source from the admin panel («Telegram-джерела»), admin accounts only. */
export interface CatalogChannel {
  handle: string;
  title: string;
  subscribers: number | null;
  games: GameKey[];
  link: string;
  isPrivate: boolean;
  isTest: boolean;
  settled: number;
  roi: number | null;
  winrate: number | null;
  won: number;
  lost: number;
  pending: number;
  tips: number;
  money: ChannelMoney | null;
}
interface AdminSource {
  handle: string;
  title: string | null;
  subscribers: number | null;
  game: string | null;
  isTest?: boolean;
  invite?: string | null;
  money?: AdminMoney[];
  all?: {
    tips?: number;
    won?: number;
    lost?: number;
    pending?: number;
    roi?: number | null;
    winrate?: number | null;
    ours?: { won?: number; lost?: number; roi?: number | null };
  };
}

export interface TgPromo {
  id: string;
  name: string;
  handle: string;
  subscribers: number | null;
  description: string;
  placement: string;
  game: string;
  url: string;
}

export interface GroupView {
  group: TgGroup;
  key: string;
  handle: string;
  games: GameKey[];
  trust: Trust | null;
  stats: SetStats;
  bets: Bet[];
  channel: VerifiedChannel | null;
  /** The parser's handle of this group (admin catalog), for its tickets and posts. */
  parserHandle: string | null;
}
export interface FeedItem extends TgPost {
  groupKey: string;
}

export interface GroupForm {
  name: string;
  link: string;
  games: GameKey[];
  comment: string;
  privateGroup: boolean;
}

export const groupKey = (g: TgGroup) => g._backendId || g.id;
const gameText = (games: GameKey[]) =>
  games.map((g) => (g === "cs2" ? "CS2" : "Dota 2")).join(", ");

export function useTelegramV4() {
  const { user } = useAuth();
  const username = user?.username || "";
  const isAdmin = user?.role === "admin";
  const [catalog, setCatalog] = useState<CatalogChannel[]>([]);
  const { bets, deleteBet } = useData();

  const [groups, setGroups] = useState<TgGroup[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [legacy, setLegacy] = useState<LegacyBet[]>([]);
  const [trust, setTrustMap] = useState<Record<string, Trust>>({});
  const [sources, setSourcesMap] = useState<Record<string, string>>({});
  const [verified, setVerified] = useState<VerifiedChannel[]>([]);
  const [promos, setPromos] = useState<TgPromo[]>([]);
  const groupsRef = useRef(groups);
  groupsRef.current = groups;

  const persist = useCallback(
    (next: TgGroup[]) => {
      setGroups(next);
      if (username)
        UserDataService.setUserDataSync(username, "tg_groups", next);
    },
    [username],
  );

  // Groups: server first, device copy as a fallback (same as the old screen).
  useEffect(() => {
    if (!username) return;
    let alive = true;
    const local = UserDataService.getUserData<TgGroup[]>(
      username,
      "tg_groups",
      [],
    );
    setLegacy(
      UserDataService.getUserData<LegacyBet[]>(username, "tg_bets", []),
    );
    setTrustMap(readTrust(username));
    setSourcesMap(readSources(username));
    api
      .get<TgGroup[]>("/telegram-groups")
      .then(async (remote) => {
        if (!alive) return;
        if (Array.isArray(remote) && remote.length) {
          persist(remote);
          return;
        }
        persist(local);
        const seeded: TgGroup[] = [];
        for (const g of local) {
          try {
            const b = await api.post<{ id: string }>("/telegram-groups", {
              name: g.name,
              link: g.link || "",
              hasChannel: g.hasChannel,
              comment: g.comment || "",
              game: g.game || "",
            });
            seeded.push({ ...g, _backendId: b.id });
          } catch {
            seeded.push(g);
          }
        }
        if (alive && seeded.some((g) => g._backendId)) persist(seeded);
      })
      .catch(() => alive && persist(local))
      .finally(() => alive && setLoaded(true));
    // Account copy of trust & sources (another device may have set them).
    UserDataService.fetchUserPrefs()
      .then((res) => {
        if (!alive) return;
        const pr = (res?.preferences || {}) as {
          tgTrust?: Record<string, Trust>;
          betSources?: Record<string, string>;
        };
        if (pr.tgTrust && typeof pr.tgTrust === "object") {
          const merged = { ...pr.tgTrust, ...readTrust(username) };
          UserDataService.setUserDataSync(username, "tg_trust", merged);
          setTrustMap(merged);
        }
        if (pr.betSources && typeof pr.betSources === "object") {
          const merged = { ...pr.betSources, ...readSources(username) };
          UserDataService.setUserDataSync(username, "bet_sources", merged);
          setSourcesMap(merged);
        }
      })
      .catch(() => {});
    api
      .get<{ channels: VerifiedChannel[] }>("/tg/verified-channels")
      .then((r) => alive && setVerified(r?.channels || []))
      .catch(() => {});
    api
      .get<{ telegram?: TgPromo[] }>("/ads/placements")
      .then(
        (r) =>
          alive &&
          setPromos(
            (r?.telegram || []).filter((p) => p.placement === "telegram-top"),
          ),
      )
      .catch(() => {});
    if (isAdmin)
      api
        .get<{ channels?: AdminSource[] }>("/admin/tg-sources")
        .then((r) => {
          if (!alive) return;
          setCatalog(
            (r?.channels || []).map((c) => {
              const ours = c.all?.ours;
              const oursN = (ours?.won || 0) + (ours?.lost || 0);
              const n = (c.all?.won || 0) + (c.all?.lost || 0);
              const isPrivate = !!c.invite;
              return {
                handle: c.handle,
                title: c.title || `@${c.handle}`,
                subscribers: c.subscribers ?? null,
                games:
                  c.game === "cs2"
                    ? ["cs2"]
                    : c.game === "dota2"
                      ? ["dota2"]
                      : ["cs2", "dota2"],
                link: isPrivate
                  ? `https://t.me/+${c.invite}`
                  : `https://t.me/${c.handle}`,
                isPrivate,
                isTest: !!c.isTest,
                settled: oursN || n,
                won: oursN ? ours?.won || 0 : c.all?.won || 0,
                lost: oursN ? ours?.lost || 0 : c.all?.lost || 0,
                pending: c.all?.pending || 0,
                tips: c.all?.tips || 0,
                money: moneyOf(c.money),
                roi:
                  oursN && ours?.roi != null ? ours.roi : (c.all?.roi ?? null),
                winrate: c.all?.winrate ?? null,
              };
            }),
          );
        })
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, [username, persist, isAdmin]);

  // Keep sources fresh when «Додати запис» writes one in another tab/screen.
  useEffect(() => {
    const sync = () => username && setSourcesMap(readSources(username));
    window.addEventListener("mq-sources", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("mq-sources", sync);
      window.removeEventListener("storage", sync);
    };
  }, [username]);

  const setTrust = useCallback(
    (key: string, value: Trust | null) => {
      setTrustMap((prev) => {
        const next = { ...prev };
        if (value) next[key] = value;
        else delete next[key];
        writeTrust(username, next);
        return next;
      });
    },
    [username],
  );

  const setSources = useCallback(
    (patch: Record<string, string | null>) => {
      setSourcesMap((prev) => {
        const next = { ...prev };
        for (const [id, v] of Object.entries(patch)) {
          if (v) next[id] = v;
          else delete next[id];
        }
        UserDataService.setUserDataSync(username, "bet_sources", next);
        UserDataService.saveUserPrefs({
          preferences: { betSources: next },
        }).catch(() => {});
        return next;
      });
    },
    [username],
  );

  const views = useMemo((): GroupView[] => {
    const byHandle = new Map(
      verified.map((c) => [c.handle.toLowerCase(), c] as const),
    );
    // Admin: every parser source counts as «Канал загалом», not only verified ones.
    for (const c of catalog)
      if ((c.settled || c.money) && !byHandle.has(c.handle.toLowerCase()))
        byHandle.set(c.handle.toLowerCase(), {
          handle: c.handle,
          title: c.title,
          subscribers: c.subscribers,
          settled: c.settled,
          winrate:
            c.won + c.lost
              ? Math.round((c.won / (c.won + c.lost)) * 100)
              : c.winrate,
          roi: c.roi,
          won: c.won,
          lost: c.lost,
          pending: c.pending,
          money: c.money,
        });
    return groups.map((g) => {
      const key = groupKey(g);
      const own = bets.filter((b) => {
        const s = b.id != null ? sources[String(b.id)] : undefined;
        return s === key || s === g.id;
      });
      const old: Bet[] = legacy
        .filter((b) => b.groupId === g.id || b.groupId === key)
        .map((b) => ({
          id: `tg-${b.id}`,
          match: b.match,
          betType: b.betType,
          odds: b.odds,
          amount: b.amount,
          date: b.date,
          result: b.result,
          profit: b.profit,
        }));
      const all = [...own, ...old];
      const handle = handleOf(g.link);
      const link = (g.link || "").toLowerCase();
      const cat = catalog.find(
        (c) =>
          (handle && c.handle.toLowerCase() === handle.toLowerCase()) ||
          c.link.toLowerCase() === link,
      );
      return {
        parserHandle: cat?.handle || null,
        group: g,
        key,
        handle,
        games: gamesOf(g),
        trust: trust[key] || null,
        stats: statsOf(all),
        bets: all,
        channel:
          (cat && byHandle.get(cat.handle.toLowerCase())) ||
          (handle ? byHandle.get(handle.toLowerCase()) || null : null),
      };
    });
  }, [groups, bets, sources, legacy, trust, verified, catalog]);

  // «Свіжі прогнози»: open tips the parser read in the user's groups (admin only for now).
  const [feed, setFeed] = useState<FeedItem[] | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  useEffect(() => {
    if (username)
      setSkipped(
        UserDataService.getUserData<string[]>(username, "tg_skipped", []) || [],
      );
  }, [username]);
  const feedKey = views
    .filter((v) => v.parserHandle)
    .map((v) => `${v.key}:${v.parserHandle}`)
    .join(",");
  useEffect(() => {
    if (!isAdmin || !feedKey) {
      setFeed(isAdmin && catalog.length ? [] : null);
      return;
    }
    let alive = true;
    const pairs = feedKey
      .split(",")
      .slice(0, 12)
      .map((x) => {
        const i = x.lastIndexOf(":");
        return [x.slice(0, i), x.slice(i + 1)] as const;
      });
    Promise.all(
      pairs.map(([key, h]) =>
        fetchPending(h)
          .then((ps) =>
            ps
              .filter((p) => p.kind === "bet" && !p.deletedAt)
              .map((p) => ({ ...p, groupKey: key })),
          )
          .catch(() => [] as FeedItem[]),
      ),
    ).then((lists) => {
      if (!alive) return;
      setFeed(
        lists
          .flat()
          .sort((a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt)),
      );
    });
    return () => {
      alive = false;
    };
  }, [isAdmin, feedKey, catalog.length]);
  const skip = useCallback(
    (ids: string[]) => {
      setSkipped((prev) => {
        const next = [...new Set([...prev, ...ids])].slice(-500);
        UserDataService.setUserDataSync(username, "tg_skipped", next);
        return next;
      });
    },
    [username],
  );

  // Records by source: from groups, own analysis, none.
  const split = useMemo(() => {
    const keys = new Set(groups.flatMap((g) => [g.id, groupKey(g)]));
    const fromGroups: Bet[] = [];
    const own: Bet[] = [];
    const none: Bet[] = [];
    for (const b of bets) {
      const s = b.id != null ? sources[String(b.id)] : undefined;
      if (s && keys.has(s)) fromGroups.push(b);
      else if (s === "own") own.push(b);
      else none.push(b);
    }
    const legacyBets = views.flatMap((v) =>
      v.bets.filter((b) => String(b.id).startsWith("tg-")),
    );
    return {
      fromGroups: [...fromGroups, ...legacyBets],
      own,
      none,
      total: bets.length + legacyBets.length,
    };
  }, [bets, sources, groups, views]);

  const saveGroup = useCallback(
    (form: GroupForm, editing: TgGroup | null, quiet = false) => {
      const body = {
        name: form.name.trim(),
        link: form.link.trim(),
        hasChannel: !form.privateGroup,
        comment: form.comment.trim(),
        game: gameText(form.games),
      };
      if (editing) {
        persist(
          groupsRef.current.map((g) =>
            g.id === editing.id ? { ...g, ...body } : g,
          ),
        );
        api.put(`/telegram-groups/${groupKey(editing)}`, body).catch(() => {});
        toast.success("Зміни збережено");
        return editing.id;
      }
      const fresh: TgGroup = {
        id: crypto.randomUUID(),
        ...body,
        createdAt: new Date().toISOString(),
      };
      groupsRef.current = [...groupsRef.current, fresh];
      persist(groupsRef.current);
      api
        .post<{ id?: string }>("/telegram-groups", body)
        .then((b) => {
          if (!b?.id) return;
          persist(
            groupsRef.current.map((g) =>
              g.id === fresh.id ? { ...g, _backendId: b.id } : g,
            ),
          );
        })
        .catch(() => {});
      if (!quiet) toast.success("Групу додано");
      return fresh.id;
    },
    [persist],
  );

  const removeGroup = useCallback(
    (view: GroupView) => {
      const { group, key } = view;
      persist(groupsRef.current.filter((g) => g.id !== group.id));
      // Its records go too (the dialog asked to confirm that).
      const ids = view.bets.map((b) => String(b.id));
      for (const id of ids) if (!id.startsWith("tg-")) deleteBet(id);
      const keepOld = legacy.filter(
        (b) => b.groupId !== group.id && b.groupId !== key,
      );
      setLegacy(keepOld);
      UserDataService.setUserDataSync(username, "tg_bets", keepOld);
      setSources(Object.fromEntries(ids.map((id) => [id, null])));
      setTrust(key, null);
      api.delete(`/telegram-groups/${key}`).catch(() => {});
      toast.success("Групу видалено");
    },
    [persist, deleteBet, legacy, username, setSources, setTrust],
  );

  const adEvent = useCallback((kind: "impression" | "click", id: string) => {
    api
      .post("/ad-events", {
        kind,
        placement: "telegram-top",
        entityId: id,
        userKey: "",
      })
      .catch(() => {});
  }, []);

  /** Add several catalog channels at once (skips ones already in the list). */
  const importChannels = useCallback(
    (list: CatalogChannel[]) => {
      const have = new Set(
        groupsRef.current.map((g) => (g.link || "").toLowerCase()),
      );
      let n = 0;
      for (const c of list) {
        if (have.has(c.link.toLowerCase())) continue;
        have.add(c.link.toLowerCase());
        saveGroup(
          {
            name: c.title,
            link: c.link,
            games: c.games,
            comment: "",
            privateGroup: c.isPrivate,
          },
          null,
          true,
        );
        n++;
      }
      if (n) toast.success(n === 1 ? "Групу додано" : `Додано груп: ${n}`);
      return n;
    },
    [saveGroup],
  );

  return {
    username,
    loaded,
    isAdmin,
    catalog,
    importChannels,
    feed,
    skipped,
    skip,
    groups,
    views,
    split,
    trust,
    setTrust,
    sources,
    setSources,
    verified,
    promos,
    saveGroup,
    removeGroup,
    adEvent,
    reliabilityOf: reliability,
  };
}
export type TelegramVM = ReturnType<typeof useTelegramV4>;
