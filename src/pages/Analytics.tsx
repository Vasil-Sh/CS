// «Аналітика» — сторінка: записи з локальної копії одразу, потім із сервера.
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useAppStore } from "@/stores/appStore";
import { UserDataService } from "@/lib/userDataService";
import type { Bet } from "@/types/betting";
import AnalyticsV4 from "@/components/analytics/v4/AnalyticsV4";

export default function Analytics() {
  const { user } = useAuth();
  const username = user?.username || "";
  const bankrollVersion = useAppStore((s) => s.bankrollVersion);
  const [bets, setBets] = useState<Bet[]>(() => {
    const l = username
      ? UserDataService.getUserData<Bet[]>(username, "mybets_data", [])
      : [];
    return Array.isArray(l) ? l : [];
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = (await UserDataService.fetchBets()) as Bet[];
      setBets(Array.isArray(list) ? list : []);
      setError("");
    } catch (e) {
      const st =
        (e as { status?: number })?.status ??
        (e as { response?: { status?: number } })?.response?.status;
      setError(st ? String(st) : "NET");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load, bankrollVersion]);

  return (
    <AnalyticsV4
      bets={bets}
      username={username}
      loading={loading}
      error={error}
      onRetry={() => void load()}
    />
  );
}
