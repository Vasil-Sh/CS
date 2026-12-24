import { useEffect, useState } from "react";
import { readPrefs } from "@/components/profile/v4/profileV4Model";
import "./UserName.css";

/** «Показувати юзернейм» from Profile → Нижня панель; follows the switch live. */
export function useNameShown(username: string): boolean {
  const [shown, setShown] = useState(() => readPrefs(username).showUsername);
  useEffect(() => {
    const sync = () => setShown(readPrefs(username).showUsername);
    sync();
    window.addEventListener("mq-prefs", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("mq-prefs", sync);
      window.removeEventListener("storage", sync);
    };
  }, [username]);
  return shown;
}

/** The username, or a blurred stand-in: the real name is not in the page then,
 *  so it cannot be read back from a screenshot. */
export function UserName({
  username,
  at = true,
}: {
  username: string;
  at?: boolean;
}) {
  const shown = useNameShown(username);
  const pre = at ? "@" : "";
  if (shown) return <>{pre + username}</>;
  return (
    <>
      <span className="mq-name-hid" aria-hidden="true">
        {pre}username
      </span>
      <span className="sr-only">Юзернейм приховано</span>
    </>
  );
}
