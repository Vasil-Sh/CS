import { logRender } from "@/lib/devLogger";
import StrategiesV4 from "@/components/strategy/v4/StrategiesV4";

export default function StrategyWorkspace() {
  logRender("Strategies");
  return <StrategiesV4 />;
}
