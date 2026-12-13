import { useEffect, useState } from "react";
import { useData } from "@/contexts/DataContext";
import ErrorBoundary from "@/components/ErrorBoundary";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MatchesAI } from "@/components/matches/v4/MatchesAI";
import PredictionsModal from "@/components/PredictionsModal";
import AddToRiskyTeamsModal from "@/components/matches/AddToRiskyTeamsModal";
import PastDaysModal from "@/components/matches/PastDaysModal";
import MatchesV4 from "@/components/matches/v4/MatchesV4";
import { useAuth } from "@/contexts/AuthContext";
import type { ScheduleAdCampaign } from "@/components/matches/ScheduleAdvertisement";
import { fetchActiveBanners, fetchBannerSlots } from "@/lib/bannerApi";
import { useMatches } from "@/hooks/useMatches";

export type { Match } from "@/hooks/useMatches";

export default function Matches() {
  const m = useMatches();
  const { bets } = useData();
  const { user } = useAuth();
  const [noteTeam, setNoteTeam] = useState<string>();
  const [phone, setPhone] = useState(
    () =>
      typeof window !== "undefined" &&
      !!window.matchMedia?.("(max-width: 640px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia?.("(max-width: 640px)");
    if (!mq) return;
    const on = () => setPhone(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  const [banners, setBanners] = useState<{
    top: ScheduleAdCampaign | null;
    bottom: ScheduleAdCampaign | null;
  }>({ top: null, bottom: null });
  const riskyMatch = m.selectedRiskyMatch;
  const game = riskyMatch?.game || "CS2";
  const team1RiskInfo = m.getTeamRiskInfo(riskyMatch?.team1 || "", game);
  const team2RiskInfo = m.getTeamRiskInfo(riskyMatch?.team2 || "", game);

  useEffect(() => {
    let cancelled = false;
    const refresh = () =>
      Promise.all([fetchActiveBanners(), fetchBannerSlots()]).then(
        ([campaigns, slots]) => {
          if (cancelled) return;
          setBanners(campaigns);
          void slots;
        },
      );
    void refresh();
    const timer = setInterval(refresh, 60000);
    return () => {
      clearInterval(timer);
      cancelled = true;
    };
  }, []);

  return (
    <TooltipProvider>
      <ErrorBoundary>
        <MatchesV4
          m={m}
          bets={bets}
          username={user?.username || ""}
          ads={banners}
          onNote={(match, team) => {
            setNoteTeam(team);
            m.handleAddToRisky(match);
          }}
        />
        <MatchesAI
          open={m.aiModalOpen}
          phone={phone}
          match={m.selectedMatch}
          rec={m.aiRecommendation}
          loading={m.aiLoading}
          onClose={() => m.setAiModalOpen(false)}
          onRetry={() =>
            m.selectedMatch && m.handleAiRecommend(m.selectedMatch)
          }
          onAdd={() => {
            m.setAiModalOpen(false);
            if (m.selectedMatch) m.handleAddToBets(m.selectedMatch);
          }}
        />
        <PredictionsModal
          open={m.predictionsModalOpen}
          onClose={() => m.setPredictionsModalOpen(false)}
          match={m.selectedMatch}
        />
        <AddToRiskyTeamsModal
          open={m.riskyModalOpen}
          onClose={() => m.setRiskyModalOpen(false)}
          game={game}
          initialTeam={noteTeam}
          team1={{ name: riskyMatch?.team1 || "", logo: riskyMatch?.logoTeam1 }}
          team2={{ name: riskyMatch?.team2 || "", logo: riskyMatch?.logoTeam2 }}
          team1Risky={!!team1RiskInfo}
          team2Risky={!!team2RiskInfo}
          team1Existing={team1RiskInfo}
          team2Existing={team2RiskInfo}
          onSaved={m.handleRiskySaved}
        />
        <PastDaysModal
          open={m.pastDaysModalOpen}
          onClose={() => m.setPastDaysModalOpen(false)}
        />
      </ErrorBoundary>
    </TooltipProvider>
  );
}
