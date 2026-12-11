// «Джерело» у «Додати запис»: з якої Telegram-групи прогноз або власний аналіз.
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Send } from "lucide-react";
import { UserDataService } from "@/lib/userDataService";
import { readTrust, type TgGroup } from "./tgModel";
import "./SourcePicker.css";

export default function SourcePicker({
  username,
  value,
  onChange,
}: {
  username: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const groups = useMemo(
    () =>
      username
        ? UserDataService.getUserData<TgGroup[]>(username, "tg_groups", []) ||
          []
        : [],
    [username],
  );
  const trust = useMemo(
    () => (username ? readTrust(username) : {}),
    [username],
  );
  const keyOf = (g: TgGroup) => g._backendId || g.id;
  const picked = groups.find((g) => keyOf(g) === value);
  const t = picked ? trust[keyOf(picked)] : undefined;
  const label = value === "own" ? "Власний аналіз" : picked?.name;

  return (
    <details className="single-options entry-source">
      <summary>
        <Send size={16} /> Джерело <span>{label || "необов’язково"}</span>
        <ChevronDown size={14} />
      </summary>
      <div className="entry-source-body">
        <div
          className="entry-source-chips"
          role="radiogroup"
          aria-label="Джерело"
        >
          {[
            { k: "", l: "Не вказано" },
            { k: "own", l: "Власний аналіз" },
            ...groups.map((g) => ({ k: keyOf(g), l: g.name })),
          ].map((o) => (
            <button
              key={o.k || "none"}
              type="button"
              role="radio"
              aria-checked={value === o.k}
              onClick={() => onChange(o.k)}
            >
              {o.l}
            </button>
          ))}
        </div>
        {t === "careful" && (
          <p className="entry-source-check is-warn">
            Джерело — «Обережно». Ви позначили цю групу як ненадійну: перевірте
            прогноз ще раз.
          </p>
        )}
        {t === "skip" && (
          <p className="entry-source-check is-bad">
            Джерело — «Не беру». Ви вирішили не брати прогнози цієї групи.
          </p>
        )}
        <small>
          {groups.length
            ? "Порахуємо, чи окуповуються підказки з цієї групи — на екрані Telegram."
            : "Груп ще немає. "}
          {!groups.length && (
            <Link to="/app/telegram">Додати Telegram-групу</Link>
          )}
        </small>
      </div>
    </details>
  );
}
