// ═══════════════════════════════════════════
// useTiltBlock — extracted tilt protection hook
// Previously duplicated in CS2BettingForm (~110 lines)
// ═══════════════════════════════════════════

import { useState, useEffect, useMemo, useRef } from "react";
import { UserDataService } from "@/lib/userDataService";
import type { BetRecord } from "@/hooks/useBettingForm";
import type { CS2Strategy } from "@/types/strategy";
import { readPrefs } from "@/components/profile/v4/profileV4Model";

export interface TiltBlockResult {
  blocked: boolean;
  reason: string;
  minutesLeft: number;
  /** When the pause ends (ms). */
  until: number;
  /** Pause length in minutes. */
  total: number;
  /** Losses in a row that started it. */
  losses: number;
  strategyName: string;
}
const NONE: TiltBlockResult = {
  blocked: false,
  reason: "",
  minutesLeft: 0,
  until: 0,
  total: 0,
  losses: 0,
  strategyName: "",
};

interface StrategyLimits {
  enabled?: boolean;
  blockAfterLosses?: number;
  blockDurationMinutes?: number;
}

/**
 * Tilt protection: auto-blocks betting after N consecutive losses
 * per the primary strategy's activityLimits config.
 *
 * Auto-resets when: block expires, strategy changes, or strategy is disabled.
 */
export function useTiltBlock(
  currentUser: string,
  primaryStrategy: CS2Strategy | null,
  apiBets: BetRecord[],
) {
  const [tiltTick, setTiltTick] = useState(0);
  const apiBetsRef = useRef(apiBets);
  apiBetsRef.current = apiBets;

  // Auto-reset tilt block when time expires (poll every 30s)
  const tiltBlock = useMemo((): TiltBlockResult => {
    const blockKey = `tilt_block_${currentUser}`;
    // Основна стратегія має пріоритет; без неї — перемикач у Профілі
    // «Пауза після 3 програшів» (12 год).
    const strategyLimits = primaryStrategy?.activityLimits as
      StrategyLimits | undefined;
    const limits: StrategyLimits | undefined = strategyLimits?.enabled
      ? strategyLimits
      : readPrefs(currentUser).tiltPause
        ? { enabled: true, blockAfterLosses: 3, blockDurationMinutes: 720 }
        : undefined;
    const stored = localStorage.getItem(blockKey);
    if (stored) {
      try {
        const block = JSON.parse(stored) as {
          until: number;
          reason: string;
          strategyName?: string;
          losses?: number;
          minutes?: number;
        };
        if (Date.now() < block.until) {
          if (
            !limits?.enabled ||
            (block.strategyName &&
              block.strategyName !== (primaryStrategy?.name || ""))
          ) {
            localStorage.removeItem(blockKey);
          } else {
            const minutesLeft = Math.ceil((block.until - Date.now()) / 60000);
            return {
              blocked: true,
              reason: block.reason,
              minutesLeft,
              until: block.until,
              total:
                block.minutes ??
                Math.max(minutesLeft, limits?.blockDurationMinutes ?? 60),
              losses:
                block.losses ??
                Number(
                  /(\d+)/.exec(block.reason)?.[1] ||
                    limits?.blockAfterLosses ||
                    3,
                ),
              strategyName: block.strategyName || "",
            };
          }
        } else {
          localStorage.removeItem(blockKey);
        }
      } catch {
        localStorage.removeItem(blockKey);
      }
    }

    const blockAfter = limits?.enabled ? (limits.blockAfterLosses ?? 3) : null;

    if (!blockAfter || blockAfter < 1) return NONE;

    const allBets =
      apiBetsRef.current.length > 0
        ? apiBetsRef.current
        : UserDataService.getUserData<BetRecord[]>(
            currentUser,
            "mybets_data",
            [],
          );

    const ts = (b: BetRecord): number => {
      const c = b.createdAt;
      if (typeof c === "string") return new Date(c).getTime();
      if (typeof c === "number") return c;
      return new Date(b.date).getTime();
    };
    const sorted = [...allBets]
      .filter((b: BetRecord) => b.result === "Win" || b.result === "Loss")
      .sort((a, b) => ts(b) - ts(a));

    let consecutiveLosses = 0;
    for (const b of sorted) {
      if (b.result === "Loss") consecutiveLosses++;
      else break;
    }

    if (consecutiveLosses >= blockAfter) {
      const blockMinutes = limits?.blockDurationMinutes ?? 60;
      const until = Date.now() + blockMinutes * 60000;
      const reason = `Заблоковано через ${consecutiveLosses} поспіль програшів (потрібно ${blockAfter})`;
      localStorage.setItem(
        blockKey,
        JSON.stringify({
          until,
          reason,
          strategyName: primaryStrategy?.name || "",
          losses: consecutiveLosses,
          minutes: blockMinutes,
        }),
      );
      UserDataService.createTiltBlock({
        until: new Date(until).toISOString(),
        reason,
        strategyName: primaryStrategy?.name || "",
      }).catch(() => {});
      return {
        blocked: true,
        reason,
        minutesLeft: blockMinutes,
        until,
        total: blockMinutes,
        losses: consecutiveLosses,
        strategyName: primaryStrategy?.name || "",
      };
    }

    return NONE;
  }, [currentUser, primaryStrategy, tiltTick]);

  useEffect(() => {
    if (!tiltBlock.blocked) return;
    const interval = setInterval(() => {
      setTiltTick((t) => t + 1);
    }, 30000);
    return () => clearInterval(interval);
  }, [tiltBlock.blocked]);

  return tiltBlock;
}
