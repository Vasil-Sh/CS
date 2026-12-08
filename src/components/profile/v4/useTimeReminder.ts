import { useEffect } from "react";
import { toast } from "sonner";
import { readPrefs } from "./profileV4Model";

const KEY = "matchiq_session_started";
const HOUR = 3_600_000;

/** «Нагадати про час»: a gentle toast after every hour in the app. */
export function useTimeReminder(username: string) {
  useEffect(() => {
    if (!username) return;
    if (!sessionStorage.getItem(KEY))
      sessionStorage.setItem(KEY, String(Date.now()));
    const tick = () => {
      if (!readPrefs(username).timeReminder) return;
      const started = Number(sessionStorage.getItem(KEY)) || Date.now();
      const hours = Math.floor((Date.now() - started) / HOUR);
      const shown = Number(sessionStorage.getItem(`${KEY}_shown`)) || 0;
      if (hours >= 1 && hours > shown) {
        sessionStorage.setItem(`${KEY}_shown`, String(hours));
        toast(`Ви в MatchIQ вже ${hours} год поспіль`, {
          description:
            "Можливо, час на перерву. Нагадування вимикається в Профілі.",
          duration: 10_000,
        });
      }
    };
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [username]);
}
