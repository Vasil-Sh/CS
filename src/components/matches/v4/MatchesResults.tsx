// «Результати» — MtMobileResults / MtStates: рахунки завершених матчів.
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/apiClient";
import { absoluteApiUrl } from "@/lib/logoProxy";
import type { Match } from "@/hooks/useMatches";
import type { Bet } from "@/types/betting";
import { Logo } from "./MatchesV4Parts";
import { dayKey, hhmm, recordsFor } from "./matchesV4Model";

interface HistoryMatch {
  id: string;
  game: string;
  team1: string;
  team2: string;
  date: string;
  score1: number;
  score2: number;
  status: string;
  tournament: string;
  matchType: string;
  logoTeam1: string | null;
  logoTeam2: string | null;
}
type Span = "12" | "24" | "72" | "all";
const SPANS: [Span, string, number][] = [
  ["12", "12 год", 1],
  ["24", "24 год", 1],
  ["72", "3 дні", 3],
  ["all", "Весь час", 14],
];

const asMatch = (h: HistoryMatch): Match =>
  ({
    id: h.id,
    date: h.date,
    team1: String(h.team1 ?? ""),
    team2: String(h.team2 ?? ""),
    game: /dota/i.test(String(h.game ?? "")) ? "Dota2" : "CS2",
    matchType: (h.matchType || "Bo3") as Match["matchType"],
    context: String(h.tournament ?? ""),
    logoTeam1: h.logoTeam1 ? absoluteApiUrl(h.logoTeam1) : null,
    logoTeam2: h.logoTeam2 ? absoluteApiUrl(h.logoTeam2) : null,
    score1: h.score1,
    score2: h.score2,
    matchStatus: "finished",
    odds: { team1: 0, team2: 0 },
  }) as unknown as Match;

/** A record belongs to this match only if it is about the same day: the same
 * two teams meet many times. */
function recordsNear(m: Match, bets: Bet[]) {
  const at = new Date(m.date).getTime();
  return recordsFor(m, bets).filter((b) => {
    const d = String(b.date || "").slice(0, 10);
    const t = new Date(`${d}T12:00:00`).getTime();
    return Number.isFinite(t) ? Math.abs(t - at) <= 36 * 3600_000 : false;
  });
}

export function MatchesResults({
  bets,
  phone,
  onBack,
  onAdd,
}: {
  bets: Bet[];
  phone?: boolean;
  onBack: () => void;
  onAdd: (m: Match) => void;
}) {
  const [span, setSpan] = useState<Span>("24");
  const [game, setGame] = useState<"all" | "cs2" | "dota2">("all");
  const [mine, setMine] = useState(false);
  const [list, setList] = useState<HistoryMatch[] | null>(null);
  const [err, setErr] = useState(false);
  // «Весь час» could not load in full: the last 7 days are shown instead
  const [cut, setCut] = useState(false);
  const [tryN, setTryN] = useState(0);
  const days = SPANS.find((s) => s[0] === span)![2];
  useEffect(() => {
    let alive = true;
    setList(null);
    setErr(false);
    setCut(false);
    const load = (d: number) =>
      api.get<HistoryMatch[]>(
        `/v1/matches-history?days=${d}`,
        d > 3 ? 45_000 : 20_000,
      );
    load(days)
      .catch((e) => {
        if (days <= 7) throw e;
        if (alive) setCut(true);
        return load(7);
      })
      .then((d) => alive && setList(Array.isArray(d) ? d : []))
      .catch(() => alive && setErr(true));
    return () => {
      alive = false;
    };
  }, [days, tryN]);
  const now = Date.now();
  const rows = useMemo(() => {
    const maxAge =
      span === "12" ? 12 * 3600_000 : span === "24" ? 24 * 3600_000 : Infinity;
    return (list || [])
      .map((h) => ({ h, m: asMatch(h) }))
      .filter(({ h }) => now - new Date(h.date).getTime() <= maxAge)
      .filter(
        ({ h }) =>
          game === "all" ||
          (game === "dota2") === /dota/i.test(String(h.game ?? "")),
      )
      .map((x) => ({ ...x, rec: recordsNear(x.m, bets) }))
      .filter((x) => !mine || x.rec.length > 0)
      .sort(
        (a, b) => new Date(b.h.date).getTime() - new Date(a.h.date).getTime(),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, span, game, mine, bets]);
  const when = (iso: string) => {
    const t = new Date(iso).getTime();
    const k = dayKey(t);
    const d =
      k === dayKey(now)
        ? "Сьогодні"
        : k === dayKey(now - 86_400_000)
          ? "Вчора"
          : new Date(t).toLocaleDateString("uk-UA", {
              day: "numeric",
              month: "short",
            });
    return `${d} ${hhmm(t)}`;
  };
  return (
    <div className="mq4mt-res-v">
      <header className="mq4mt-res-h">
        <button
          type="button"
          className="mq4mt-back"
          aria-label="Назад до розкладу"
          onClick={onBack}
        >
          ‹
        </button>
        <span>
          <h1>Результати</h1>
          <span className="mq4a-mut">рахунки завершених матчів</span>
        </span>
      </header>
      <div className="mq4mt-res-seg" role="group" aria-label="Період">
        {SPANS.map(([k, l]) => (
          <button
            key={k}
            type="button"
            aria-pressed={span === k}
            onClick={() => setSpan(k)}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="mq4mt-res-f">
        <span className="mq4mt-res-g" role="group" aria-label="Гра">
          {(
            [
              ["all", "Усі"],
              ["cs2", "CS2"],
              ["dota2", "Dota 2"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              aria-pressed={game === k}
              onClick={() => setGame(k)}
            >
              {l}
            </button>
          ))}
        </span>
        <button
          type="button"
          className="mq4mt-res-mine"
          aria-pressed={mine}
          onClick={() => setMine(!mine)}
        >
          Лише з записом
        </button>
      </div>
      {cut && !err && (
        <p className="mq4mt-res-cut" role="status">
          Увесь період не завантажився — показано останні 7 днів.
        </p>
      )}
      <section
        className="mq4mt-res-b"
        aria-label="Завершені матчі"
        aria-busy={!list && !err}
      >
        {err ? (
          <div className="mq4mt-empty mq4mt-res-empty" role="alert">
            <span className="mq4mt-empty-i is-err" aria-hidden="true">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 8v5M12 16.5v.5" />
                <circle cx="12" cy="12" r="9" />
              </svg>
            </span>
            <b>Не вдалося завантажити результати</b>
            <span className="mq4a-mut">
              Сервер не відповів вчасно. Спробуйте ще раз або коротший період.
            </span>
            <span className="mq4mt-empty-b">
              <button
                type="button"
                className="mq4mt-chipbtn"
                onClick={() => setTryN((n) => n + 1)}
              >
                Спробувати ще раз
              </button>
              {span !== "24" && (
                <button
                  type="button"
                  className="mq4mt-chipbtn"
                  onClick={() => setSpan("24")}
                >
                  За 24 години
                </button>
              )}
            </span>
          </div>
        ) : !list ? (
          [0, 1, 2, 3].map((i) => <i key={i} className="mq4mt-res-sk" />)
        ) : rows.length === 0 ? (
          <div className="mq4mt-empty mq4mt-res-empty" role="status">
            <span className="mq4mt-empty-i" aria-hidden="true">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {mine ? (
                  <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11" />
                ) : (
                  <>
                    <circle cx="12" cy="12" r="8" />
                    <path d="M12 8v4l3 2" />
                  </>
                )}
              </svg>
            </span>
            <b>
              {mine
                ? "Немає матчів із вашими записами"
                : "Завершених матчів немає"}
            </b>
            <span className="mq4a-mut">
              {mine
                ? "За цей період ви не робили записів на матчі, що вже закінчились."
                : "За цей період нічого не завершилось — спробуйте довший."}
            </span>
            <span className="mq4mt-empty-b">
              {mine && (
                <button
                  type="button"
                  className="mq4mt-chipbtn"
                  onClick={() => setMine(false)}
                >
                  Показати всі матчі
                </button>
              )}
              {span !== "all" && (
                <button
                  type="button"
                  className="mq4mt-chipbtn"
                  onClick={() => setSpan("all")}
                >
                  За весь час
                </button>
              )}
            </span>
          </div>
        ) : (
          rows.map(({ h, m, rec }) => {
            const w1 = Number(h.score1) > Number(h.score2);
            const w2 = Number(h.score2) > Number(h.score1);
            const done = rec.filter((b) => b.result !== "Pending");
            const sum = done.reduce((s, b) => s + (Number(b.profit) || 0), 0);
            return (
              <div key={h.id} className="mq4mt-res-c">
                <span className="mq4a-row">
                  <b>{when(h.date)}</b>
                  <span className="mq4a-mut">
                    {m.game === "Dota2" ? "Dota 2" : "CS2"} · {m.context}
                  </span>
                </span>
                <span className="mq4mt-res-s">
                  <span className={w1 ? "is-w" : ""}>
                    <Logo
                      src={m.logoTeam1}
                      name={m.team1}
                      game={m.game}
                      size={phone ? 20 : 22}
                    />
                    <em>{m.team1}</em>
                  </span>
                  <b>
                    {h.score1} : {h.score2}
                  </b>
                  <span className={`is-r2${w2 ? " is-w" : ""}`}>
                    <em>{m.team2}</em>
                    <Logo
                      src={m.logoTeam2}
                      name={m.team2}
                      game={m.game}
                      size={phone ? 20 : 22}
                    />
                  </span>
                </span>
                {rec.length > 0 ? (
                  <span className={`mq4mt-res-rec${sum < 0 ? " is-r" : ""}`}>
                    {done.length
                      ? `запис ${sum > 0 ? "+" : sum < 0 ? "−" : ""}${Math.abs(Math.round(sum))} ₴`
                      : "запис очікує результату"}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="mq4mt-res-add"
                    onClick={() => onAdd(m)}
                  >
                    + Запис заднім числом
                  </button>
                )}
              </div>
            );
          })
        )}
      </section>
      <p className="mq4a-mut mq4mt-res-n">
        Записи без результату з цих матчів можна закрити в Журналі — рахунок
        підставимо.
      </p>
    </div>
  );
}
