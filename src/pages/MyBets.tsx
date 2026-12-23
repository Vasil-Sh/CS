import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import CS2BettingForm from "@/components/CS2BettingForm";
import type { MatchPrefillData } from "@/components/CS2BettingForm";
import StrategyOverview from "@/components/StrategyOverview";
import BetShareModal from "@/components/BetShareModal";

import ExpressDetailsModal from "@/components/ExpressDetailsModal";
import BetDetailsModal from "@/components/BetDetailsModal";
import InitialBankModal from "@/components/InitialBankModal";
import JournalTable, {
  type ResultHint,
  type ClosingLine,
} from "@/components/mybets/JournalTable";
import { UserDataService } from "@/lib/userDataService";
import { BankrollService } from "@/lib/bankrollService";
import { api } from "@/lib/apiClient";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/DataContext";
import { useAppStore } from "@/stores/appStore";
import { authService } from "@/lib/authService";
import {
  parseExpressEvents,
  type ParsedEvent,
} from "@/lib/parser/expressParser";
import { logRender } from "@/lib/devLogger";
import RecordPageHeader from "@/components/mybets/RecordPageHeader";
import JournalV4 from "@/components/journal/v4/JournalV4";
import AddV4 from "@/components/addbet/v4/AddV4";
import "@/components/mybets/RecordEntry.css";
import "@/components/mybets/RecordScreen.css";
import "@/components/mybets/JournalScreen.css";
import { cashOutBet, withoutCashout } from "@/lib/cashout";
import { toast } from "sonner";
import type { Bet } from "@/types/betting";
import DeleteBetDialog from "@/components/mybets/DeleteBetDialog";

// ── Types ──
interface UserRecord {
  telegram: string;
  username: string;
  isAdmin?: boolean;
}
type TableFilterMode = "today" | "all";
type ResultFilter = "all" | "Win" | "Loss" | "Pending";
type PeriodFilter = "all" | "week" | "month" | "quarter";
type SortBy = "date" | "profit" | "odds";

export default function MyBets() {
  logRender("MyBets");
  const { user } = useAuth();
  const dataProvider = useData(); // unified bets + bankroll source
  const currentUser = user?.username || "";
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const goalId = searchParams.get("goalId");
  const strategyFilter = searchParams.get("strategy");
  const tabParam = searchParams.get("tab");
  const bumpBankroll = useAppStore((s) => s.bumpBankroll);
  const bumpBets = useAppStore((s) => s.bumpBets);
  const bankrollVersion = useAppStore((s) => s.bankrollVersion);

  // ── State ──
  // the journal opens at once from the local copy; the server list replaces it
  const [cachedBets] = useState<Bet[]>(() => {
    const list = currentUser
      ? UserDataService.getUserData<Bet[]>(currentUser, "mybets_data", [])
      : [];
    return Array.isArray(list) ? list : [];
  });
  const [recentBets, setRecentBets] = useState<Bet[]>(cachedBets);
  const [betsLoaded, setBetsLoaded] = useState(cachedBets.length > 0);
  const [loadError, setLoadError] = useState("");
  const [loadedAt, setLoadedAt] = useState(Date.now());
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [selectedBet, setSelectedBet] = useState<Bet | null>(null);
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [expressModalOpen, setExpressModalOpen] = useState(false);
  const [betDetailsModalOpen, setBetDetailsModalOpen] = useState(false);
  const [selectedExpressBet, setSelectedExpressBet] = useState<Bet | null>(
    null,
  );
  const [selectedExpressEvents, setSelectedExpressEvents] = useState<
    ParsedEvent[]
  >([]);
  const [selectedDetailsBet, setSelectedDetailsBet] = useState<Bet | null>(
    null,
  );
  const [deleteDialogBet, setDeleteDialogBet] = useState<Bet | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [activeTab, setActiveTab] = useState(
    goalId || strategyFilter
      ? "records"
      : tabParam === "records"
        ? "records"
        : "add",
  );
  const [bankrollRefreshKey, setBankrollRefreshKey] = useState(0);
  const [prefillData, setPrefillData] = useState<MatchPrefillData | null>(null);
  const [expressMatchesData, setExpressMatchesData] = useState<
    MatchPrefillData[] | null
  >(null);
  const [tableFilter, setTableFilter] = useState<TableFilterMode>("all");
  const [resultFilter, setResultFilter] = useState<ResultFilter>("all");
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("all");
  const [sortBy, setSortBy] = useState<SortBy>("date");
  const sortOrder: "asc" | "desc" = "desc";
  const [currentPage, setCurrentPage] = useState(1);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [searchText, setSearchText] = useState(searchParams.get("q") || "");
  const [currencyMode, setCurrencyModeRaw] = useState<"UAH" | "USD">("UAH");
  // the journal opens in the currency most records are in, until you switch
  const curPicked = useRef(false);
  const setCurrencyMode = (c: "UAH" | "USD") => {
    curPicked.current = true;
    setCurrencyModeRaw(c);
  };
  // dualBank now comes from DataProvider (single source of truth)
  const dualBank = dataProvider.bankroll;

  // Ref to avoid stale closure in result update callbacks
  const recentBetsRef = useRef(recentBets);
  recentBetsRef.current = recentBets;

  // Rollback ref for optimistic update on executeResultUpdate
  const rollbackRef = useRef<Bet[] | null>(null);

  // ── Derived ──
  const isBankrollInitialized = useMemo(
    () => BankrollService.isInitialized(currentUser),
    [currentUser, bankrollRefreshKey],
  );

  // ── Effects ──
  // «Підказка результату»: pending bets whose match has finished (backend compares with the Liquipedia score)
  const [resultHints, setResultHints] = useState<Record<string, ResultHint>>(
    {},
  );
  const pendingKey = recentBets
    .filter((b) => b.result === "Pending")
    .map((b) => b.id)
    .join(",");
  useEffect(() => {
    if (!pendingKey) {
      setResultHints({});
      return;
    }
    let live = true;
    api
      .get<{ hints: ResultHint[] }>("/bets/result-hints")
      .then((r) => {
        if (live)
          setResultHints(
            Object.fromEntries((r.hints || []).map((h) => [h.betId, h])),
          );
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [pendingKey]);
  // closing line per bet («закр. 1.80 · +8 %»), refreshed with the bet list
  const [closingLines, setClosingLines] = useState<Record<string, ClosingLine>>(
    {},
  );
  const betKey = recentBets.length;
  useEffect(() => {
    let live = true;
    api
      .get<{ lines: ClosingLine[] }>("/bets/closing-lines")
      .then((r) => {
        if (live)
          setClosingLines(
            Object.fromEntries((r.lines || []).map((l) => [l.betId, l])),
          );
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [betKey]);
  const goalBets = recentBets.filter(
    (bet) =>
      (!goalId || String(bet.goalId) === goalId) &&
      (!strategyFilter || bet.strategy === strategyFilter),
  );

  useEffect(() => {
    if (goalId || strategyFilter || tabParam === "records") {
      setActiveTab("records");
    } else setActiveTab("add");
    if (tabParam === "add") window.scrollTo({ top: 0 });
    setCurrentPage(1);
  }, [goalId, strategyFilter, tabParam]);

  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key?.includes("bankroll_") && e.key.includes(currentUser))
        setBankrollRefreshKey((p) => p + 1);
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [currentUser]);

  useEffect(() => {
    setBankrollRefreshKey((p) => p + 1);
  }, [bankrollVersion]);

  useEffect(() => {
    const state = location.state as {
      prefillMatch?: MatchPrefillData;
      expressMatches?: MatchPrefillData[];
    } | null;
    if (state?.expressMatches && state.expressMatches.length >= 2) {
      setExpressMatchesData(state.expressMatches);
      setActiveTab("add");
      window.history.replaceState({}, document.title);
    } else if (state?.prefillMatch) {
      setPrefillData(state.prefillMatch);
      setActiveTab("add");
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  // DataProvider is the single source of truth for bankroll — no need to recalc locally

  // Recalculate bankroll when bankrollVersion bumps (bet added/deleted/result changed)
  useEffect(() => {
    loadRecentBets();
    dataProvider.refresh().catch(() => {});
  }, [bankrollVersion]);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      // the bets don't wait for the users list
      const users = fetchUsersData().then(
        (u) => mounted && setUsers(u),
        () => {},
      );
      try {
        const bets = await loadRecentBetsData();
        if (mounted) setRecentBets(bets);
      } catch {
        /* the cached copy stays */
      }
      if (mounted) setBetsLoaded(true);
      await users;
    };
    init();
    return () => {
      mounted = false;
    };
  }, []);
  useEffect(() => {
    if (users.length && currentUser) {
      const u = users.find(
        (x) => x.username.toLowerCase() === currentUser.toLowerCase(),
      );
      setIsAdmin(u?.isAdmin || false);
    }
  }, [users, currentUser]);
  useEffect(() => {
    if (currentUser) UserDataService.checkAndResetDailyBets(currentUser);
  }, [currentUser]);
  // Stats & bets are API-first now — no localStorage sync needed.
  useEffect(() => {
    setCurrentPage(1);
  }, [tableFilter, resultFilter, periodFilter, sortBy, sortOrder, searchText]);

  // ── Data fetching ──
  const fetchUsersData = async (): Promise<UserRecord[]> => {
    const allUsers = await authService.fetchUsers();
    return allUsers
      .filter((u) => u.username)
      .map((u) => ({
        telegram: u.telegram,
        username: u.username,
        isAdmin:
          (u as { role?: string }).role === "admin" ||
          (u as { isAdmin?: string }).isAdmin === "так",
      }));
  };

  const loadRecentBetsData = async (): Promise<Bet[]> => {
    try {
      const bets = await UserDataService.fetchBets();
      setLoadError("");
      setLoadedAt(Date.now());
      return bets as Bet[];
    } catch (e) {
      const st =
        (e as { status?: number })?.status ??
        (e as { response?: { status?: number } })?.response?.status;
      setLoadError(st ? String(st) : "NET");
      return UserDataService.getUserData(
        currentUser,
        "mybets_data",
        [],
      ) as Bet[];
    }
  };

  const loadRecentBets = useCallback(async () => {
    try {
      const bets = await loadRecentBetsData();
      setRecentBets(bets);
    } catch {
      /* noop */
    }
  }, [currentUser, bankrollVersion]);

  // ── Handlers ──
  const handleRecordAdded = useCallback(() => {
    // Read fresh from localStorage (which CS2BettingForm just updated)
    const localBets = UserDataService.getUserData<Bet[]>(
      currentUser,
      "mybets_data",
      [],
    );
    if (localBets.length > 0) {
      setRecentBets(localBets);
    }
    bumpBets();
    bumpBankroll();
  }, [currentUser, bumpBets, bumpBankroll]);

  const executeResultUpdate = useCallback(
    async (
      bet: Bet,
      result: "Win" | "Loss" | "Pending",
      note: string = "",
      quiet = false,
    ): Promise<boolean> => {
      try {
        const betAmount = bet.originalAmount || bet.amount;
        const originalProfit =
          result === "Win"
            ? (bet.odds - 1) * betAmount
            : result === "Loss"
              ? -betAmount
              : 0;
        const profitInUAH =
          bet.currency === "USD" && bet.exchangeRate
            ? originalProfit * bet.exchangeRate
            : originalProfit;
        const roi = bet.amount ? (profitInUAH / bet.amount) * 100 : 0;
        // Add notes to the bet before updating (only for losses with notes)
        const resultLabel = result === "Win" ? "Виграш" : "Програш";
        const betWithNotes = note.trim()
          ? {
              ...bet,
              notes: bet.notes
                ? `${bet.notes}\nРезультат: ${resultLabel}`
                : `Результат: ${resultLabel}\nКоментар: ${note.trim()}`,
            }
          : bet.notes
            ? // a new result replaces an earlier cash-out
              { ...bet, notes: withoutCashout(bet.notes) }
            : bet;
        // Try API PATCH first
        try {
          await api.patch(`/bets/${bet.id}`, {
            result,
            profit: profitInUAH,
            roi,
            notes: betWithNotes.notes,
          });
        } catch {
          if (import.meta.env.DEV)
            console.warn("[API] PATCH failed, saving locally");
        }
        // Update localStorage cache for offline resilience
        try {
          const localBets = UserDataService.getUserData(
            currentUser,
            "mybets_data",
            [],
          );
          UserDataService.setUserDataSync(
            currentUser,
            "mybets_data",
            localBets.map((b: Bet) =>
              String(bet.id) === String(b.id)
                ? {
                    ...b,
                    result,
                    profit: profitInUAH,
                    roi,
                    notes: betWithNotes.notes ?? b.notes,
                  }
                : b,
            ),
          );
        } catch {
          /* ignore */
        }
        setRecentBets((prev) => {
          const updated = prev.map((b) =>
            String(bet.id) === String(b.id)
              ? {
                  ...b,
                  result,
                  profit: profitInUAH,
                  originalProfit,
                  roi,
                  notes: betWithNotes.notes ?? b.notes,
                }
              : b,
          );
          // Save rollback snapshot
          rollbackRef.current = prev;
          return updated;
        });
        if (!quiet) {
          toast.success(
            result === "Pending"
              ? "Запис знову очікує результату"
              : `Запис позначено як ${result === "Win" ? "виграшний" : "програшний"}`,
          );
          if (note.trim())
            toast("Нотатку додано до запису", { description: note.trim() });
        }
        // DataProvider handles bankroll recalculation — trigger refresh
        dataProvider.refresh().catch(() => {});
        bumpBets();
        return true;
      } catch {
        // Rollback optimistic update on failure
        if (rollbackRef.current) {
          setRecentBets(rollbackRef.current);
          rollbackRef.current = null;
        }
        toast.error("Помилка при оновленні результату");
        return false;
      }
    },
    [currentUser, bumpBankroll, bumpBets],
  );

  /** Cash-out from the record details: returns the closed record, or null. */
  const cashOut = useCallback(
    async (bet: Bet, returned: number): Promise<Bet | null> => {
      try {
        const patch = await cashOutBet(currentUser, bet, returned);
        setRecentBets((prev) =>
          prev.map((b) =>
            String(b.id) === String(bet.id) ? { ...b, ...patch } : b,
          ),
        );
        dataProvider.refresh().catch(() => {});
        bumpBets();
        return { ...bet, ...patch };
      } catch {
        toast.error("Не вдалося зберегти кешаут");
        return null;
      }
    },
    [currentUser, bumpBets],
  );

  const updateBetResult = useCallback(
    async (bet: Bet, result: "Win" | "Loss") => {
      // Mark directly — no intermediate dialog.
      await executeResultUpdate(bet, result);
    },
    [executeResultUpdate],
  );

  const handleShareBet = useCallback((bet: Bet) => {
    setSelectedBet(bet);
    setShareModalOpen(true);
  }, []);
  const handleBankModalClose = useCallback(
    (success: boolean) => {
      setBankModalOpen(false);
      if (success) {
        dataProvider.refresh().catch(() => {});
        bumpBankroll();
      }
    },
    [bumpBankroll, dataProvider],
  );

  const handleExpressDetails = useCallback((bet: Bet) => {
    setSelectedExpressBet(bet);
    setSelectedExpressEvents(parseExpressEvents(bet.betType));
    setExpressModalOpen(true);
  }, []);
  const handleBetDetails = useCallback((bet: Bet) => {
    setSelectedDetailsBet(bet);
    setBetDetailsModalOpen(true);
  }, []);

  const handleDeleteBet = useCallback((bet: Bet) => {
    setDeleteDialogBet(bet);
  }, []);

  const confirmDeleteBet = useCallback(async () => {
    if (!deleteDialogBet) return;
    const bet = deleteDialogBet;
    setDeleteDialogBet(null);
    await deleteBetNow(bet);
  }, [deleteDialogBet]);

  const deleteBetNow = async (bet: Bet) => {
    try {
      await api.delete(`/bets/${bet.id}`);
    } catch {
      if (import.meta.env.DEV)
        console.warn("[API] DELETE failed, removed locally only");
    }

    // Remove from localStorage cache immediately
    try {
      const localBets = UserDataService.getUserData<Bet[]>(
        currentUser,
        "mybets_data",
        [],
      );
      UserDataService.setUserDataSync(
        currentUser,
        "mybets_data",
        localBets.filter(
          (b: Bet) =>
            b.id !== bet.id &&
            !(
              b.date === bet.date &&
              b.match === bet.match &&
              b.amount === bet.amount
            ),
        ),
      );
    } catch {
      /* ignore */
    }

    // Remove from state — match by id OR by date+match+amount (for localStorage bets without id)
    setRecentBets((prev) =>
      prev.filter(
        (b) =>
          !(b.id && bet.id && b.id === bet.id) &&
          !(
            b.date === bet.date &&
            b.match === bet.match &&
            b.amount === bet.amount
          ),
      ),
    );
    bumpBets();
    bumpBankroll();
    toast.success("Запис видалено");
  };

  /** The user's own note on a record (the journal keeps the app's tags). */
  const updateBetNotes = async (bet: Bet, notes: string) => {
    try {
      await api.patch(`/bets/${bet.id}`, { notes });
    } catch {
      if (import.meta.env.DEV) console.warn("[API] notes PATCH failed");
    }
    try {
      const local = UserDataService.getUserData<Bet[]>(
        currentUser,
        "mybets_data",
        [],
      );
      UserDataService.setUserDataSync(
        currentUser,
        "mybets_data",
        local.map((b) =>
          String(b.id) === String(bet.id) ? { ...b, notes } : b,
        ),
      );
    } catch {
      /* ignore */
    }
    setRecentBets((prev) =>
      prev.map((b) => (String(b.id) === String(bet.id) ? { ...b, notes } : b)),
    );
    toast.success("Нотатку збережено");
    return true;
  };

  /** «Повторити»: the add form, prefilled with this match. */
  const repeatBet = (bet: Bet) => {
    const [d, t] = String(bet.date).split("T");
    setPrefillData({
      team1: bet.team1 || "",
      team2: bet.team2 || "",
      tournament: bet.tournament || "",
      format: bet.format || "BO3",
      date: d,
      time: t ? t.slice(0, 5) : undefined,
      matchUrl: bet.matchUrl,
      odds: bet.odds ? String(bet.odds) : undefined,
      logoTeam1: bet.logoTeam1,
      logoTeam2: bet.logoTeam2,
      tournamentLogo: bet.tournamentLogo,
      game: bet.game === "Dota2" ? "Dota2" : "CS2",
    });
    goAdd();
  };
  const goAdd = () => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", "add");
    next.delete("goalId");
    next.delete("strategy");
    setSearchParams(next);
    setActiveTab("add");
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (curPicked.current || !recentBets.length) return;
    const usd = recentBets.filter((b) => b.currency === "USD").length;
    setCurrencyModeRaw(usd > recentBets.length - usd ? "USD" : "UAH");
  }, [recentBets]);

  // ── UI ──
  const tabs = [
    { id: "add", label: "Новий запис" },
    { id: "records", label: "Журнал" },
  ];

  if (activeTab === "records")
    return (
      <>
        <JournalV4
          bets={goalBets}
          currency={currencyMode}
          onCurrency={setCurrencyMode}
          bank={
            (currencyMode === "USD" ? dualBank.usd : dualBank.uah).currentBank
          }
          username={currentUser}
          resultHints={resultHints}
          loading={!betsLoaded}
          error={loadError}
          loadedAt={loadedAt}
          onRetry={() => {
            if (!recentBets.length) setBetsLoaded(false);
            loadRecentBetsData().then((b) => {
              setRecentBets(b);
              setBetsLoaded(true);
            });
          }}
          scope={
            goalId || strategyFilter
              ? {
                  label: strategyFilter
                    ? `Стратегія «${strategyFilter}» · ${goalBets.length} ${goalBets.length === 1 ? "запис" : "записів"}`
                    : `Записи вибраної цілі · ${goalBets.length}`,
                  onClear: () => {
                    const next = new URLSearchParams(searchParams);
                    next.delete("goalId");
                    next.delete("strategy");
                    next.set("tab", "records");
                    setSearchParams(next);
                  },
                }
              : null
          }
          onAdd={goAdd}
          onMark={(b, r) => executeResultUpdate(b, r, "", true)}
          onCashout={cashOut}
          onDelete={deleteBetNow}
          onShare={handleShareBet}
          onRepeat={repeatBet}
          onNote={updateBetNotes}
        />
        {selectedBet && (
          <BetShareModal
            bet={selectedBet}
            open={shareModalOpen}
            onClose={() => {
              setShareModalOpen(false);
              setSelectedBet(null);
            }}
          />
        )}
      </>
    );

  if (activeTab === "add")
    return (
      <>
        <AddV4
          key={
            prefillData
              ? `prefill-${prefillData.game}-${prefillData.team1}`
              : "default"
          }
          username={currentUser}
          bets={recentBets}
          bank={{
            uah: dualBank.uah.currentBank,
            usd: dualBank.usd.currentBank,
          }}
          onJournal={() => {
            const next = new URLSearchParams(searchParams);
            next.set("tab", "records");
            setSearchParams(next);
            setActiveTab("records");
            window.scrollTo({ top: 0 });
          }}
          onEditBank={() =>
            isBankrollInitialized
              ? navigate("/app/profile#bank")
              : setBankModalOpen(true)
          }
          onRecordAdded={handleRecordAdded}
          prefillData={prefillData}
          onPrefillConsumed={() => setPrefillData(null)}
          expressMatchesData={expressMatchesData}
          onExpressMatchesConsumed={() => setExpressMatchesData(null)}
        />
        <InitialBankModal
          open={bankModalOpen}
          onClose={handleBankModalClose}
          mode={isBankrollInitialized ? "edit" : "setup"}
        />
      </>
    );

  return (
    <div
      className={`record-page min-h-screen relative ${activeTab === "records" ? "journal-page" : "record-add-page"}`}
    >
      {activeTab === "records" ? (
        <RecordPageHeader
          variant="journal"
          bets={recentBets}
          bank={
            (currencyMode === "USD" ? dualBank.usd : dualBank.uah).currentBank
          }
          currency={currencyMode}
          onCurrencyChange={setCurrencyMode}
          onEditBank={() => setBankModalOpen(true)}
          title="Журнал"
          subtitle="Ваші рішення, результати та висновки."
          hideEditBank
        />
      ) : (
        <RecordPageHeader
          variant="entry"
          bets={recentBets}
          bank={
            (currencyMode === "USD" ? dualBank.usd : dualBank.uah).currentBank
          }
          currency={currencyMode}
          onCurrencyChange={setCurrencyMode}
          onEditBank={() => setBankModalOpen(true)}
        />
      )}

      <div className="record-workspace">
        {/* Tabs */}
        <div className="space-y-6">
          <div className="record-tabs-wrap">
            <div className="record-tabs">
              {tabs.map((tab) => {
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={
                      activeTab === tab.id
                        ? "record-tab is-active"
                        : "record-tab"
                    }
                    aria-pressed={activeTab === tab.id}
                  >
                    <span className="flex items-center justify-center gap-2">
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeTab === "records" && (
            <div className="entry-journal">
              {(goalId || strategyFilter) && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-stone-200 bg-stone-50 p-4 text-sm">
                  <span>
                    {strategyFilter
                      ? `Стратегія: ${strategyFilter}`
                      : "Записи вибраної цілі"}{" "}
                    · {goalBets.length}
                  </span>
                  <button
                    className="underline underline-offset-4"
                    onClick={() => {
                      const next = new URLSearchParams(searchParams);
                      next.delete("goalId");
                      next.delete("strategy");
                      setSearchParams(next);
                    }}
                  >
                    Показати всі записи
                  </button>
                </div>
              )}
              <JournalTable
                resultHints={resultHints}
                closingLines={closingLines}
                bets={goalBets}
                activeBets={goalBets.filter((bet) => bet.result === "Pending")}
                currentUser={currentUser}
                isAdmin={isAdmin}
                onNavigateToAdd={() => setActiveTab("add")}
                tableFilter={tableFilter}
                onTableFilterChange={setTableFilter}
                showAdvancedFilters={showAdvancedFilters}
                onToggleAdvancedFilters={() =>
                  setShowAdvancedFilters(!showAdvancedFilters)
                }
                resultFilter={resultFilter}
                onResultFilterChange={setResultFilter}
                periodFilter={periodFilter}
                onPeriodFilterChange={setPeriodFilter}
                sortBy={sortBy}
                onSortByChange={setSortBy}
                sortOrder={sortOrder}
                currentPage={currentPage}
                onPageChange={setCurrentPage}
                searchText={searchText}
                onSearchTextChange={setSearchText}
                onShareBet={handleShareBet}
                onBetDetails={handleBetDetails}
                onExpressDetails={handleExpressDetails}
                onUpdateResult={updateBetResult}
                onDeleteBet={handleDeleteBet}
              />
            </div>
          )}
          {activeTab === "add" && (
            <div className="entry-add-content">
              <CS2BettingForm
                key={
                  prefillData
                    ? `prefill-${prefillData.game}-${prefillData.team1}`
                    : "default"
                }
                onRecordAdded={handleRecordAdded}
                prefillData={prefillData}
                onPrefillConsumed={() => setPrefillData(null)}
                expressMatchesData={expressMatchesData}
                onExpressMatchesConsumed={() => setExpressMatchesData(null)}
              />
            </div>
          )}
          {activeTab === "strategies" && (
            <div className="bg-white/60 backdrop-blur-sm rounded-[32px] p-5 border-2 border-stone-200 shadow-[0_4px_16px_rgba(0,0,0,0.06)]">
              <StrategyOverview />
            </div>
          )}
        </div>

        <InitialBankModal
          open={bankModalOpen}
          onClose={handleBankModalClose}
          mode={isBankrollInitialized ? "edit" : "setup"}
        />

        {selectedBet && (
          <BetShareModal
            bet={selectedBet}
            open={shareModalOpen}
            onClose={() => {
              setShareModalOpen(false);
              setSelectedBet(null);
            }}
          />
        )}
        {selectedExpressBet && (
          <ExpressDetailsModal
            bet={selectedExpressBet}
            open={expressModalOpen}
            onClose={() => {
              setExpressModalOpen(false);
              setSelectedExpressBet(null);
              setSelectedExpressEvents([]);
            }}
            onShare={() => {
              setExpressModalOpen(false);
              setSelectedExpressBet(null);
              setSelectedExpressEvents([]);
              setSelectedBet(selectedExpressBet);
              setShareModalOpen(true);
            }}
            parsedEvents={selectedExpressEvents}
          />
        )}
        {selectedDetailsBet && (
          <BetDetailsModal
            bet={selectedDetailsBet}
            open={betDetailsModalOpen}
            onClose={() => {
              setBetDetailsModalOpen(false);
              setSelectedDetailsBet(null);
            }}
          />
        )}

        {/* Result Note Dialog — opens when marking bet result */}

        {/* Delete Confirmation Dialog */}
        <DeleteBetDialog
          bet={deleteDialogBet}
          onConfirm={confirmDeleteBet}
          onClose={() => setDeleteDialogBet(null)}
        />
      </div>
    </div>
  );
}
