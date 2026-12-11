import { logRender } from "@/lib/devLogger";
import RiskV4 from "@/components/risk/v4/RiskV4";

export default function RiskyTeams() {
  logRender("RiskyTeams");
  return <RiskV4 />;
}
