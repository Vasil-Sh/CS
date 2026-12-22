import { GOALS_RECALC_EVENT } from "@/lib/cashout";
import {
  betAmountIn,
  betProfitIn,
  isCashout,
  journalExpress,
  journalSelection,
} from "@/components/mybets/journalModel";
import type { Bet as BetT } from "@/types/betting";
import { useState, useEffect, useRef } from "react";
import { UserDataService } from "@/lib/userDataService";
import { useAuth } from "@/contexts/AuthContext";
import { useAppStore } from "@/stores/appStore";
import { toast } from "sonner";

// ── Types ──
export type GoalType = "amount" | "ladder" | "roi" | "winrate";
export type GoalStatus = "active" | "completed" | "failed";
export type LadderMode = "strict" | "soft";

export interface Bet {
  result: string;
  odds: number;
  date: string;
  goalId?: string;
  profit?: number;
  amount?: number;
  createdAt?: string;
}

export interface Goal {
  id: string;
  name: string;
  type: GoalType;
  status: GoalStatus;
  createdAt: string;
  completedAt?: string;
  isPrimary?: boolean;
  targetAmount?: number;
  currentAmount?: number;
  startAmount?: number;
  targetLadderAmount?: number;
  minOdds?: number;
  maxOdds?: number;
  currentStep?: number;
  totalSteps?: number;
  ladderMode?: LadderMode;
  steps?: LadderStep[];
  avgOdds?: number;
  currentBank?: number;
  targetROI?: number;
  currentROI?: number;
  targetWinRate?: number;
  currentWinRate?: number;
  betsPerDay?: number;
  _backendId?: string;
  deadline?: string;
  config?: Record<string, unknown>;
  target?: unknown;
  current?: unknown;
  isCompleted?: boolean;
  /** «На паузі»: limits and pace are not counted, the money is not set aside. */
  paused?: boolean;
  pausedAt?: string;
  /** Pause end (ISO day) and the reason, for the pause sheet. */
  pauseUntil?: string;
  pauseReason?: string;
  /** Money goals (amount, ladder) can be kept in dollars. */
  currency?: "UAH" | "USD";
}

/** The v4 «Створити ціль» form. */
export interface GoalDraft {
  type: GoalType;
  name: string;
  /** Profit ₴ / ROI % / win rate % / the ladder's target ₴. */
  target: number;
  start: number;
  minOdds?: number;
  maxOdds?: number;
  avgOdds?: number;
  mode?: LadderMode;
  betsPerDay?: number;
  deadline?: string;
  primary?: boolean;
  currency?: "UAH" | "USD";
}

export interface LadderStep {
  step: number;
  startAmount: number;
  minPlannedAmount?: number;
  maxPlannedAmount?: number;
  plannedAmount?: number;
  actualAmount?: number;
  actualOdds?: number;
  deviation?: number;
  status: "completed" | "current" | "locked";
  completedAt?: string;
  /** won with odds above the goal's range: counted, but flagged «!» */
  overOdds?: boolean;
  /** what the step was on: the picked team / outcome, or «Експрес · N» */
  pick?: string;
  /** the game of the record the step was on — for the team logo */
  pickGame?: string;
  /** closed early at the bookmaker: `actualAmount` is what came back */
  cashout?: boolean;
  /** this step restarted from a smaller bank after a cash-out */
  afterCashout?: boolean;
}

export interface OddsScenario {
  odds: number;
  steps: number;
  speed: string;
  emoji: string;
  description: string;
}

interface NewGoalForm {
  name: string;
  type: GoalType;
  targetAmount: number;
  startAmount: number;
  targetLadderAmount: number;
  minOdds: number;
  maxOdds: number;
  ladderMode: LadderMode;
  targetROI: number;
  targetWinRate: number;
  betsPerDay: number;
}

// ── Constants ──
export const MAX_LADDER_STEPS = 500;

// ── Pure utility functions ──
export function calculateRemainingSteps(
  currentBank: number,
  targetAmount: number,
  minOdds: number,
): number {
  if (
    !minOdds ||
    minOdds <= 1 ||
    !isFinite(minOdds) ||
    !currentBank ||
    currentBank <= 0 ||
    !targetAmount ||
    targetAmount <= 0
  )
    return 0;
  let steps = 0,
    amount = currentBank;
  while (amount < targetAmount && steps < MAX_LADDER_STEPS) {
    amount *= minOdds;
    steps++;
  }
  return steps;
}

export function calculateLadderSteps(
  start: number,
  target: number,
  minOdds: number,
  maxOdds: number,
): LadderStep[] {
  if (
    !start ||
    start <= 0 ||
    !target ||
    target <= 0 ||
    !minOdds ||
    minOdds <= 1 ||
    !maxOdds ||
    maxOdds <= 1 ||
    !isFinite(minOdds) ||
    !isFinite(maxOdds) ||
    start >= target
  )
    return [];
  const steps: LadderStep[] = [];
  let cur = start,
    n = 1;
  while (cur < target && n <= MAX_LADDER_STEPS) {
    steps.push({
      step: n,
      startAmount: cur,
      minPlannedAmount: cur * minOdds,
      maxPlannedAmount: cur * maxOdds,
      status: n === 1 ? "current" : "locked",
    });
    cur *= minOdds;
    n++;
  }
  return steps;
}

export function calculateOddsScenarios(
  start: number,
  target: number,
  minOdds: number,
  maxOdds: number,
): OddsScenario[] {
  if (
    !start ||
    start <= 0 ||
    !target ||
    target <= 0 ||
    !minOdds ||
    minOdds <= 1 ||
    !maxOdds ||
    maxOdds <= 1 ||
    !isFinite(minOdds) ||
    !isFinite(maxOdds) ||
    start >= target
  )
    return [];
  const scenarios: OddsScenario[] = [];
  [minOdds, (minOdds + maxOdds) / 2, maxOdds].forEach((odds) => {
    if (odds <= 1 || !isFinite(odds)) return;
    const steps = calculateLadderSteps(start, target, odds, odds);
    const speed =
      odds === minOdds
        ? "Повільно"
        : odds === maxOdds
          ? "Швидко"
          : "Оптимально";
    const emoji = odds === minOdds ? "🐢" : odds === maxOdds ? "🚀" : "⚡";
    const desc =
      odds === minOdds
        ? "Найбезпечніше"
        : odds === maxOdds
          ? "Ризиковано"
          : "Баланс";
    scenarios.push({
      odds: parseFloat(odds.toFixed(2)),
      steps: steps.length,
      speed,
      emoji,
      description: desc,
    });
  });
  return scenarios;
}

const safeParseFloat = (val: string): number => {
  const p = parseFloat(val);
  return isNaN(p) ? 0 : p;
};
const safeParseInt = (val: string): number => {
  const p = parseInt(val, 10);
  return isNaN(p) ? 0 : p;
};

// ── UI helpers (pure, no state) ──
export function getGoalProgress(goal: Goal): number {
  switch (goal.type) {
    case "amount":
      return ((goal.currentAmount || 0) / (goal.targetAmount || 1)) * 100;
    case "ladder":
      return ((goal.currentStep || 0) / (goal.totalSteps || 1)) * 100;
    case "roi":
      return ((goal.currentROI || 0) / (goal.targetROI || 1)) * 100;
    case "winrate":
      return ((goal.currentWinRate || 0) / (goal.targetWinRate || 1)) * 100;
    default:
      return 0;
  }
}

export function getGoalTypeLabel(type: GoalType): string {
  switch (type) {
    case "amount":
      return "Сума";
    case "ladder":
      return "Лесенка";
    case "roi":
      return "ROI";
    case "winrate":
      return "Win Rate";
  }
}

export function getKeyMetric(goal: Goal): {
  label: string;
  value: string;
  color: string;
} {
  switch (goal.type) {
    case "amount":
      return {
        label: "Залишилось",
        value: `${((goal.targetAmount || 0) - (goal.currentAmount || 0)).toFixed(0)} грн`,
        color: "text-blue-500",
      };
    case "ladder":
      return {
        label: "Поточний крок",
        value: `${goal.currentStep} / ${goal.totalSteps}`,
        color: "text-[#8B5CF6]",
      };
    case "roi":
      return {
        label: "ROI",
        value: `${(goal.currentROI || 0).toFixed(1)}%`,
        color: "text-green-500",
      };
    case "winrate":
      return {
        label: "Win Rate",
        value: `${(goal.currentWinRate || 0).toFixed(1)}%`,
        color: "text-amber-500",
      };
  }
}

export function getNextBetHint(goal: Goal): string | null {
  if (goal.type === "ladder" && goal.steps) {
    const cs = goal.steps.find((s) => s.status === "current");
    if (cs)
      return `Ставка: ${cs.startAmount.toFixed(0)} ₴ (${goal.minOdds}–${goal.maxOdds})`;
  }
  if (goal.type === "amount") {
    const r = (goal.targetAmount || 0) - (goal.currentAmount || 0);
    if (r > 0) return `До цілі: ${r.toFixed(0)} ₴`;
  }
  return null;
}

// ── Hook ──
export function useGoals() {
  const { user } = useAuth();
  const currentUser = user?.username || "";
  const bumpStrategy = useAppStore((s) => s.bumpStrategy);

  // ── State ──
  const [goals, setGoals] = useState<Goal[]>(() => {
    const loaded = UserDataService.getUserData(currentUser, "goals", []);
    return loaded.map((goal: Goal) => migrateLadderGoal(goal));
  });

  const [activeTab, setActiveTab] = useState<"active" | "completed">("active");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [showCompletedResultModal, setShowCompletedResultModal] =
    useState(false);
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  const [goalToDelete, setGoalToDelete] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isStepsCalculationExpanded, setIsStepsCalculationExpanded] =
    useState(false);
  const [isLadderOverviewExpanded, setIsLadderOverviewExpanded] =
    useState(true);
  const [isStepsProgressionExpanded, setIsStepsProgressionExpanded] =
    useState(true);
  const [isRulesExpanded, setIsRulesExpanded] = useState<
    Record<string, boolean>
  >({});

  const [newGoal, setNewGoal] = useState<NewGoalForm>(defaultNewGoalForm());
  const [minOddsStr, setMinOddsStr] = useState("1.3");
  const [maxOddsStr, setMaxOddsStr] = useState("5");
  const [startAmountStr, setStartAmountStr] = useState("100");
  const [targetLadderAmountStr, setTargetLadderAmountStr] = useState("100000");
  const [targetAmountStr, setTargetAmountStr] = useState("100000");
  const [targetROIStr, setTargetROIStr] = useState("50");
  const [targetWinRateStr, setTargetWinRateStr] = useState("65");
  const [betsPerDayStr, setBetsPerDayStr] = useState("5");

  const initialRecalcDone = useRef(false);
  const prevGoalSnapshotRef = useRef("");

  // ── Effects ──
  useEffect(() => {
    if (currentUser) UserDataService.setUserData(currentUser, "goals", goals);
  }, [goals, currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    (async () => {
      try {
        const apiGoals = (await UserDataService.fetchGoals()) as (Record<
          string,
          unknown
        > & {
          id: string;
          type: string;
          name: string;
          target?: unknown;
          current?: unknown;
          isCompleted?: boolean;
          config?: Record<string, unknown>;
        })[];
        if (apiGoals && apiGoals.length > 0) {
          const localGoals = UserDataService.getUserData<Goal[]>(
            currentUser,
            "goals",
            [],
          );
          // Index local goals by BOTH frontend id and backend id — the API returns
          // backend ids while local goals are keyed by their frontend id.
          const localMap = new Map<string, Goal>();
          for (const lg of localGoals) {
            localMap.set(String(lg.id), lg);
            const bid = (lg as { _backendId?: string })._backendId;
            if (bid) localMap.set(String(bid), lg);
          }
          const mapped = apiGoals.map((g) => {
            const bc = (g.config || {}) as Record<string, unknown>;
            const local =
              localMap.get(String(g.id)) ||
              localMap.get(String(bc.id ?? "")) ||
              undefined;
            const base: Goal = {
              ...(bc as Record<string, unknown>),
              // always text: the saved config can hold a numeric id
              id: String(local?.id || bc.id || g.id),
              type: g.type as GoalType,
              name: (local?.name as string | undefined) || g.name,
              targetAmount: g.type === "amount" ? Number(g.target) : undefined,
              targetLadderAmount:
                g.type === "ladder" ? Number(g.target) : undefined,
              targetROI: g.type === "roi" ? Number(g.target) : undefined,
              targetWinRate:
                g.type === "winrate" ? Number(g.target) : undefined,
              currentAmount:
                local?.currentAmount ??
                (g.type === "amount" ? Number(g.current) : undefined),
              currentStep:
                local?.currentStep ??
                (g.type === "ladder" ? Number(g.current) : undefined),
              currentROI:
                local?.currentROI ??
                (g.type === "roi" ? Number(g.current) : undefined),
              currentWinRate:
                local?.currentWinRate ??
                (g.type === "winrate" ? Number(g.current) : undefined),
              status: (local?.status ??
                (g.isCompleted ? "completed" : "active")) as GoalStatus,
              createdAt: (local?.createdAt as string | undefined) || "",
              // Local mutable state wins over stale backend config — isPrimary is only
              // persisted locally and never synced to the backend.
              ...(local
                ? {
                    isPrimary: local.isPrimary,
                    paused: local.paused,
                    pausedAt: local.pausedAt,
                    steps: local.steps,
                    currentBank: local.currentBank,
                    ladderMode: local.ladderMode,
                  }
                : {}),
              _backendId: g.id,
            };
            return base;
          });
          setGoals(mapped as Goal[]);
          UserDataService.setUserDataSync(currentUser, "goals", mapped);
        }
      } catch {
        /* localStorage fallback */
      }
    })();
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || goals.length === 0 || initialRecalcDone.current) return;
    const t = setTimeout(() => {
      initialRecalcDone.current = true;
      updateGoalsProgress();
    }, 800);
    return () => clearTimeout(t);
  }, [goals, currentUser]);

  useEffect(() => {
    const snapshot = goals
      .map(
        (g) =>
          `${g.id}:${g.currentAmount ?? g.currentROI ?? g.currentWinRate ?? g.currentStep ?? 0}:${g.status}:${g.isPrimary ? 1 : 0}:${g.paused ? 1 : 0}`,
      )
      .join(",");
    if (
      prevGoalSnapshotRef.current &&
      prevGoalSnapshotRef.current !== snapshot
    ) {
      const pending = goals.map((g) => {
        const backendId = (g as { _backendId?: string })._backendId || g.id;
        const currentVal =
          g.type === "amount"
            ? g.currentAmount
            : g.type === "roi"
              ? g.currentROI
              : g.type === "winrate"
                ? g.currentWinRate
                : g.currentStep;
        const payload: Record<string, unknown> = {
          config: g,
          current: Number(currentVal ?? 0),
        };
        if (g.status === "completed") payload.isCompleted = true;
        return { backendId, payload };
      });
      const CONCURRENCY = 3;
      const chunkSize = Math.ceil(pending.length / CONCURRENCY);
      for (let w = 0; w < CONCURRENCY; w++) {
        const start = w * chunkSize;
        const chunk = pending.slice(start, start + chunkSize);
        if (chunk.length === 0) break;
        (async () => {
          for (const { backendId, payload } of chunk)
            await UserDataService.updateGoal(backendId, payload).catch(
              () => {},
            );
        })();
      }
    }
    prevGoalSnapshotRef.current = snapshot;
  }, [goals]);

  // ── Business logic ──
  const updateGoalsProgress = async () => {
    let betsData: Bet[] = [];
    try {
      betsData = (await UserDataService.fetchBets()) as Bet[];
    } catch {
      betsData = UserDataService.getUserData(currentUser, "mybets_data", []);
    }
    const updated = goals.map((goal) => computeGoalProgress(goal, betsData));
    setGoals(updated);
    UserDataService.setUserDataSync(currentUser, "goals", updated);
  };

  // a cash-out (or anything else that settles a record outside the journal) asks for a recount
  const recalcRef = useRef(updateGoalsProgress);
  recalcRef.current = updateGoalsProgress;
  useEffect(() => {
    const on = () => {
      void recalcRef.current();
    };
    window.addEventListener(GOALS_RECALC_EVENT, on);
    return () => window.removeEventListener(GOALS_RECALC_EVENT, on);
  }, []);

  const handleManualUpdate = () => {
    setIsUpdating(true);
    updateGoalsProgress().then(() => {
      bumpStrategy();
      toast.success("Прогрес цілей оновлено!");
      setIsUpdating(false);
    });
  };

  const createGoal = async () => {
    const synced = syncNewGoalFromStrings();
    if (!synced.name.trim()) {
      toast.error("Введіть назву цілі");
      return;
    }
    if (!validateGoalNumeric(synced)) return;
    const active = goals.filter((g) => g.status === "active");
    if (active.length >= 25) {
      toast.error("Максимум 25 активних цілей");
      return;
    }

    const goal: Goal = {
      id: Date.now().toString(),
      name: synced.name,
      type: synced.type,
      status: "active",
      createdAt: new Date().toISOString(),
      isPrimary: active.length === 0,
      betsPerDay: synced.betsPerDay,
    };
    if (synced.type === "amount") {
      goal.targetAmount = synced.targetAmount;
      goal.currentAmount = 0;
    } else if (synced.type === "ladder") {
      const steps = calculateLadderSteps(
        synced.startAmount,
        synced.targetLadderAmount,
        synced.minOdds,
        synced.maxOdds,
      );
      Object.assign(goal, {
        startAmount: synced.startAmount,
        targetLadderAmount: synced.targetLadderAmount,
        minOdds: synced.minOdds,
        maxOdds: synced.maxOdds,
        avgOdds: synced.minOdds,
        currentStep: 0,
        totalSteps: steps.length,
        ladderMode: synced.ladderMode,
        steps,
        currentBank: synced.startAmount,
      });
    } else if (synced.type === "roi") {
      goal.targetROI = synced.targetROI;
      goal.currentROI = 0;
    } else if (synced.type === "winrate") {
      goal.targetWinRate = synced.targetWinRate;
      goal.currentWinRate = 0;
    }

    const updated = [...goals, goal];
    setGoals(updated);
    UserDataService.setUserDataSync(currentUser, "goals", updated);
    UserDataService.createGoal({
      type: goal.type,
      name: goal.name,
      target:
        goal.targetAmount ??
        goal.targetLadderAmount ??
        goal.targetROI ??
        goal.targetWinRate ??
        0,
      current: 0,
      isCompleted: false,
      config: goal as unknown as Record<string, unknown>,
    })
      .then((backendGoal: { id?: string }) => {
        if (backendGoal?.id)
          setGoals((prev) =>
            prev.map((g) =>
              g.id === goal.id ? { ...g, _backendId: backendGoal.id } : g,
            ),
          );
      })
      .catch(() => {});
    bumpStrategy();
    setShowCreateDialog(false);
    resetNewGoalForm();
    toast.success("Ціль створена!", {
      description: "💡 Прив'яжіть ставки до цієї цілі",
    });
  };

  /** Creates a goal straight from the v4 form (no string state). */
  const createGoalFrom = (d: GoalDraft): boolean => {
    const active = goals.filter((g) => g.status === "active");
    if (active.length >= 25) {
      toast.error("Максимум 25 активних цілей");
      return false;
    }
    const primary = d.primary || active.length === 0;
    const goal: Goal = {
      id: Date.now().toString(),
      name: d.name.trim(),
      type: d.type,
      status: "active",
      createdAt: new Date().toISOString(),
      isPrimary: primary,
      betsPerDay: d.betsPerDay || 0,
      deadline: d.deadline || undefined,
      currency:
        d.type === "amount" || d.type === "ladder"
          ? d.currency || "UAH"
          : undefined,
    };
    if (d.minOdds) goal.minOdds = d.minOdds;
    if (d.maxOdds) goal.maxOdds = d.maxOdds;
    if (d.type === "amount") {
      goal.targetAmount = d.target;
      goal.currentAmount = 0;
    } else if (d.type === "roi") {
      goal.targetROI = d.target;
      goal.currentROI = 0;
    } else if (d.type === "winrate") {
      goal.targetWinRate = d.target;
      goal.currentWinRate = 0;
    } else {
      const min = d.minOdds || 1.3,
        max = d.maxOdds || 2;
      const steps = calculateLadderSteps(d.start, d.target, min, max);
      Object.assign(goal, {
        startAmount: d.start,
        targetLadderAmount: d.target,
        minOdds: min,
        maxOdds: max,
        avgOdds: d.avgOdds || min,
        currentStep: 0,
        totalSteps: steps.length,
        ladderMode: d.mode || "soft",
        steps,
        currentBank: d.start,
      });
    }
    const updated = [
      ...(primary ? goals.map((g) => ({ ...g, isPrimary: false })) : goals),
      goal,
    ];
    setGoals(updated);
    UserDataService.setUserDataSync(currentUser, "goals", updated);
    UserDataService.createGoal({
      type: goal.type,
      name: goal.name,
      target: d.target,
      current: 0,
      isCompleted: false,
      config: goal as unknown as Record<string, unknown>,
    })
      .then((backendGoal: { id?: string }) => {
        if (backendGoal?.id)
          setGoals((prev) =>
            prev.map((g) =>
              g.id === goal.id ? { ...g, _backendId: backendGoal.id } : g,
            ),
          );
      })
      .catch(() => {});
    bumpStrategy();
    toast.success("Ціль створена", {
      description: "Прив’язуйте записи до неї у формі «Додати запис»",
    });
    return true;
  };

  const deleteGoal = () => {
    if (!goalToDelete) return;
    const goal = goals.find((g) => g.id === goalToDelete);
    const u = goals.filter((g) => g.id !== goalToDelete);
    setGoals(u);
    UserDataService.setUserDataSync(currentUser, "goals", u);
    bumpStrategy();
    setShowDeleteDialog(false);
    setGoalToDelete(null);
    toast.success("Ціль видалена");
    const backendId =
      (goal as { _backendId?: string })?._backendId || goalToDelete;
    UserDataService.deleteGoal(backendId).catch(() => {});
  };

  const setPrimaryGoal = (goalId: string) => {
    const isPrimary = goals.find((g) => g.id === goalId)?.isPrimary;
    const updated = isPrimary
      ? goals.map((g) => (g.id === goalId ? { ...g, isPrimary: false } : g))
      : goals.map((g) => ({ ...g, isPrimary: g.id === goalId }));
    setGoals(updated);
    UserDataService.setUserDataSync(currentUser, "goals", updated);
    bumpStrategy();
    toast.success(
      isPrimary ? "Головну ціль скасовано" : "Головна ціль змінена",
    );
  };

  /** Changes one goal (pause, name…) and saves the list. */
  const updateGoal = (goalId: string, patch: Partial<Goal>) => {
    setGoals((list) => {
      const next = list.map((g) => (g.id === goalId ? { ...g, ...patch } : g));
      UserDataService.setUserDataSync(currentUser, "goals", next);
      return next;
    });
  };
  const togglePause = (goalId: string) => {
    const g = goals.find((x) => x.id === goalId);
    if (!g) return;
    updateGoal(
      goalId,
      g.paused
        ? {
            paused: false,
            pausedAt: undefined,
            pauseUntil: undefined,
            pauseReason: undefined,
          }
        : { paused: true, pausedAt: new Date().toISOString() },
    );
  };
  const pauseGoal = (goalId: string, until?: string, reason?: string) =>
    updateGoal(goalId, {
      paused: true,
      pausedAt: new Date().toISOString(),
      pauseUntil: until || undefined,
      pauseReason: reason?.trim() || undefined,
    });
  /** «Завершити ціль»: keeps it in history as done or not done. */
  const finishGoal = (goalId: string) => {
    const g = goals.find((x) => x.id === goalId);
    if (!g) return;
    const reached = getGoalProgress(g) >= 100;
    updateGoal(goalId, {
      status: reached ? "completed" : "failed",
      completedAt: new Date().toISOString(),
      isPrimary: false,
      paused: false,
    });
  };

  const openDetailsDialog = (goal: Goal) => {
    setSelectedGoal(goal);
    setShowDetailsDialog(true);
    setIsStepsCalculationExpanded(false);
    setIsLadderOverviewExpanded(true);
    setIsStepsProgressionExpanded(true);
  };
  const openCompletedGoalResult = (goal: Goal) => {
    setSelectedGoal(goal);
    setShowCompletedResultModal(true);
  };
  const confirmDeleteGoal = (goalId: string) => {
    setGoalToDelete(goalId);
    setShowDeleteDialog(true);
  };

  // ── Helpers ──
  const isLadderPreviewValid = (): boolean => {
    const start = safeParseFloat(startAmountStr),
      target = safeParseFloat(targetLadderAmountStr),
      min = safeParseFloat(minOddsStr),
      max = safeParseFloat(maxOddsStr);
    return (
      start > 0 &&
      target > 0 &&
      min > 1 &&
      max > 1 &&
      start < target &&
      isFinite(min) &&
      isFinite(max)
    );
  };

  const syncNewGoalFromStrings = () => ({
    ...newGoal,
    startAmount: safeParseFloat(startAmountStr),
    targetLadderAmount: safeParseFloat(targetLadderAmountStr),
    minOdds: safeParseFloat(minOddsStr),
    maxOdds: safeParseFloat(maxOddsStr),
    targetAmount: safeParseFloat(targetAmountStr),
    targetROI: safeParseFloat(targetROIStr),
    targetWinRate: safeParseFloat(targetWinRateStr),
    betsPerDay: safeParseInt(betsPerDayStr),
  });

  const validateGoalNumeric = (
    data: ReturnType<typeof syncNewGoalFromStrings>,
  ): boolean => {
    if (
      data.type === "amount" &&
      (!data.targetAmount || data.targetAmount <= 0)
    ) {
      toast.error("Цільова сума > 0");
      return false;
    }
    if (data.type === "ladder") {
      if (!data.startAmount || data.startAmount <= 0) {
        toast.error("Початкова сума > 0");
        return false;
      }
      if (!data.targetLadderAmount || data.targetLadderAmount <= 0) {
        toast.error("Цільова сума > 0");
        return false;
      }
      if (data.startAmount >= data.targetLadderAmount) {
        toast.error("Ціль > початкової суми");
        return false;
      }
      if (!data.minOdds || data.minOdds < 1.01) {
        toast.error("Мін. коеф. ≥ 1.01");
        return false;
      }
      if (!data.maxOdds || data.maxOdds < 1.01) {
        toast.error("Макс. коеф. ≥ 1.01");
        return false;
      }
      if (data.minOdds >= data.maxOdds) {
        toast.error("Макс > Мін");
        return false;
      }
    }
    if (data.type === "roi" && (!data.targetROI || data.targetROI <= 0)) {
      toast.error("ROI > 0");
      return false;
    }
    if (
      data.type === "winrate" &&
      (!data.targetWinRate ||
        data.targetWinRate <= 0 ||
        data.targetWinRate > 100)
    ) {
      toast.error("Win Rate 1–100");
      return false;
    }
    return true;
  };

  const resetNewGoalForm = () => {
    setNewGoal(defaultNewGoalForm());
    setMinOddsStr("1.3");
    setMaxOddsStr("5");
    setStartAmountStr("100");
    setTargetLadderAmountStr("100000");
    setTargetAmountStr("100000");
    setTargetROIStr("50");
    setTargetWinRateStr("65");
    setBetsPerDayStr("5");
  };

  const getDisciplineStatus = (
    goal: Goal,
  ): { status: "good" | "warning"; label: string } => {
    const betsData = UserDataService.getUserData(
      currentUser,
      "mybets_data",
      [],
    );
    const goalBets = betsData.filter((bet: { goalId?: string }) =>
      ofGoal(goal, bet),
    );
    if (!goalBets.length) return { status: "good", label: "Дотримані" };
    const hasViolation = goalBets.some((bet: { odds: number }) => {
      if (goal.type === "ladder")
        return (
          bet.odds < (goal.minOdds || 0) || bet.odds > (goal.maxOdds || 999)
        );
      return false;
    });
    return hasViolation
      ? { status: "warning", label: "Відхилення" }
      : { status: "good", label: "Дотримані" };
  };

  const containerStates = {
    isStepsCalculationExpanded,
    setIsStepsCalculationExpanded,
    isLadderOverviewExpanded,
    setIsLadderOverviewExpanded,
    isStepsProgressionExpanded,
    setIsStepsProgressionExpanded,
    isRulesExpanded,
    setIsRulesExpanded,
  };

  return {
    goals,
    activeTab,
    setActiveTab,
    showCreateDialog,
    setShowCreateDialog,
    showDeleteDialog,
    setShowDeleteDialog,
    showDetailsDialog,
    setShowDetailsDialog,
    showCompletedResultModal,
    setShowCompletedResultModal,
    selectedGoal,
    setSelectedGoal,
    goalToDelete,
    isUpdating,
    newGoal,
    setNewGoal,
    minOddsStr,
    setMinOddsStr,
    maxOddsStr,
    setMaxOddsStr,
    startAmountStr,
    setStartAmountStr,
    targetLadderAmountStr,
    setTargetLadderAmountStr,
    targetAmountStr,
    setTargetAmountStr,
    targetROIStr,
    setTargetROIStr,
    targetWinRateStr,
    setTargetWinRateStr,
    betsPerDayStr,
    setBetsPerDayStr,
    activeGoals: goals.filter((g) => g.status === "active"),
    completedGoals: goals.filter((g) => g.status === "completed"),
    handleManualUpdate,
    createGoal,
    createGoalFrom,
    deleteGoal,
    setPrimaryGoal,
    updateGoal,
    togglePause,
    pauseGoal,
    finishGoal,
    confirmDeleteGoal,
    openDetailsDialog,
    openCompletedGoalResult,
    isLadderPreviewValid,
    containerStates,
    getDisciplineStatus,
  };
}

// ── Internal helpers ──
function defaultNewGoalForm(): NewGoalForm {
  return {
    name: "",
    type: "amount",
    targetAmount: 100000,
    startAmount: 100,
    targetLadderAmount: 100000,
    minOdds: 1.3,
    maxOdds: 5,
    ladderMode: "soft",
    targetROI: 50,
    targetWinRate: 65,
    betsPerDay: 5,
  };
}

function migrateLadderGoal(goal: Goal): Goal {
  if (goal.type === "ladder" && goal.steps && goal.minOdds && goal.maxOdds) {
    return {
      ...goal,
      steps: goal.steps.map((s) =>
        !s.minPlannedAmount || !s.maxPlannedAmount
          ? {
              ...s,
              minPlannedAmount:
                Math.round(s.startAmount * (goal.minOdds || 1.3) * 100) / 100,
              maxPlannedAmount:
                Math.round(s.startAmount * (goal.maxOdds || 5) * 100) / 100,
            }
          : s,
      ),
      avgOdds: goal.avgOdds || goal.minOdds,
    };
  }
  if (goal.type === "ladder" && !goal.avgOdds && goal.minOdds && goal.maxOdds)
    return { ...goal, avgOdds: goal.minOdds };
  return goal;
}

function computeGoalProgress(goal: Goal, betsData: Bet[]): Goal {
  // a failed ladder is recounted too, so a stored wrong result gets repaired
  const failedLadder = goal.type === "ladder" && goal.status === "failed";
  if (goal.status !== "active" && !failedLadder) return goal;
  if (failedLadder) {
    // only a loss keeps it failed; one finished by hand stays as it is
    const r = computeLadderProgress(goal, betsData);
    return r.status === "failed" ? r : goal;
  }
  switch (goal.type) {
    case "amount": {
      const goalBets = betsData.filter((b) => ofGoal(goal, b));
      const totalProfit = goalBets.reduce((s, b) => {
        if (b.result === "Win")
          return s + (b.profit || (b.odds - 1) * (b.amount || 100));
        if (b.result === "Loss") return s - (b.amount || 100);
        return s;
      }, 0);
      const done = totalProfit >= (goal.targetAmount || 0);
      return {
        ...goal,
        currentAmount: totalProfit,
        status: done ? "completed" : "active",
        isPrimary: done ? false : goal.isPrimary,
        completedAt: done ? new Date().toISOString() : undefined,
      };
    }
    case "ladder":
      return computeLadderProgress(goal, betsData);
    case "roi": {
      const gb = betsData.filter(
        (b) => ofGoal(goal, b) && b.result !== "Pending",
      );
      if (!gb.length) return { ...goal, currentROI: 0 };
      const stake = gb.reduce((s, b) => s + (b.amount || 100), 0);
      const profit = gb.reduce((s, b) => {
        if (b.result === "Win")
          return s + (b.profit || (b.odds - 1) * (b.amount || 100));
        if (b.result === "Loss") return s - (b.amount || 100);
        return s;
      }, 0);
      const roi = (profit / stake) * 100;
      const done = roi >= (goal.targetROI || 0);
      return {
        ...goal,
        currentROI: roi,
        status: done ? "completed" : "active",
        isPrimary: done ? false : goal.isPrimary,
        completedAt: done ? new Date().toISOString() : undefined,
      };
    }
    case "winrate": {
      const gb = betsData.filter(
        (b) => ofGoal(goal, b) && b.result !== "Pending",
      );
      if (!gb.length) return { ...goal, currentWinRate: 0 };
      const wins = gb.filter((b) => b.result === "Win").length;
      const wr = (wins / gb.length) * 100;
      const done = wr >= (goal.targetWinRate || 0);
      return {
        ...goal,
        currentWinRate: wr,
        status: done ? "completed" : "active",
        isPrimary: done ? false : goal.isPrimary,
        completedAt: done ? new Date().toISOString() : undefined,
      };
    }
    default:
      return goal;
  }
}

/** «HEROIC» for a single, «Експрес · 4» for an express */
function stepPick(b: BetT): string | undefined {
  if (journalExpress(b)) {
    const n = /(\d+)\s*x/i.exec(String(b.betType || b.format || ""))?.[1];
    return n ? `Експрес · ${n}` : "Експрес";
  }
  const p = journalSelection(b);
  return p && p !== "—" ? p : undefined;
}

/** A record belongs to a goal by its local id or the goal's backend id. */
export function ofGoal(
  g: { id: string; _backendId?: string },
  b: { goalId?: string },
): boolean {
  if (!b.goalId) return false;
  const id = String(b.goalId);
  return id === String(g.id) || (!!g._backendId && id === String(g._backendId));
}

export function computeLadderProgress(goal: Goal, betsData: Bet[]): Goal {
  // stakes in the goal's currency: a $ ladder compares a $ record in dollars, not hryvnias
  const goalCur = goal.currency === "USD" ? "USD" : "UAH";
  const stakeIn = (b: Bet) => betAmountIn(b as unknown as BetT, goalCur);
  const minOdds = goal.minOdds || 1.3,
    maxOdds = goal.maxOdds || 5;
  // A lost record of this ladder: «strict» — the ladder is over (failed);
  // «soft» — it starts again from step 1, so only wins after the last loss count.
  const ts = (b: Bet) => new Date(b.date).getTime() || 0;
  // which record came first: by when it was added, the match date only as a
  // fallback — the match date of the losing record can be earlier than the
  // wins before it, which used to wipe the whole ladder
  const order = (b: Bet) => new Date(b.createdAt || "").getTime() || ts(b);
  // a cash-out closes the record early: whatever came back is the new bank,
  // it is neither a full win nor a lost ladder
  const cashedOut = (b: Bet) => isCashout(b as unknown as BetT);
  const losses = betsData
    .filter((b) => ofGoal(goal, b) && b.result === "Loss" && !cashedOut(b))
    .sort((a, b) => order(a) - order(b));
  // any lost record ends the ladder: it goes to «Завершені» with the lost
  // step in red (the old «soft» mode that restarted from step 1 is gone)
  const strict = true;
  const cut = strict
    ? losses.length
      ? order(losses[0])
      : Infinity
    : losses.length
      ? order(losses[losses.length - 1])
      : -Infinity;
  const inPlay = (b: Bet) => (strict ? order(b) <= cut : order(b) > cut);
  const goalBets = betsData.filter(
    (b) => ofGoal(goal, b) && (b.result === "Win" || cashedOut(b)) && inPlay(b),
  );
  const oddsBets = betsData.filter(
    (b) =>
      !b.goalId &&
      b.result === "Win" &&
      b.odds >= minOdds &&
      b.odds <= maxOdds &&
      inPlay(b),
  );
  const allBets = [...goalBets, ...oddsBets].filter(
    (b, i, a) => a.findIndex((x) => x === b) === i,
  );
  const sorted = allBets.sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

  let stepIdx = 0;
  let bank = goal.startAmount || 0;
  const steps: LadderStep[] = (goal.steps || []).map((s, i) => ({
    ...s,
    status: i === 0 ? ("current" as const) : ("locked" as const),
    actualAmount: undefined,
    actualOdds: undefined,
    deviation: undefined,
    completedAt: undefined,
    overOdds: undefined,
    pick: undefined,
  }));
  const used = new Set<number>();

  for (let si = 0; si < steps.length; si++) {
    const cs = steps[si];
    let bestBet: Bet | null = null,
      bestIdx = -1,
      bestDiff = Infinity;
    for (let bi = 0; bi < sorted.length; bi++) {
      if (used.has(bi)) continue;
      const bet = sorted[bi];
      const diff = Math.abs(stakeIn(bet) - cs.startAmount);
      const diffPct = cs.startAmount ? diff / cs.startAmount : 999;
      const tol = bet.goalId ? 0.8 : 0.5;
      if (
        diffPct <= tol &&
        // higher odds than the goal allows still make the step (flagged «!»), lower ones do not
        bet.odds >= minOdds &&
        diffPct < bestDiff
      ) {
        bestBet = bet;
        bestIdx = bi;
        bestDiff = diffPct;
      }
    }
    if (!bestBet) break;
    used.add(bestIdx);
    const co = cashedOut(bestBet);
    const actual = co
      ? Math.max(
          0,
          Math.round(
            (stakeIn(bestBet) +
              (betProfitIn(bestBet as unknown as BetT, goalCur) ?? 0)) *
              100,
          ) / 100,
        )
      : Math.round(stakeIn(bestBet) * bestBet.odds * 100) / 100;
    if (co && actual < cs.startAmount - 1e-9) {
      // cashed out for less than the stake: go back to the step this money buys
      let back = si;
      while (back > 0 && steps[back].startAmount > actual + 1e-9) back--;
      for (let k = back + 1; k < steps.length; k++)
        steps[k] = {
          ...steps[k],
          status: "locked",
          actualAmount: undefined,
          actualOdds: undefined,
          deviation: undefined,
          completedAt: undefined,
          overOdds: undefined,
          pick: undefined,
          cashout: undefined,
          afterCashout: undefined,
        };
      steps[back] = {
        ...steps[back],
        startAmount: actual,
        minPlannedAmount: Math.round(actual * minOdds * 100) / 100,
        maxPlannedAmount: Math.round(actual * maxOdds * 100) / 100,
        status: "current",
        actualAmount: undefined,
        actualOdds: undefined,
        deviation: undefined,
        completedAt: undefined,
        overOdds: undefined,
        pick: undefined,
        cashout: undefined,
        afterCashout: true,
      };
      stepIdx = back;
      bank = actual;
      si = back - 1; // the loop moves on to `back` again, now with the smaller stake
      continue;
    }
    const minPlanned =
      cs.minPlannedAmount || Math.round(cs.startAmount * minOdds * 100) / 100;
    steps[si] = {
      ...cs,
      status: "completed",
      completedAt: bestBet.date,
      actualAmount: actual,
      actualOdds: bestBet.odds,
      deviation: actual - minPlanned,
      overOdds: bestBet.odds > maxOdds + 1e-9,
      pick: stepPick(bestBet as unknown as BetT),
      pickGame: (bestBet as { game?: string }).game,
      cashout: co || undefined,
    };
    stepIdx = si + 1;
    bank = actual;
    if (si + 1 < steps.length)
      steps[si + 1] = {
        ...steps[si + 1],
        startAmount: actual,
        minPlannedAmount: Math.round(actual * minOdds * 100) / 100,
        maxPlannedAmount: Math.round(actual * maxOdds * 100) / 100,
        status: "current",
      };
  }

  const currentBank = bank;
  const remaining = calculateRemainingSteps(
    currentBank,
    goal.targetLadderAmount || 100000,
    minOdds,
  );
  const done = currentBank >= (goal.targetLadderAmount || 100000);
  // strict ladder: the first lost record ends it
  const lost = strict && losses.length > 0 && !done;

  if (
    (stepIdx > 0 || currentBank !== (goal.startAmount || 0)) &&
    stepIdx < steps.length &&
    remaining > 0
  ) {
    const keep = steps[stepIdx];
    let running = currentBank;
    const totalNew = stepIdx + remaining;
    steps.splice(stepIdx);
    for (let i = stepIdx; i < totalNew; i++) {
      const minP = Math.round(running * minOdds * 100) / 100,
        maxP = Math.round(running * maxOdds * 100) / 100;
      steps.push({
        step: i + 1,
        startAmount: running,
        minPlannedAmount: minP,
        maxPlannedAmount: maxP,
        status: i === stepIdx ? "current" : "locked",
        afterCashout: i === stepIdx ? keep?.afterCashout : undefined,
      });
      running = Math.round(running * minOdds * 100) / 100;
    }
  }

  if (lost && steps[stepIdx]) {
    // the step that was lost: show what it was on and at what odds
    const lb = losses[0];
    steps[stepIdx] = {
      ...steps[stepIdx],
      actualOdds: lb.odds || undefined,
      pick: stepPick(lb as unknown as BetT),
      pickGame: (lb as { game?: string }).game,
    };
  }

  return {
    ...goal,
    avgOdds: minOdds,
    currentStep: stepIdx,
    totalSteps: stepIdx + remaining,
    currentBank,
    steps,
    status: done ? "completed" : lost ? "failed" : "active",
    isPrimary: done || lost ? false : goal.isPrimary,
    completedAt: done
      ? new Date().toISOString()
      : lost
        ? new Date(order(losses[0])).toISOString()
        : undefined,
  };
}
