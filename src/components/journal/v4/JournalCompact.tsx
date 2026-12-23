// «Стислий список» — JournalCompact / JournalMobileCompact.
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import type { Bet } from "@/types/betting";
import { parseExpressEvents } from "@/lib/parser/expressParser";
import { Logos, TeamLogo } from "./JournalV4Parts";
import {
  cashedOut,
  curOf,
  eventsN,
  eventsW,
  isExpress,
  keyOf,
  marketOf,
  money,
  odds2,
  pickOf,
  profitOf,
  recW,
  settled,
  teamsOf,
  tsOf,
  createdOf,
  type Cur,
} from "./journalV4Model";

type Period = "all" | "day" | "week" | "month";
/** One currency, or both side by side (they are never added together). */
type CurSel = Cur | "ALL";
const CURS: CurSel[] = ["UAH", "USD", "ALL"];
const sym = (c: Cur) => (c === "USD" ? "$" : "₴");
const PERIODS: [Period, string][] = [
  ["all", "Усі"],
  ["day", "День"],
  ["week", "Тиждень"],
  ["month", "Місяць"],
];
const MONTHS = [
  "Січень",
  "Лютий",
  "Березень",
  "Квітень",
  "Травень",
  "Червень",
  "Липень",
  "Серпень",
  "Вересень",
  "Жовтень",
  "Листопад",
  "Грудень",
];
const GEN = [
  "січня",
  "лютого",
  "березня",
  "квітня",
  "травня",
  "червня",
  "липня",
  "серпня",
  "вересня",
  "жовтня",
  "листопада",
  "грудня",
];
const dd = (d: Date) => String(d.getDate()).padStart(2, "0");

/** «П1», «фора +1.5», «1 map», «експрес» — the short market word. */
function kind(b: Bet): string {
  if (isExpress(b)) return "експрес";
  const m = (marketOf(b) || "").toLowerCase();
  if (/переможець матчу|match winner/.test(m) || /^winner$/.test(m)) {
    const [t1, t2] = teamsOf(b);
    const p = pickOf(b).toLowerCase();
    if (t2 && p.includes(t2.toLowerCase())) return "П2";
    if (t1 && p.includes(t1.toLowerCase())) return "П1";
    return "перемога";
  }
  if (/карт|map/.test(m)) {
    const n = /(\d)/.exec(m + " " + pickOf(b))?.[1];
    return n ? `${n} map` : "map";
  }
  const h = /(фора|handicap)\s*([+−-]?\d+(?:[.,]\d)?)/i.exec(
    `${m} ${pickOf(b)}`,
  );
  if (h) return `фора ${h[2]}`;
  return m.length > 14 ? m.slice(0, 13) + "…" : m || "ставка";
}
/** The team the record is on, and the opponent. */
function sides(b: Bet): [string, string] {
  const [a, c] = teamsOf(b);
  const p = pickOf(b);
  if (c && p.toLowerCase().includes(c.toLowerCase())) return [c, a];
  return [a, c];
}

export function JournalCompactDialog({
  open,
  bets,
  // `cur` (the journal's currency) is no longer the default: the list opens on ₴ + $
  phone,
  onClose,
}: {
  open: boolean;
  bets: Bet[];
  cur: Cur;
  phone?: boolean;
  onClose: () => void;
}) {
  // opens on everything: all time, ₴ and $ together
  const [period, setPeriod] = useState<Period>("all");
  const [cur, setCur] = useState<CurSel>("ALL");
  const [month, setMonth] = useState("");
  const [copied, setCopied] = useState(false);
  // expresses start folded; the «+» unfolds one (the set holds the open ones)
  const [foldedEx, setFoldedEx] = useState<Set<string>>(() => new Set());
  const exOpen = (k: string) => foldedEx.has(k);
  const toggleEx = (k: string) =>
    setFoldedEx((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (open) {
      setCur("ALL");
      setPeriod("all");
      setFoldedEx(new Set());
      setCopied(false);
    }
  }, [open]);
  const done = useMemo(
    () =>
      bets
        .filter((b) => settled(b) && (cur === "ALL" || curOf(b) === cur))
        // same day: the one added later is newer (dates carry no time)
        .sort((a, b) => tsOf(a) - tsOf(b) || createdOf(a) - createdOf(b)),
    [bets, cur],
  );
  const months = useMemo(() => {
    const set = new Map<string, string>();
    [...done].reverse().forEach((b) => {
      const d = new Date(tsOf(b));
      set.set(
        `${d.getFullYear()}-${d.getMonth()}`,
        `${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
      );
    });
    return [...set.entries()];
  }, [done]);
  useEffect(() => {
    if (!month && months.length) setMonth(months[0][0]);
  }, [months, month]);

  const now = new Date();
  const range = (): [number, number, string] => {
    if (period === "day") {
      const a = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return [
        a.getTime(),
        a.getTime() + 864e5,
        `${dd(a)} ${GEN[a.getMonth()]}`,
      ];
    }
    if (period === "week") {
      const day = (now.getDay() + 6) % 7;
      const a = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - day,
      );
      const z = new Date(a.getTime() + 6 * 864e5);
      return [
        a.getTime(),
        a.getTime() + 7 * 864e5,
        a.getMonth() === z.getMonth()
          ? `${a.getDate()}–${dd(z)} ${GEN[z.getMonth()]}`
          : `${dd(a)}.${String(a.getMonth() + 1).padStart(2, "0")}–${dd(z)}.${String(z.getMonth() + 1).padStart(2, "0")}`,
      ];
    }
    if (period === "month") {
      const [y, m] = (month || `${now.getFullYear()}-${now.getMonth()}`)
        .split("-")
        .map(Number);
      const a = new Date(y, m, 1);
      return [
        a.getTime(),
        new Date(y, m + 1, 1).getTime(),
        `${MONTHS[m]} ${y}`,
      ];
    }
    return [0, Infinity, "усі записи"];
  };
  const [from, to, label] = range();
  const rows = done.filter((b) => tsOf(b) >= from && tsOf(b) < to);
  const wins = rows.filter((b) => b.result === "Win").length;
  const nets = (["UAH", "USD"] as Cur[])
    .map((c) => [
      c,
      rows
        .filter((b) => curOf(b) === c)
        .reduce((s, b) => s + (profitOf(b) ?? 0), 0),
      rows.some((b) => curOf(b) === c),
    ])
    .filter(([c, , has]) => (cur === "ALL" ? has : c === cur)) as [
    Cur,
    number,
    boolean,
  ][];
  const net = nets.reduce((s, [, n]) => s + n, 0); // sign only when mixed
  const netText = nets.length
    ? nets.map(([c, n]) => money(n, c, true)).join(" · ")
    : "—";
  const wr = rows.length ? Math.round((wins / rows.length) * 100) : null;

  const text = () => {
    const head = `MatchIQ · ${label}: ${netText} · ${wins}/${rows.length - wins}${wr != null ? ` · ${wr}%` : ""}`;
    // newest first — the same order as on screen
    const lines = [...rows].reverse().map((b) => {
      const [me, vs] = sides(b);
      const who = isExpress(b)
        ? `${eventsN(b)} ${eventsW(eventsN(b))}`
        : `${me}${vs ? ` vs ${vs}` : ""}`;
      return `${cashedOut(b) ? "↩️" : b.result === "Win" ? "✅" : "❌"} КФ: ×${odds2(Number(b.odds))} ${kind(b)} ${who} ${money(profitOf(b) ?? 0, curOf(b), true)}`;
    });
    return [head, "", ...lines].join("\n");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text());
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const empty =
    period === "day"
      ? "Сьогодні ще немає розрахованих записів"
      : period === "week"
        ? "Цього тижня ще немає розрахованих записів"
        : period === "month"
          ? "У цьому місяці немає розрахованих записів"
          : "Розрахованих записів ще немає";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet
        className="mq4p-dialog mq4t-dlg mq4j-dlg mq4j-cdlg"
        onClose={onClose}
      >
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head">
            {!phone && <span className="mq4t-dlg-ico" aria-hidden="true" />}
            <span>
              <span className="mq4t-lab is-xs">
                Журнал{phone && period !== "all" ? ` · ${label}` : ""}
              </span>
              <DialogTitle>Стислий список</DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              ✕
            </DialogClose>
          </div>
          <DialogDescription className={phone ? "mq4t-sr" : "mq4j-mut"}>
            Результати за період одним списком — щоб швидко переглянути й
            скопіювати.
          </DialogDescription>
          <div className="mq4j-c-ctl">
            <span className="mq4j-c-f">
              <span className="mq4j-row">
                <span className="mq4j-lab">Період</span>
                {phone && (
                  <span
                    className="mq4j-c-mcur"
                    role="radiogroup"
                    aria-label="Валюта"
                  >
                    {CURS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={cur === c}
                        aria-label={c === "ALL" ? "Обидві валюти" : undefined}
                        className={c === "ALL" ? "is-both" : undefined}
                        onClick={() => setCur(c)}
                      >
                        {c === "ALL" ? "₴+$" : sym(c)}
                      </button>
                    ))}
                  </span>
                )}
              </span>
              <span
                className="mq4j-c-seg"
                role="radiogroup"
                aria-label="Період"
              >
                {PERIODS.map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={period === k}
                    onClick={() => setPeriod(k)}
                  >
                    {l}
                  </button>
                ))}
              </span>
            </span>
            {!phone && (
              <span className="mq4j-c-f is-cur">
                <span className="mq4j-lab">Валюта</span>
                <span
                  className="mq4j-c-seg"
                  role="radiogroup"
                  aria-label="Валюта"
                >
                  {CURS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={cur === c}
                      onClick={() => setCur(c)}
                    >
                      {c === "UAH" ? "₴ UAH" : c === "USD" ? "$ USD" : "₴ + $"}
                    </button>
                  ))}
                </span>
              </span>
            )}
          </div>
          {period === "month" && months.length > 0 && (
            <label className="mq4j-c-month">
              <span className="mq4j-lab">Місяць</span>
              <select value={month} onChange={(e) => setMonth(e.target.value)}>
                {months.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="mq4j-c-tiles">
            <span>
              <b
                className={`${nets.length > 1 ? "is-two " : ""}${
                  nets.length > 1
                    ? ""
                    : net < 0
                      ? "is-r"
                      : net > 0
                        ? "is-g"
                        : ""
                }`}
              >
                {rows.length
                  ? nets.length > 1
                    ? nets.map(([c, n]) => (
                        <span key={c} className={n < 0 ? "is-r" : "is-g"}>
                          {money(n, c, true)}
                        </span>
                      ))
                    : netText
                  : "—"}
              </b>
              <span>{phone ? "Результат" : "Чистий результат"}</span>
            </span>
            <span>
              <b>
                {wins} / {rows.length - wins}
              </b>
              <span>{phone ? "Вигр. / прогр." : "Виграші / програші"}</span>
            </span>
            <span>
              <b>{wr != null ? `${wr}%` : "—"}</b>
              <span>Вінрейт</span>
            </span>
          </div>
          {rows.length > 0 ? (
            <>
              {!phone && (
                <span className="mq4j-row">
                  <span className="mq4j-lab">Записи · {label}</span>
                  <span className="mq4j-mut">{rows.length} розрахованих</span>
                </span>
              )}
              <div className="mq4j-c-list">
                {[...rows].reverse().map((b) => {
                  const k = keyOf(b);
                  const [me, vs] = sides(b);
                  const ex = isExpress(b);
                  const pr = profitOf(b) ?? 0;
                  const events =
                    ex && exOpen(k) ? parseExpressEvents(b.betType) : [];
                  return (
                    <div
                      key={k}
                      className={`mq4j-c-r${ex && exOpen(k) ? " is-open" : ""}`}
                    >
                      <span className="mq4j-c-line">
                        <i
                          className={
                            cashedOut(b)
                              ? "is-c"
                              : b.result === "Win"
                                ? "is-w"
                                : "is-l"
                          }
                          aria-label={
                            cashedOut(b)
                              ? "Кешаут"
                              : b.result === "Win"
                                ? "Виграш"
                                : "Програш"
                          }
                        >
                          <svg viewBox="0 0 12 12" aria-hidden="true">
                            {cashedOut(b) ? (
                              <path d="M5 3 2.8 5.2 5 7.4M2.8 5.2h4a2.3 2.3 0 0 1 0 4.6H5.2" />
                            ) : b.result === "Win" ? (
                              <path d="M2.5 6.3 5 8.6l4.5-5" />
                            ) : (
                              <path d="M3.2 3.2l5.6 5.6M8.8 3.2 3.2 8.8" />
                            )}
                          </svg>
                        </i>
                        <b className="mq4j-c-k">КФ: ×{odds2(Number(b.odds))}</b>
                        <span className="mq4j-c-m">{kind(b)}</span>
                        {ex ? <Logos b={b} /> : <TeamLogo b={b} name={me} />}
                        <b className="mq4j-c-t">
                          {ex ? `${eventsN(b)} ${eventsW(eventsN(b))}` : me}
                        </b>
                        {!phone && vs && (
                          <span className="mq4j-mut">vs {vs}</span>
                        )}
                        <b className={`mq4j-c-p ${pr < 0 ? "is-r" : "is-g"}`}>
                          {money(pr, curOf(b), true)}
                        </b>
                        {ex && (
                          <button
                            type="button"
                            className="mq4j-c-x"
                            aria-expanded={exOpen(k)}
                            aria-label="Події експресу"
                            onClick={() => toggleEx(k)}
                          >
                            {exOpen(k) ? "−" : "+"}
                          </button>
                        )}
                      </span>
                      {events.length > 0 && (
                        <span className="mq4j-c-ev">
                          {events.map((e, i) => (
                            <span key={i}>
                              <b>{e.match.replace(/\s+vs\.?\s+/i, " — ")}</b>
                              <span className="mq4j-mut">
                                {e.selection || e.betType}
                              </span>
                              <b>×{odds2(Number(e.odds))}</b>
                            </span>
                          ))}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="mq4j-c-empty" role="status">
              <span aria-hidden="true">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="4" y="5" width="16" height="15" rx="3" />
                  <path d="M8 3v4M16 3v4M4 10h16M9 15h6" />
                </svg>
              </span>
              <b>{empty}</b>
              <span className="mq4j-mut">
                Оберіть інший період або позначте результат очікуваних записів.
              </span>
            </div>
          )}
          <span className="mq4j-mut mq4j-c-note">
            {phone
              ? "Лише розраховані записи. ₴ і $ — окремо."
              : cur === "ALL"
                ? "Лише розраховані записи за період. ₴ і $ рахуються окремо — кожна сума у своїй валюті."
                : "Лише розраховані записи за період. ₴ і $ рахуються окремо — оберіть валюту."}
          </span>
        </div>
        <div className="mq4t-dlg-foot">
          {!phone && (
            <span className="mq4j-mut" role="status">
              {copied
                ? "Список скопійовано"
                : `${rows.length} ${recW(rows.length)} · ${cur === "ALL" ? "₴ + $" : sym(cur)}`}
            </span>
          )}
          <DialogClose className="mq4p-btn is-outline">Закрити</DialogClose>
          <button
            type="button"
            className="mq4p-btn is-green"
            disabled={!rows.length}
            onClick={() => void copy()}
          >
            {copied ? "Скопійовано" : "Копіювати список"}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}
