import TelegramV4 from "@/components/telegram/v4/TelegramV4";
import { logRender } from "@/lib/devLogger";

export default function Telegram() {
  logRender("Telegram");
  return <TelegramV4 />;
}
