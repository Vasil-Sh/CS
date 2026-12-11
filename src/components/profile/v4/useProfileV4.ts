import { useCallback, useEffect, useState } from "react";
import { UserDataService } from "@/lib/userDataService";
import { BankrollService } from "@/lib/bankrollService";
import { useAppStore } from "@/stores/appStore";
import {
  DEFAULT_PREFS,
  MOVEMENTS_KEY,
  PREFS_KEY,
  movementsTotal,
  readPrefs,
  type BankMovement,
  type ProfilePrefs,
} from "./profileV4Model";

const MAX_STAKE_KEY = "max_stake_percent";

/** Writes the movement total into the bank so every screen sees it. */
function applyMovements(username: string, list: BankMovement[]) {
  const data = BankrollService.getBankrollData(username);
  if (!data) return;
  const total = movementsTotal(list);
  if (data.manualAdjustments === total) return;
  UserDataService.setUserDataSync(username, "bankroll_data", {
    ...data,
    manualAdjustments: total,
    lastUpdated: new Date().toISOString(),
  });
}

/**
 * Profile settings, money movements and the max stake: kept locally first,
 * then mirrored into the account preferences on the server.
 */
export function useProfileV4(username: string) {
  const bumpBankroll = useAppStore((s) => s.bumpBankroll);
  const [prefs, setPrefsState] = useState<ProfilePrefs>(() =>
    readPrefs(username),
  );
  const [movements, setMovements] = useState<BankMovement[]>(
    () =>
      UserDataService.getUserData<BankMovement[]>(
        username,
        MOVEMENTS_KEY,
        [],
      ) || [],
  );
  const [maxStakePercent, setMaxStakeState] = useState<number>(
    () => UserDataService.getUserData<number>(username, MAX_STAKE_KEY, 5) || 5,
  );
  const [syncError, setSyncError] = useState(false);

  // Server copy wins only where the device has nothing yet.
  useEffect(() => {
    let alive = true;
    UserDataService.fetchUserPrefs()
      .then((res) => {
        if (!alive || !res) return;
        const remote = (res.preferences || {}) as {
          profile?: Partial<ProfilePrefs>;
          bankMovements?: BankMovement[];
        };
        if (
          remote.profile &&
          !UserDataService.getUserData(username, PREFS_KEY, null)
        ) {
          const merged = { ...DEFAULT_PREFS, ...remote.profile };
          UserDataService.setUserDataSync(username, PREFS_KEY, merged);
          setPrefsState(merged);
        }
        const localMoves = UserDataService.getUserData<BankMovement[]>(
          username,
          MOVEMENTS_KEY,
          [],
        );
        if (
          Array.isArray(remote.bankMovements) &&
          remote.bankMovements.length &&
          !localMoves?.length
        ) {
          UserDataService.setUserDataSync(
            username,
            MOVEMENTS_KEY,
            remote.bankMovements,
          );
          setMovements(remote.bankMovements);
          applyMovements(username, remote.bankMovements);
          bumpBankroll();
        }
        if (
          typeof res.maxStakePercent === "number" &&
          res.maxStakePercent > 0
        ) {
          UserDataService.setUserDataSync(
            username,
            MAX_STAKE_KEY,
            res.maxStakePercent,
          );
          setMaxStakeState(res.maxStakePercent);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [username, bumpBankroll]);

  // Keep the bank in step with movements (setInitialBank used to reset it).
  useEffect(() => {
    applyMovements(username, movements);
  }, [username, movements]);

  const push = useCallback(
    (data: Parameters<typeof UserDataService.saveUserPrefs>[0]) => {
      UserDataService.saveUserPrefs(data)
        .then(() => setSyncError(false))
        .catch(() => setSyncError(true));
    },
    [],
  );

  const setPrefs = useCallback(
    (patch: Partial<ProfilePrefs>) => {
      setPrefsState((prev) => {
        const next = { ...prev, ...patch };
        UserDataService.setUserDataSync(username, PREFS_KEY, next);
        push({ preferences: { profile: next } });
        // AppShellV4 перечитує «Нижню панель»
        queueMicrotask(() => window.dispatchEvent(new Event("mq-prefs")));
        return next;
      });
    },
    [username, push],
  );

  const addMovement = useCallback(
    (m: Omit<BankMovement, "id">) => {
      setMovements((prev) => {
        const next = [...prev, { ...m, id: `${Date.now()}` }].sort((a, b) =>
          a.date.localeCompare(b.date),
        );
        UserDataService.setUserDataSync(username, MOVEMENTS_KEY, next);
        applyMovements(username, next);
        push({ preferences: { bankMovements: next } });
        return next;
      });
      bumpBankroll();
    },
    [username, push, bumpBankroll],
  );

  const removeMovement = useCallback(
    (id: string) => {
      setMovements((prev) => {
        const next = prev.filter((m) => m.id !== id);
        UserDataService.setUserDataSync(username, MOVEMENTS_KEY, next);
        applyMovements(username, next);
        push({ preferences: { bankMovements: next } });
        return next;
      });
      bumpBankroll();
    },
    [username, push, bumpBankroll],
  );

  const setMaxStake = useCallback(
    (value: number) => {
      const v = Math.min(100, Math.max(1, Math.round(value)));
      setMaxStakeState(v);
      UserDataService.setUserDataSync(username, MAX_STAKE_KEY, v);
      push({ maxStakePercent: v });
    },
    [username, push],
  );

  return {
    prefs,
    setPrefs,
    movements,
    addMovement,
    removeMovement,
    maxStakePercent,
    setMaxStake,
    syncError,
  };
}
