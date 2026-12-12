import { logRender } from "@/lib/devLogger";
import GoalsV4 from "@/components/goals/v4/GoalsV4";

export default function Goals() {
  logRender("Goals");
  return <GoalsV4 />;
}
