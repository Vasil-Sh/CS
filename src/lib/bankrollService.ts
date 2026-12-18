// ═══════════════════════════════════════════
// Bankroll Service — dual-currency (UAH + USD)
// ═══════════════════════════════════════════

import { api } from "./apiClient";
import { UserDataService } from "./userDataService";
import type { Bet } from "@/types/betting";

interface BankrollData {
  /** Total initial bank in UAH (backward compat + unified API) */
  initialBank: number;
  /** UAH-only initial bank */
  initialBankUAH: number;
  /** USD-only initial bank (stored in USD) */
  initialBankUSD: number;
  /** Exchange rate used when USD bank was set */
  exchangeRate: number;
  manualAdjustments: number;
  lastUpdated: string;
}

export interface BankrollStats {
  initialBank: number;
  currentBank: number;
  totalProfit: number;
  roi: number;
}

export interface DualBankrollStats {
  uah: BankrollStats;
  usd: BankrollStats;
}

export class BankrollService {
  private static STORAGE_KEY = "bankroll_data";

  static isInitialized(username: string): boolean {
    const data = UserDataService.getUserData<BankrollData>(
      username,
      this.STORAGE_KEY,
      null as unknown as BankrollData,
    );
    return (
      data !== null &&
      (data.initialBankUAH !== undefined || data.initialBank !== undefined)
    );
  }

  static isInitializedUSD(username: string): boolean {
    const data = UserDataService.getUserData<BankrollData>(
      username,
      this.STORAGE_KEY,
      null as unknown as BankrollData,
    );
    return (
      data !== null &&
      data.initialBankUSD !== undefined &&
      data.initialBankUSD > 0
    );
  }

  static async setInitialBank(
    username: string,
    amount: number,
    currency: "UAH" | "USD" = "UAH",
    exchangeRate: number = 0,
  ): Promise<void> {
    const existing = UserDataService.getUserData<BankrollData>(
      username,
      this.STORAGE_KEY,
      null as unknown as BankrollData,
    ) || {
      initialBank: 0,
      initialBankUAH: 0,
      initialBankUSD: 0,
      exchangeRate: 0,
      manualAdjustments: 0,
      lastUpdated: "",
    };
    const data: BankrollData = {
      initialBank:
        currency === "UAH"
          ? amount + (existing.initialBankUSD * existing.exchangeRate || 0)
          : (existing.initialBankUAH || 0) + amount * (exchangeRate || 41.5),
      initialBankUAH:
        currency === "UAH" ? amount : existing.initialBankUAH || 0,
      initialBankUSD:
        currency === "USD" ? amount : existing.initialBankUSD || 0,
      exchangeRate:
        currency === "USD" && exchangeRate > 0
          ? exchangeRate
          : existing.exchangeRate || 0,
      // Money movements from the Profile live here — keep them.
      manualAdjustments: existing.manualAdjustments || 0,
      lastUpdated: new Date().toISOString(),
    };
    // Write to localStorage FIRST (non-blocking), then sync to API
    UserDataService.setUserDataSync(username, this.STORAGE_KEY, data);
    try {
      await api.post("/bankroll", {
        initialBank: data.initialBank,
        initialBankUSD: data.initialBankUSD,
        exchangeRate: data.exchangeRate,
      });
    } catch (err) {
      if (import.meta.env.DEV) console.warn("[API sync] failed:", String(err));
    }
  }

  static getBankrollData(username: string): BankrollData | null {
    const data = UserDataService.getUserData<BankrollData>(
      username,
      this.STORAGE_KEY,
      null as unknown as BankrollData,
    );
    if (!data) return null;
    // Migrate old format (only initialBank, no split)
    if (data.initialBankUAH === undefined) {
      data.initialBankUAH = data.initialBank || 0;
      data.initialBankUSD = 0;
      data.exchangeRate = 0;
    }
    return data;
  }

  static calculateTotalProfit(bets: Bet[], currency?: "UAH" | "USD"): number {
    const filtered = currency
      ? bets.filter(
          (b) => b.currency === currency || (!b.currency && currency === "UAH"),
        )
      : bets;
    return filtered
      .filter((bet) => bet.result !== "Pending")
      .reduce((sum, bet) => sum + (bet.profit || 0), 0);
  }

  static calculateTotalProfitUSD(bets: Bet[]): number {
    return bets
      .filter(
        (b) =>
          (b.currency === "USD" ||
            (!!b.exchangeRate && Number(b.exchangeRate) > 0)) &&
          b.result !== "Pending",
      )
      .reduce((sum, bet) => {
        const profit = bet.profit || 0;
        const rate = bet.exchangeRate ? Number(bet.exchangeRate) : 41.5;
        return sum + (rate > 0 ? profit / rate : 0);
      }, 0);
  }

  static getBankrollStats(username: string, bets: Bet[]): BankrollStats {
    const data = this.getBankrollData(username);
    const totalProfit = this.calculateTotalProfit(bets);

    if (!data) {
      // No bankroll data — use zero as initial bank.
      return {
        initialBank: 0,
        currentBank: Math.max(0, totalProfit),
        totalProfit,
        roi: 0,
      };
    }
    const currentBank = Math.max(
      0,
      (data.initialBankUAH || 0) + totalProfit + data.manualAdjustments,
    );
    const roi =
      data.initialBankUAH > 0 ? (totalProfit / data.initialBankUAH) * 100 : 0;
    return {
      initialBank: data.initialBankUAH || 0,
      currentBank,
      totalProfit,
      roi,
    };
  }

  static getBankrollStatsDual(
    username: string,
    bets: Bet[],
  ): DualBankrollStats {
    const data = this.getBankrollData(username);
    const profitUAH = this.calculateTotalProfit(bets, "UAH");
    const profitUSD = this.calculateTotalProfitUSD(bets);

    if (!data) {
      return {
        uah: {
          initialBank: 0,
          currentBank: Math.max(0, profitUAH),
          totalProfit: profitUAH,
          roi: 0,
        },
        usd: {
          initialBank: 0,
          currentBank: Math.max(0, profitUSD),
          totalProfit: profitUSD,
          roi: 0,
        },
      };
    }

    const currentUAH = Math.max(
      0,
      (data.initialBankUAH || 0) + profitUAH + data.manualAdjustments,
    );
    const roiUAH =
      data.initialBankUAH > 0 ? (profitUAH / data.initialBankUAH) * 100 : 0;

    const currentUSD = Math.max(0, (data.initialBankUSD || 0) + profitUSD);
    const roiUSD =
      data.initialBankUSD > 0 ? (profitUSD / data.initialBankUSD) * 100 : 0;

    return {
      uah: {
        initialBank: data.initialBankUAH || 0,
        currentBank: currentUAH,
        totalProfit: profitUAH,
        roi: roiUAH,
      },
      usd: {
        initialBank: data.initialBankUSD || 0,
        currentBank: currentUSD,
        totalProfit: profitUSD,
        roi: roiUSD,
      },
    };
  }

  static validateBetAmount(
    username: string,
    bets: Bet[],
    betAmount: number,
    currency: "UAH" | "USD" = "UAH",
  ): {
    isValid: boolean;
    warning?: string;
  } {
    if (currency === "USD") {
      if (!this.isInitializedUSD(username)) return { isValid: true };
      const dual = this.getBankrollStatsDual(username, bets);
      if (betAmount > dual.usd.currentBank) {
        return {
          isValid: false,
          warning: "Ставка перевищує поточний банк (USD)",
        };
      }
      return { isValid: true };
    }
    const stats = this.getBankrollStats(username, bets);
    if (!this.isInitialized(username)) return { isValid: true };
    if (betAmount > stats.currentBank) {
      return { isValid: false, warning: "Ставка перевищує поточний банк" };
    }
    return { isValid: true };
  }

  // ═══ API-backed methods ═══
  static async fetchBankroll(): Promise<
    BankrollStats & { initialBankUSD?: number; exchangeRate?: number }
  > {
    const data = await api.get<Record<string, number>>("/bankroll");
    return {
      initialBank: data.initialBank || 0,
      currentBank: data.currentBank || 0,
      totalProfit: data.totalProfit || 0,
      roi: data.roi || 0,
      initialBankUSD: data.initialBankUSD || 0,
      exchangeRate: data.exchangeRate || 0,
    };
  }

  /** Sync API bankroll data into localStorage (called when API returns successfully) */
  static syncFromAPI(
    username: string,
    apiData: {
      initialBank?: number;
      initialBankUSD?: number;
      exchangeRate?: number;
    },
  ): void {
    if (
      apiData.initialBank === undefined &&
      apiData.initialBankUSD === undefined &&
      apiData.exchangeRate === undefined
    )
      return;
    const existing = this.getBankrollData(username);
    if (!existing) return;
    if (apiData.initialBank !== undefined)
      existing.initialBankUAH = apiData.initialBank;
    if (apiData.initialBankUSD !== undefined)
      existing.initialBankUSD = apiData.initialBankUSD;
    if (apiData.exchangeRate !== undefined)
      existing.exchangeRate = apiData.exchangeRate;
    UserDataService.setUserDataSync(username, this.STORAGE_KEY, existing);
  }

  /**
   * Bank is kept in localStorage. On a new device, another browser or after the
   * storage was cleared, it is missing locally while the server still has it —
   * restore it then. A bank set on this device is never overwritten.
   * Returns true when something was restored.
   */
  static async restoreFromAPI(username: string): Promise<boolean> {
    const local = this.getBankrollData(username);
    const localSet =
      !!local &&
      ((local.initialBankUAH || 0) > 0 ||
        (local.initialBankUSD || 0) > 0 ||
        (local.manualAdjustments || 0) !== 0);
    if (localSet) return false;
    const srv = await api.get<Record<string, number | string>>("/bankroll");
    const n = (v: unknown) => {
      const x = Number(v);
      return Number.isFinite(x) ? x : 0;
    };
    const total = n(srv?.initialBank);
    const usd = n(srv?.initialBankUSD);
    const rate = n(srv?.exchangeRate);
    const adj = n(srv?.manualAdjustments);
    if (total <= 0 && usd <= 0 && adj === 0) return false;
    const uah = Math.max(0, total - (usd > 0 && rate > 0 ? usd * rate : 0));
    UserDataService.setUserDataSync<BankrollData>(username, this.STORAGE_KEY, {
      initialBank: total,
      initialBankUAH: uah,
      initialBankUSD: usd,
      exchangeRate: rate,
      manualAdjustments: local?.manualAdjustments || adj,
      lastUpdated: new Date().toISOString(),
    });
    return true;
  }

  static async setInitialBankApi(
    amount: number,
  ): Promise<Record<string, unknown>> {
    return api.post("/bankroll", { initialBank: amount });
  }

  static async adjustBankroll(
    amount: number,
  ): Promise<Record<string, unknown>> {
    return api.post("/bankroll/adjust", { amount });
  }
}
