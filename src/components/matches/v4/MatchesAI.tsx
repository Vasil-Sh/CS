// «AI-аналіз» матчу — макети MtAI / MtMobileAI (темне вікно; на телефоні — лист знизу).
import { useEffect, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import type { Match } from "@/hooks/useMatches";
import type { AIRecommendation } from "@/lib/ai/shared";
import { Logo } from "./MatchesV4Parts";
import { hhmm, o2, tsOf } from "./matchesV4Model";

const RISK: Record<AIRecommendation["riskLevel"], [string, string]> = {
  low: ["Низький", "is-g"],
  medium: ["Помірний", "is-y"],
  high: ["Високий", "is-r"],
};

export function MatchesAI({
  open,
  phone,
  match,
  rec,
  loading,
  onClose,
  onRetry,
  onAdd,
}: {
  open: boolean;
  phone: boolean;
  match: Match | null;
  rec: AIRecommendation | null;
  loading: boolean;
  onClose: () => void;
  onRetry: () => void;
  onAdd: () => void;
}) {
  // when the answer came: «оновлено о 17:42»
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    if (rec && !loading) setAt(Date.now());
  }, [rec, loading]);
  if (!match) return null;
  const game = match.game === "Dota2" ? "Dota 2" : "CS2";
  const t = tsOf(match);
  const today = new Date().toDateString() === new Date(t).toDateString();
  const head = [
    "AI-аналіз",
    game,
    match.context,
    match.matchType,
    `${today ? "сьогодні " : ""}${hhmm(t)}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const o1 = match.odds?.team1;
  const o2v = match.odds?.team2;
  const v1 = match.predictionPercentTeam1;
  const v2 = match.predictionPercentTeam2;
  const failed = !loading && !(rec && (rec.prediction || rec.reasoning));
  const c = Number(rec?.confidence);
  const conf = Number.isFinite(c)
    ? Math.max(0, Math.min(100, Math.round(c)))
    : 0;
  const risk = rec ? RISK[rec.riskLevel] || RISK.medium : null;

  const teams = (
    <div className="mq4ai-vs">
      <span>
        <Logo
          src={match.logoTeam1}
          name={match.team1}
          game={match.game}
          size={phone ? 34 : 40}
        />
        <b>{match.team1}</b>
      </span>
      <i>vs</i>
      <span className="is-r2">
        <b>{match.team2}</b>
        <Logo
          src={match.logoTeam2}
          name={match.team2}
          game={match.game}
          size={phone ? 34 : 40}
        />
      </span>
      {!phone && (o1 > 1 || v1 != null) && (
        <span className="mq4ai-vs-o">
          {o1 > 1 && o2v > 1 && (
            <b>
              {o2(o1)} · {o2(o2v)}
            </b>
          )}
          {v1 != null && v2 != null && (
            <span>
              голоси HLTV {Math.round(v1)}% / {Math.round(v2)}%
            </span>
          )}
        </span>
      )}
    </div>
  );
  const phoneOdds = phone && (o1 > 1 || v1 != null) && (
    <span className="mq4ai-ph-o">
      <span>{o1 > 1 && o2v > 1 ? `${o2(o1)} · ${o2(o2v)}` : ""}</span>
      {v1 != null && v2 != null && (
        <span>
          голоси HLTV {Math.round(v1)}% / {Math.round(v2)}%
        </span>
      )}
    </span>
  );

  const body = loading ? (
    <section className="mq4ai-box" aria-busy="true">
      <span className="mq4ai-box-h">
        <b>Коротко</b>
        <span className="mq4ai-wait">
          <i className="mq4ai-spin" aria-hidden="true" />
          аналізуємо…
        </span>
      </span>
      <span className="mq4ai-sk" style={{ width: "92%" }} />
      <span className="mq4ai-sk" style={{ width: "74%" }} />
      <span className="mq4ai-sk is-tall" />
      <span className="mq4ai-cap">
        форма, очні зустрічі, ваш реєстр · ~10 с
      </span>
    </section>
  ) : failed ? (
    <section className="mq4ai-err" role="alert">
      <i aria-hidden="true">!</i>
      <b>Не вдалося зробити аналіз</b>
      <span>
        Сервіс AI зараз недоступний. Позначки, перевірка й прогнози Telegram у
        картці матчу працюють як завжди.
      </span>
    </section>
  ) : (
    <>
      <section className="mq4ai-short">
        <span className="mq4ai-box-h">
          <b>Коротко</b>
          {at && <span>оновлено о {hhmm(at)}</span>}
        </span>
        <p>{rec!.reasoning || rec!.prediction}</p>
      </section>
      <div className="mq4ai-tiles">
        <span className="mq4ai-tile is-main">
          <span>Прогноз</span>
          <b>{rec!.prediction}</b>
        </span>
        <span className="mq4ai-tile">
          <span>Впевненість AI</span>
          <b>{conf}%</b>
          <i className="mq4ai-bar">
            <em style={{ width: `${conf}%` }} />
          </i>
        </span>
        <span className="mq4ai-tile">
          <span>Ризик</span>
          <b className={risk![1]}>{risk![0]}</b>
        </span>
        {rec!.suggestedBet && (
          <span className="mq4ai-tile">
            <span>Рекомендовано</span>
            <b>{rec!.suggestedBet}</b>
          </span>
        )}
      </div>
      {rec!.riskLevel === "high" && (
        <p className="mq4ai-risk">
          <b>Ризики:</b> AI оцінює ризик як високий — перевірте склади й
          коефіцієнт перед записом.
        </p>
      )}
      <p className="mq4ai-foot-n">
        Аналіз — підказка на основі відкритих даних tips.gg / HLTV і ваших
        записів. Це не гарантія результату.
      </p>
    </>
  );

  const foot = failed ? (
    <>
      <button type="button" className="mq4p-btn is-green" onClick={onRetry}>
        Спробувати ще раз
      </button>
      <button type="button" className="mq4p-btn is-outline" onClick={onClose}>
        Закрити
      </button>
    </>
  ) : (
    <>
      <button
        type="button"
        className="mq4p-btn is-outline mq4ai-re"
        disabled={loading}
        onClick={onRetry}
      >
        ↻ {phone ? "Оновити" : "Оновити аналіз"}
      </button>
      {!phone && (
        <button type="button" className="mq4p-btn is-outline" onClick={onClose}>
          Закрити
        </button>
      )}
      <button
        type="button"
        className="mq4p-btn is-green"
        disabled={loading}
        onClick={onAdd}
      >
        Записати прогноз
      </button>
    </>
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg mq4ai" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <div className="mq4ai-h">
            {!phone && <span className="mq4ai-ico" aria-hidden="true" />}
            <span>
              <span className="mq4ai-lab">{head}</span>
              <DialogTitle>
                {match.team1} чи {match.team2}?
              </DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              ✕
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-sr">
            AI-аналіз матчу {match.team1} проти {match.team2}
          </DialogDescription>
          {teams}
          {phoneOdds}
          {body}
        </div>
        <div className={`mq4t-dlg-foot mq4ai-foot${failed ? " is-err" : ""}`}>
          {foot}
        </div>
      </SwipeSheet>
    </Dialog>
  );
}
