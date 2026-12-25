import { GameMark } from "@/components/risk/v4/GameTag";
// «Матчі» v4 — рядок, логотип, деталі матчу (MtDark / MtMobile / MtMobileDetail).
import { createContext, useContext, type CSSProperties } from "react";
import type { Match } from "@/hooks/useMatches";
import type { Bet } from "@/types/betting";
import type { CS2Strategy } from "@/types/strategy";
import { sourceForecast } from "@/components/matches/matchScheduleModel";
import { knownLogo, useLogoVersion } from "@/components/journal/v4/teamLogos";
import {
  curOf,
  eventsN,
  eventsW,
  isExpress,
  forecastOf,
  money,
  pickOf,
  profitOf,
} from "@/components/journal/v4/journalV4Model";
import { isFillerLogo } from "@/lib/logoProxy";
import { LogoImg } from "@/components/ui/logo-img";
import {
  countdown,
  dayShort,
  hhmm,
  initials,
  o2,
  oddsMove,
  tsOf,
  type Mark,
  type TgPick,
} from "./matchesV4Model";

export function Logo({
  src,
  name,
  game,
  size = 24,
}: {
  src?: string | null;
  name: string;
  game?: string | null;
  size?: number;
}) {
  useLogoVersion();
  return (
    <span
      className="mq4mt-lg"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
      aria-hidden="true"
    >
      <LogoImg urls={[src, knownLogo(name, game)]} fallback={initials(name)} />
    </span>
  );
}

/** Tournament logo; nothing when it is missing or broken. */
/** One tournament's icon serves all its matches (a source may give none). */
export const tourKey = (game: string, tour: string) =>
  `${game}:${(tour || "").toLowerCase().replace(/[^a-z0-9а-яіїєґ]+/gi, "")}`;
export const TourLogos = createContext<Map<string, string>>(new Map());
export function tourLogoMap(list: Match[]) {
  const map = new Map<string, string>();
  for (const x of list)
    if (x.tournamentLogo && x.context && !isFillerLogo(x.tournamentLogo)) {
      const k = tourKey(x.game, x.context);
      if (!map.has(k)) map.set(k, x.tournamentLogo);
    }
  return map;
}
export function TourLogo({
  src,
  game,
  tour,
}: {
  src?: string | null;
  game?: string;
  tour?: string;
}) {
  const shared = useContext(TourLogos);
  const fromTour = game && tour ? shared.get(tourKey(game, tour)) : null;
  return (
    <LogoImg urls={[src, fromTour]} fallback={null} className="mq4mt-tl-logo" />
  );
}

export const Arrow = ({ d }: { d: number }) =>
  d === 0 ? null : (
    <i className={`mq4mt-ar ${d > 0 ? "is-up" : "is-dn"}`} aria-hidden="true">
      {d > 0 ? "↑" : "↓"}
    </i>
  );

export function MarkChip({ mk, dark }: { mk: Mark; dark?: boolean }) {
  return (
    <span
      className="mq4mt-mk"
      style={
        dark
          ? {
              // on the dark detail card: bright text on a tinted plate
              background: mk.level === "remind" ? "#ffffff1f" : `${mk.color}33`,
              color: mk.level === "remind" ? "#e6e8ee" : mk.color,
              boxShadow: `inset 0 0 0 1px ${mk.level === "remind" ? "#ffffff26" : `${mk.color}55`}`,
            }
          : {
              background: `${mk.color}24`,
              color:
                mk.level === "good"
                  ? "#0a8a3d"
                  : mk.level === "remind"
                    ? "#5a606d"
                    : mk.color === "#f3d58a"
                      ? "#8a6510"
                      : mk.color,
            }
      }
      title={mk.notes || mk.status}
    >
      <i style={{ background: mk.color }} />
      {mk.status}
    </span>
  );
}

export interface RowInfo {
  marks: [Mark | null, Mark | null];
  rec: boolean;
  tg: number;
  next: boolean;
  pinned: boolean;
  inExpress: boolean;
}

/** One match in the schedule. */
export function MatchRow({
  m,
  info,
  phone,
  selected,
  onOpen,
  onAdd,
  onNote,
  onExpress,
  onPin,
  multi,
}: {
  m: Match;
  info: RowInfo;
  phone?: boolean;
  /** phone: «Кілька в експрес» is on — a tick instead of «+» */
  multi?: boolean;
  selected?: boolean;
  onOpen: () => void;
  onAdd: () => void;
  onNote: () => void;
  onExpress: () => void;
  /** star: add to / remove from favourites (pinned on top) */
  onPin?: () => void;
}) {
  const live = m.matchStatus === "live";
  const fin = m.matchStatus === "finished";
  const t = tsOf(m);
  const [a1, a2] = oddsMove(m);
  const fc = sourceForecast(m);
  const hasOdds = m.odds.team1 > 1 && m.odds.team2 > 1;
  const sc = (v?: number | null) => (v == null ? "" : String(v));
  // finished without a score: the source has not given the result yet
  const noScore = fin && !m.score1 && !m.score2;
  // phone: «Завершено» needs the odds column too
  const wideFin = phone && fin && (m.score1 ?? 0) === (m.score2 ?? 0);
  const lead1 = (m.score1 ?? 0) > (m.score2 ?? 0);
  const lead2 = (m.score2 ?? 0) > (m.score1 ?? 0);
  const team = (i: 1 | 2) => {
    const name = i === 1 ? m.team1 : m.team2;
    const pos = i === 1 ? m.positionTeam1 : m.positionTeam2;
    const mk = info.marks[i - 1];
    const score = i === 1 ? m.score1 : m.score2;
    const lead = i === 1 ? lead1 : lead2;
    // finished: the winner is green, the other one muted
    const res = fin && lead1 !== lead2 ? (lead ? " is-win" : " is-lose") : "";
    return (
      <span className={`mq4mt-tm${res}`}>
        <Logo
          src={i === 1 ? m.logoTeam1 : m.logoTeam2}
          name={name}
          game={m.game}
          size={phone ? 22 : 24}
        />
        <b className="mq4mt-tm-n">{name}</b>
        {!phone && pos ? <span className="mq4mt-rk">#{pos}</span> : null}
        {mk &&
          (phone ? (
            <i
              className="mq4mt-mdot"
              style={{ background: mk.color }}
              title={mk.status}
              aria-label={mk.status}
            />
          ) : (
            <MarkChip mk={mk} />
          ))}
        {(live || fin) && (
          <b className={`mq4mt-sc${lead ? " is-lead" : ""}`}>
            {noScore ? "–" : sc(score) || "0"}
          </b>
        )}
      </span>
    );
  };
  const odd = (i: 1 | 2) => {
    const v = i === 1 ? m.odds.team1 : m.odds.team2;
    const d = i === 1 ? a1 : a2;
    const p = fc ? (i === 1 ? fc.first : fc.second) : null;
    return (
      <span className="mq4mt-od">
        <b>
          {o2(v)}
          <Arrow d={d} />
        </b>
        {!phone && p != null && (
          <em className={p >= 50 ? "is-b" : "is-o"}>{Math.round(p)}%</em>
        )}
      </span>
    );
  };
  return (
    <div
      className={`mq4mt-r${selected ? " is-sel" : ""}${live ? " is-live" : ""}`}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${m.team1} проти ${m.team2}, ${live ? "наживо" : hhmm(t)}`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      <span className="mq4mt-r-t">
        {live ? <span className="mq4mt-live">LIVE</span> : <b>{hhmm(t)}</b>}
        <span className={`mq4mt-gb${m.game === "Dota2" ? " is-d" : ""}`}>
          <GameMark game={m.game} />
          {m.game === "Dota2" ? "Dota 2" : "CS2"}
        </span>
        <span className="mq4mt-fmt">{m.matchType.toUpperCase()}</span>
      </span>
      {!phone && <span className="mq4mt-r-dv" />}
      <span className="mq4mt-r-m">
        <span className="mq4mt-r-c">
          {info.pinned && <span className="mq4mt-star">★</span>}
          <TourLogo src={m.tournamentLogo} game={m.game} tour={m.context} />
          <span className="mq4mt-tour">{m.context || "Турнір"}</span>
        </span>
        {team(1)}
        {team(2)}
      </span>
      {!phone && (
        <span className="mq4mt-r-f">
          {info.next && !live && (
            <span className="mq4mt-flag is-next">ДАЛІ · {countdown(t)}</span>
          )}
          {info.rec && <span className="mq4mt-flag is-rec">Є запис</span>}
          {info.tg > 0 && (
            <span className="mq4mt-flag is-tg">TG · {info.tg}</span>
          )}
        </span>
      )}
      {wideFin ? null : hasOdds ? (
        <span className={`mq4mt-odds${phone ? " is-ph" : ""}`}>
          {odd(1)}
          {odd(2)}
          {!phone && fc && (
            <span className="mq4mt-vb" aria-hidden="true">
              <i style={{ width: `${fc.firstWidth}%` }} />
            </span>
          )}
        </span>
      ) : (
        <span className={`mq4mt-odds is-none${fin ? " is-void" : ""}`}>
          {!fin && <span className="mq4a-mut">немає коеф.</span>}
        </span>
      )}
      <span
        className={`mq4mt-r-a${wideFin ? " is-wide" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        {onPin && !(phone && multi) && (
          <button
            type="button"
            className={`mq4mt-fav${info.pinned ? " is-on" : ""}`}
            aria-pressed={info.pinned}
            aria-label={info.pinned ? "Прибрати з обраних" : "В обрані"}
            title={info.pinned ? "Прибрати з обраних" : "В обрані"}
            onClick={onPin}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z" />
            </svg>
          </button>
        )}
        {!phone && (
          <button type="button" className="mq4mt-note" onClick={onNote}>
            Нотатка
          </button>
        )}
        {(!phone || multi) && (
          <button
            type="button"
            className={`mq4mt-ex${info.inExpress ? " is-on" : ""}${multi ? " is-multi" : ""}`}
            aria-pressed={info.inExpress}
            aria-label={
              info.inExpress ? "Прибрати з експресу" : "Додати до експресу"
            }
            onClick={onExpress}
          >
            {info.inExpress ? "✓" : ""}
          </button>
        )}
        {phone && multi ? null : m.matchStatus !== "finished" ? (
          <button
            type="button"
            className="mq4mt-add"
            aria-label={`Записати: ${m.team1} — ${m.team2}`}
            onClick={onAdd}
          >
            +
          </button>
        ) : (
          <span className="mq4mt-fin">
            {lead1 || lead2 ? (
              <>
                <i aria-hidden="true">✓</i>
                <b>{lead1 ? m.team1 : m.team2}</b>
              </>
            ) : (
              "Завершено"
            )}
          </span>
        )}
      </span>
    </div>
  );
}

/* ── Деталі матчу ── */
export interface Check {
  tone: "ok" | "warn" | "bad";
  title: string;
  text: string;
  /** a team status: its own colour instead of the tone's */
  color?: string;
}
export function checksFor(
  m: Match,
  pick: 1 | 2,
  marks: [Mark | null, Mark | null],
  strategy: CS2Strategy | null,
): Check[] {
  const out: Check[] = [];
  const odds = pick === 1 ? m.odds.team1 : m.odds.team2;
  if (strategy) {
    const fm = strategy.matchFormatRules;
    const formats = fm?.enabled ? fm.allowedFormats : strategy.allowedFormats;
    if (formats?.length) {
      const ok = formats.some(
        (f) => f.toLowerCase() === m.matchType.toLowerCase(),
      );
      out.push({
        tone: ok ? "ok" : "bad",
        title: `Формат ${m.matchType}`,
        text: ok
          ? "дозволений стратегією"
          : `стратегія дозволяє ${formats.join(", ")}`,
      });
    }
    const c = strategy.oddsControl;
    const min = c?.enabled ? c.minOdds : strategy.minOdds;
    const max = c?.enabled ? c.maxOdds : strategy.maxOdds;
    if ((min || max) && odds > 1) {
      const lo = min ?? 1;
      const hi = max ?? Infinity;
      const ok = odds >= lo && odds <= hi;
      out.push({
        tone: ok ? "ok" : "warn",
        title: `Коефіцієнт ${o2(odds)}`,
        text: ok
          ? `у межах ${o2(lo)}–${hi === Infinity ? "∞" : o2(hi)}`
          : odds < lo
            ? `нижче мінімуму ${o2(lo)} — запис поза стратегією`
            : `вище максимуму ${o2(hi)} — запис поза стратегією`,
      });
    }
  }
  marks.forEach((mk, i) => {
    if (!mk) return;
    const on = i + 1 === pick;
    out.push({
      tone:
        mk.level === "good"
          ? "ok"
          : mk.level === "block"
            ? "bad"
            : mk.level === "warn"
              ? "warn"
              : "warn",
      color: mk.color,
      title: `${mk.team} — «${mk.status}»`,
      text:
        mk.notes ||
        (mk.level === "block"
          ? on
            ? "ставка на цю команду проти вашого правила"
            : "ставка проти цієї команди"
          : mk.level === "good"
            ? "позитивна позначка"
            : "зверніть увагу перед записом"),
    });
  });
  return out;
}

/** «Kalmychata — карта 3: переможець карти»: what was picked, in plain words. */
export function historyPick(b: Bet) {
  if (isExpress(b)) return `Експрес · ${eventsN(b)} ${eventsW(eventsN(b))}`;
  return pickOf(b) === "—" ? b.match : forecastOf(b);
}

export function MatchDetail({
  m,
  marks,
  checks,
  pick,
  setPick,
  tg,
  history,
  strategyName,
  pinned,
  inExpress,
  phone,
  onClose,
  onAdd,
  onExpress,
  onPin,
  onAi,
  onNote,
}: {
  m: Match;
  marks: [Mark | null, Mark | null];
  checks: Check[];
  pick: 1 | 2;
  setPick: (p: 1 | 2) => void;
  tg: TgPick[];
  history: Bet[];
  strategyName: string;
  pinned: boolean;
  inExpress: boolean;
  phone?: boolean;
  onClose: () => void;
  onAdd: () => void;
  onExpress: () => void;
  onPin: () => void;
  onAi: () => void;
  onNote: () => void;
}) {
  const t = tsOf(m);
  const fc = sourceForecast(m);
  const [a1, a2, snap] = oddsMove(m);
  const form = (s: string) =>
    (s || "")
      .replace(/[^WLВП]/gi, "")
      .slice(-5)
      .split("")
      .map((c) => (/[WВ]/i.test(c) ? "В" : "П"));
  const live = m.matchStatus === "live";
  const warn = checks.filter((c) => c.tone !== "ok").length;
  const head = (
    <span className="mq4mt-d-top">
      <span className="mq4a-mut">
        {m.game === "Dota2" ? "Dota 2" : "CS2"} · {m.context || "Турнір"} ·{" "}
        {m.matchType} · {live ? "наживо" : `${dayShort(t)} ${hhmm(t)}`}
      </span>
    </span>
  );
  const sideCard = (i: 1 | 2) => {
    const name = i === 1 ? m.team1 : m.team2;
    const pos = i === 1 ? m.positionTeam1 : m.positionTeam2;
    const f = form(i === 1 ? m.formLast1 : m.formLast2);
    return (
      <span className="mq4mt-d-tm">
        <Logo
          src={i === 1 ? m.logoTeam1 : m.logoTeam2}
          name={name}
          game={m.game}
          size={46}
        />
        <b>{name}</b>
        {pos ? (
          <span className="mq4a-mut">
            {/dota/i.test(m.game || "") ? "Рейтинг" : "HLTV"} #{pos}
          </span>
        ) : null}
        {f.length > 0 && (
          <span className="mq4mt-form">
            {f.map((c, k) => (
              <i key={k} className={c === "В" ? "is-w" : "is-l"}>
                {c}
              </i>
            ))}
          </span>
        )}
        {marks[i - 1] && <MarkChip mk={marks[i - 1]!} dark />}
      </span>
    );
  };
  const opt = (i: 1 | 2) => {
    const v = i === 1 ? m.odds.team1 : m.odds.team2;
    const d = i === 1 ? a1 : a2;
    return (
      <button
        type="button"
        className="mq4mt-d-opt"
        aria-pressed={pick === i}
        onClick={() => setPick(i)}
      >
        <span>
          П{i} · {i === 1 ? m.team1 : m.team2}
        </span>
        <b>
          {o2(v)}
          <Arrow d={d} />
        </b>
      </button>
    );
  };
  return (
    <div className={`mq4mt-d${phone ? " is-ph" : ""}`}>
      <span className="mq4mt-d-h">
        <span>
          {head}
          <b
            className={`mq4mt-d-title${m.team1.length + m.team2.length > 25 ? " is-long" : ""}`}
          >
            <span>{m.team1} —</span> <span>{m.team2}</span>
          </b>
        </span>
        <span className="mq4mt-d-hb">
          <button
            type="button"
            className={`mq4p-round mq4mt-d-ib${pinned ? " is-on" : ""}`}
            aria-label={pinned ? "Відкріпити" : "Закріпити"}
            aria-pressed={pinned}
            title={pinned ? "Відкріпити" : "Закріпити"}
            onClick={onPin}
          >
            {pinned ? "★" : "☆"}
          </button>
          <button
            type="button"
            className="mq4p-round mq4mt-d-ib is-ai"
            aria-label="AI-аналіз"
            title="AI-аналіз"
            onClick={onAi}
          >
            AI
          </button>
          <button
            type="button"
            className="mq4p-round"
            aria-label="Закрити"
            onClick={onClose}
          >
            ✕
          </button>
        </span>
      </span>
      <div className="mq4mt-d-tms">
        {sideCard(1)}
        <span className="mq4mt-d-vs">
          {live ? (
            <b>
              {m.score1 ?? 0}:{m.score2 ?? 0}
            </b>
          ) : (
            "vs"
          )}
        </span>
        {sideCard(2)}
      </div>
      {fc && (
        <span className="mq4mt-d-votes">
          <b className="is-b">{Math.round(fc.first)}%</b>
          <span className="mq4mt-d-vb">
            <i style={{ width: `${fc.firstWidth}%` }} />
          </span>
          <b className="is-o">{Math.round(fc.second)}%</b>
          <span className="mq4a-mut">голоси HLTV</span>
        </span>
      )}
      {m.odds.team1 > 1 && m.odds.team2 > 1 && (
        <>
          <span className="mq4mt-d-lab">Що ставите</span>
          <span className="mq4mt-d-opts">
            {opt(1)}
            {opt(2)}
          </span>
          {snap && (snap.a0 !== m.odds.team1 || snap.b0 !== m.odds.team2) && (
            <span className="mq4mt-d-move">
              <span className="mq4a-mut">Рух коефіцієнта</span>
              <b>
                П1 {o2(snap.a0)} → {o2(m.odds.team1)} · П2 {o2(snap.b0)} →{" "}
                {o2(m.odds.team2)}
              </b>
            </span>
          )}
        </>
      )}
      <span className="mq4mt-d-lab">
        Позначки й перевірка
        {strategyName && <span className="mq4a-mut">{strategyName}</span>}
      </span>
      {checks.length ? (
        <span className="mq4mt-d-checks">
          {checks.map((c, i) => (
            <span
              key={i}
              className={`mq4mt-ck is-${c.tone}${c.color ? " is-mk" : ""}`}
              style={
                c.color ? ({ "--mk": c.color } as CSSProperties) : undefined
              }
            >
              <i aria-hidden="true">
                {c.tone === "ok" ? "✓" : c.tone === "bad" ? "✕" : "!"}
              </i>
              <span>
                <b>{c.title}</b>
                <span>{c.text}</span>
              </span>
            </span>
          ))}
        </span>
      ) : (
        <span className="mq4a-mut">
          Позначок немає. Основна стратегія не задана або не має правил для
          цього матчу.
        </span>
      )}
      <button type="button" className="mq4mt-d-note" onClick={onNote}>
        Змінити статус або нотатку
      </button>
      {tg.length > 0 && (
        <>
          <span className="mq4mt-d-lab">Прогнози з Telegram</span>
          <span className="mq4mt-d-list">
            {tg.slice(0, 4).map((p, i) => (
              <span key={i} className="mq4mt-d-li">
                <span className="mq4mt-tgav" aria-hidden="true">
                  {initials(p.group)}
                </span>
                <span>
                  <b>{p.pick || "Прогноз"}</b>
                  <span className="mq4a-mut">{p.group}</span>
                </span>
                {p.odds && <b>{o2(p.odds)}</b>}
              </span>
            ))}
          </span>
        </>
      )}
      {history.length > 0 && (
        <>
          <span className="mq4mt-d-lab">Ваша історія з цими командами</span>
          <span className="mq4mt-d-list">
            {history.slice(0, 4).map((b, i) => (
              <span key={i} className="mq4mt-d-hi">
                <span className="mq4a-mut">
                  {dayShort(new Date(b.date).getTime())}
                </span>
                <span>{historyPick(b)}</span>
                <b
                  className={
                    b.result === "Win"
                      ? "is-g"
                      : b.result === "Loss"
                        ? "is-r"
                        : "is-y"
                  }
                >
                  {b.result === "Pending"
                    ? "очікує"
                    : profitOf(b) == null
                      ? "—"
                      : money(profitOf(b)!, curOf(b), true)}
                </b>
              </span>
            ))}
          </span>
        </>
      )}
      <span className="mq4a-mut mq4mt-d-foot">
        Коефіцієнти й голоси — з відкритих джерел
        {m.url ? (
          <>
            {" "}
            (
            <a href={m.url} target="_blank" rel="noreferrer">
              матч ↗
            </a>
            )
          </>
        ) : null}
        . MatchIQ не приймає ставки.
      </span>
      <span className="mq4mt-d-bar">
        <button
          type="button"
          className="mq4p-btn is-outline"
          onClick={onExpress}
        >
          {inExpress ? "Прибрати з експресу" : "До експресу"}
        </button>
        <button
          type="button"
          className={`mq4p-btn ${warn ? "is-gold" : "is-green"}`}
          onClick={onAdd}
        >
          {warn ? `Записати з позначкою · ${warn}` : "Додати запис"}
        </button>
      </span>
    </div>
  );
}

/** Liquipedia's data is CC BY-SA 3.0 — the licence requires crediting the source wherever matches are shown. */
export function DataCredit() {
  return (
    <p className="mq4t-foot mq4mt-credit">
      Дані матчів:{" "}
      <a
        href="https://liquipedia.net/"
        target="_blank"
        rel="noopener noreferrer"
      >
        Liquipedia
      </a>{" "}
      (
      <a
        href="https://creativecommons.org/licenses/by-sa/3.0/"
        target="_blank"
        rel="noopener noreferrer"
      >
        CC BY-SA 3.0
      </a>
      )
    </p>
  );
}
