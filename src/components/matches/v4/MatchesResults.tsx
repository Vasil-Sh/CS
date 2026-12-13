// «Результати» — MtMobileResults / MtStates: рахунки завершених матчів.
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/apiClient";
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
    team1: h.team1,
    team2: h.team2,
    game: /dota/i.test(h.game) ? "Dota2" : "CS2",
    matchType: (h.matchType || "Bo3") as Match["matchType"],
    context: h.tournament || "",
    logoTeam1: h.logoTeam1,
    logoTeam2: h.logoTeam2,
    score1: h.score1,
    score2: h.score2,
    matchStatus: "finished",
    odds: { team1: 0, team2: 0 },
  }) as unknown as Match;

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
  const days = SPANS.find((s) => s[0] === span)![2];
  useEffect(() => {
    let alive = true;
    setList(null);
    setErr(false);
    api
      .get<HistoryMatch[]>(`/v1/matches-history?days=${days}`)
      .then((d) => alive && setList(Array.isArray(d) ? d : []))
      .catch(() => alive && setErr(true));
    return () => {
      alive = false;
    };
  }, [days]);
  const now = Date.now();
  const rows = useMemo(() => {
    const maxAge =
      span === "12" ? 12 * 3600_000 : span === "24" ? 24 * 3600_000 : Infinity;
    return (list || [])
      .map((h) => ({ h, m: asMatch(h) }))
      .filter(({ h }) => now - new Date(h.date).getTime() <= maxAge)
      .filter(
        ({ h }) =>
          game === "all" || (game === "dota2") === /dota/i.test(h.game),
      )
      .map((x) => ({ ...x, rec: recordsFor(x.m, bets) }))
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
      <section
        className="mq4mt-res-b"
        aria-label="Завершені матчі"
        aria-busy={!list && !err}
      >
        {err ? (
          <span className="mq4mt-res-e" role="alert">
            Не вдалося завантажити результати.{" "}
            <button
              type="button"
              className="mq4a-lnk"
              onClick={() => setSpan(span === "all" ? "72" : span)}
            >
              Спробувати ще раз
            </button>
          </span>
        ) : !list ? (
          [0, 1, 2, 3].map((i) => <i key={i} className="mq4mt-res-sk" />)
        ) : rows.length === 0 ? (
          <span className="mq4mt-res-e">
            {mine
              ? "Немає завершених матчів із вашими записами за цей період."
              : "За цей період завершених матчів немає."}
          </span>
        ) : (
          rows.map(({ h, m, rec }) => {
            const w1 = h.score1 > h.score2;
            const w2 = h.score2 > h.score1;
            const done = rec.filter((b) => b.result !== "Pending");
            const sum = done.reduce((s, b) => s + (Number(b.profit) || 0), 0);
            return (
              <div key={h.id} className="mq4mt-res-c">
                <span className="mq4a-row">
                  <b>{when(h.date)}</b>
                  <span className="mq4a-mut">
                    {/dota/i.test(h.game) ? "Dota 2" : "CS2"} · {h.tournament}
                  </span>
                </span>
                <span className="mq4mt-res-s">
                  <span className={w1 ? "is-w" : ""}>
                    {!phone && (
                      <Logo
                        src={h.logoTeam1}
                        name={h.team1}
                        game={m.game}
                        size={22}
                      />
                    )}
                    {h.team1}
                  </span>
                  <b>
                    {h.score1} : {h.score2}
                  </b>
                  <span className={`is-r2${w2 ? " is-w" : ""}`}>
                    {h.team2}
                    {!phone && (
                      <Logo
                        src={h.logoTeam2}
                        name={h.team2}
                        game={m.game}
                        size={22}
                      />
                    )}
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
