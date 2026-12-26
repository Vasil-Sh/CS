import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { UserName, useNameShown } from "@/components/shell/UserName";
import { IqMark } from "@/components/brand/IqMark";
import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  displayValue,
  formatNumber,
  gameOptions,
  monthLabel,
  periodOptions,
  readProfileFilters,
  resultLabel,
  signedNumber,
  type PublicBet,
  type PublicProfileData,
} from "@/components/public-profile/publicProfileModel";
import { useDocumentBackground } from "@/hooks/useDocumentBackground";
import UserAvatar from "@/components/UserAvatar";
import { LogoImg } from "@/components/ui/logo-img";
import { proxyLogoUrl, ownLogo } from "@/lib/logoProxy";
import { readPrefs } from "@/components/profile/v4/profileV4Model";
import "./PublicProfileV4.css";

/** Макет «Профіль v4 · публічний профіль» (+ «не знайдено» / «приховано»). */

/**
 * Win share as a ring of segments: one per settled bet (up to 40), wins first.
 * Each segment lights up in turn; the win part glows, the losses stay muted.
 */
function WinRing({
  wins,
  losses,
  rate,
}: {
  wins: number;
  losses: number;
  rate: number | null;
}) {
  const n = wins + losses;
  const R = 46;
  const C = 2 * Math.PI * R;
  // like the goal rings: one green arc for the wins over a grey track
  const seg = false;
  // round caps stick out by half the stroke on each side: leave room for them
  const round = n <= 16;
  const gap = round ? 9 + 5 : 2;
  const arcs = seg
    ? Array.from({ length: n }, (_, i) => ({
        win: i < wins,
        len: Math.max(1, C / n - gap),
        off: -(C / n) * i - (round ? 4.5 + 2.5 : 1),
      }))
    : [];
  const share = n ? wins / n : 0;
  return (
    <span
      className="pp4-ring is-seg"
      role="img"
      aria-label={`Виграшів ${wins} із ${n}`}
    >
      <svg viewBox="0 0 112 112" aria-hidden="true">
        <circle className="pp4-ring-tr" cx="56" cy="56" r={R} />
        {seg ? (
          arcs.map((a, i) => (
            <circle
              key={i}
              className={`${a.win ? "is-w" : "is-l"}${round ? "" : " is-butt"}`}
              cx="56"
              cy="56"
              r={R}
              strokeDasharray={`${a.len} ${C - a.len}`}
              strokeDashoffset={a.off}
              style={{
                animationDelay: `${0.12 + i * Math.min(0.12, 1.2 / n)}s`,
              }}
            />
          ))
        ) : n ? (
          <>
            <circle
              className="is-l is-cont"
              cx="56"
              cy="56"
              r={R}
              strokeDasharray={`${C} 0`}
            />
            <circle
              className="is-w is-cont"
              cx="56"
              cy="56"
              r={R}
              strokeDasharray={`${C * share} ${C}`}
            />
          </>
        ) : null}
      </svg>
      <span>
        <b>
          {formatNumber(rate, 0)}
          {rate !== null && "%"}
        </b>
        <small>{n ? `${wins} із ${n}` : "виграшів"}</small>
      </span>
    </span>
  );
}

const eventsW = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? "подія"
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? "події"
      : "подій";
const shortDate = (d: string) => {
  const t = new Date(d);
  return Number.isNaN(t.getTime())
    ? ""
    : t.toLocaleDateString("uk-UA", { day: "2-digit", month: "2-digit" });
};

const initials = (name?: string) => {
  const words = (name || "")
    .split(/[\s_.-]+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean);
  if (!words.length) return "?";
  return (
    words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)
  ).toUpperCase();
};

/** Результат у % від ставки: виграш — (кф − 1)·100, програш — −100. */
function betPercent(bet: PublicBet): number | null {
  if (bet.result === "Win") return Math.round((bet.odds - 1) * 100);
  if (bet.result === "Loss") return -100;
  if (["Refund", "Void", "Push"].includes(bet.result)) return 0;
  return null;
}
const pct = (v: number | null) =>
  v === null ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}%`;

function isAuthed() {
  try {
    return Boolean(localStorage.getItem("authToken"));
  } catch {
    return false;
  }
}

function Logo() {
  return (
    <Link to="/" className="pp4-logo" aria-label="MatchIQ — на головну">
      <span className="pp4-logo-mark" aria-hidden="true">
        <IqMark small />
      </span>
      MatchIQ
    </Link>
  );
}

export default function PublicProfile() {
  useDocumentBackground("#070c18");
  const { username = "" } = useParams<{ username: string }>();
  const [params, setParams] = useSearchParams();
  const filterParams = useRef(params);
  filterParams.current = params;
  const { game, period, currency } = readProfileFilters(params);
  const [response, setResponse] = useState<{
    key: string;
    data: PublicProfileData;
  } | null>(null);
  const [error, setError] = useState<{
    key: string;
    message: string;
    missing?: boolean;
    hidden?: boolean;
  } | null>(null);
  const [retry, setRetry] = useState(0);
  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState(false);
  const [tab, setTab] = useState<"all" | "win" | "loss">("all");
  const regionRef = useRef<HTMLDivElement>(null);
  const [loadingHeight, setLoadingHeight] = useState<number>();
  const requestKey = `${username}:${game}:${period}:${retry}`;
  const data = response?.key === requestKey ? response.data : null;
  const currentError = error?.key === requestKey ? error : null;
  const loading = !data && !currentError;
  const authed = isAuthed();
  const me = (() => {
    try {
      return localStorage.getItem("username") || "";
    } catch {
      return "";
    }
  })();
  // Власник дивиться свій журнал, а публічний профіль вимкнено в налаштуваннях
  const own = authed && me.toLowerCase() === username.toLowerCase();
  const ownHidden = own && !readPrefs(me).publicProfile;
  // «Показувати юзернейм» вимкнено: власник бачить своє ім'я заблюреним
  const nameShown = useNameShown(me);
  const hideName = own && !nameShown;

  function updateFilter(key: string, value: string) {
    if (regionRef.current) setLoadingHeight(regionRef.current.offsetHeight);
    const next = new URLSearchParams(filterParams.current);
    if (value === "all" || (key === "currency" && value === "UAH"))
      next.delete(key);
    else next.set(key, value);
    filterParams.current = next;
    setParams(next, { replace: true });
    setCopied(false);
  }
  function resetFilters() {
    const next = new URLSearchParams(filterParams.current);
    next.delete("game");
    next.delete("period");
    filterParams.current = next;
    setParams(next, { replace: true });
  }
  useEffect(() => {
    const controller = new AbortController();
    const base = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
    fetch(
      `${base}/public-profile/${encodeURIComponent(username)}?game=${game}&period=${period}`,
      { signal: controller.signal },
    )
      .then(async (res) => {
        if (!res.ok)
          throw new Error(
            res.status === 404
              ? "not-found"
              : res.status === 403
                ? "hidden"
                : "Не вдалося завантажити статистику. Спробуйте ще раз.",
          );
        const result: PublicProfileData = await res.json();
        if (
          result.schemaVersion !== 2 ||
          result.filters?.game !== game ||
          result.filters?.period !== period
        ) {
          throw new Error(
            "Статистика тимчасово недоступна. Спробуйте оновити її трохи пізніше.",
          );
        }
        if (!controller.signal.aborted)
          setResponse({ key: requestKey, data: result });
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        const message =
          reason instanceof Error
            ? reason.message
            : "Не вдалося завантажити статистику.";
        setError({
          key: requestKey,
          message,
          missing: message === "not-found",
          hidden: message === "hidden",
        });
      });
    return () => controller.abort();
  }, [username, game, period, requestKey]);
  useEffect(() => {
    const previous = document.title;
    document.title = hideName
      ? "Публічна статистика | MatchIQ"
      : `@${username} — публічна статистика | MatchIQ`;
    return () => {
      document.title = previous;
    };
  }, [username, hideName]);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);
  async function share() {
    setShareError(false);
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      toast.success("Посилання скопійовано");
    } catch {
      setShareError(true);
    }
  }

  // «Лише % і ROI»: the server sends no sums at all
  const sums = data?.showAmounts !== false;
  const unit = !sums ? "%" : currency === "USD" ? "$" : "₴";
  const name = data?.username || username;
  const activePeriod = periodOptions.find((item) => item.value === period)!;
  const stats = data?.stats;
  const decided = stats ? stats.wins + stats.losses : 0;
  const winRate = stats?.winRate ?? null;
  const recent = data?.recentBets || [];
  const shown = recent.filter((b) =>
    tab === "win"
      ? b.result === "Win"
      : tab === "loss"
        ? b.result === "Loss"
        : true,
  );
  const settled = recent.filter(
    (b) => b.result === "Win" || b.result === "Loss",
  );
  let streak = 0;
  for (const b of settled) {
    if (b.result === settled[0].result) streak += 1;
    else break;
  }
  const months = (data?.monthlyProfit || []).map((m) => ({
    ...m,
    value: sums
      ? displayValue(m.profit, currency, data?.exchangeRate ?? null)
      : (m.roi ?? null),
  }));
  const maxMonth = Math.max(1, ...months.map((m) => Math.abs(m.value || 0)));
  const roi = stats?.roi ?? null;

  const isError = Boolean(currentError);
  const errTitle = currentError?.hidden
    ? "Профіль приховано"
    : currentError?.missing
      ? "Профіль не знайдено"
      : "Статистика недоступна";
  const errText = currentError?.hidden
    ? `Власник @${name} закрив публічний журнал. Якщо посилання надсилали вам нещодавно, попросіть увімкнути доступ.`
    : currentError?.missing
      ? "Перевірте ім’я користувача в посиланні — можливо, у ньому помилка або акаунт видалено."
      : currentError?.message;

  return (
    <div className="pp4">
      <header className="pp4-top">
        <Logo />
        <span className="pp4-chip">
          <i aria-hidden="true" />
          Публічний журнал · лише перегляд
        </span>
        <nav className="pp4-top-r" aria-label="Публічна навігація">
          {authed ? (
            <Link to="/app/profile" className="pp4-back">
              ← Профіль
            </Link>
          ) : (
            <>
              <Link to="/login" className="pp4-what">
                Що таке MatchIQ?
              </Link>
              <Link to="/login" className="pp4-btn is-go">
                Увійти
              </Link>
            </>
          )}
        </nav>
      </header>

      {ownHidden ? (
        <main className="pp4-state-wrap">
          <section className="pp4-card pp4-state" role="status">
            <span className="pp4-state-ico" aria-hidden="true">
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="4" y="11" width="16" height="10" rx="2.5" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
            </span>
            <h1>Профіль приховано</h1>
            <p>
              Ваш публічний журнал вимкнено — за посиланням інші побачать цей
              екран. Радимо вмикати після 20 розрахованих записів: на меншій
              кількості статистика випадкова.
            </p>
            <div className="pp4-state-act">
              <Link to="/app/profile#public" className="pp4-btn is-go is-lg">
                Налаштувати в Профілі
              </Link>
            </div>
          </section>
        </main>
      ) : isError && !loading ? (
        <main className="pp4-state-wrap">
          <section className="pp4-card pp4-state" role="alert">
            <span className="pp4-state-ico" aria-hidden="true">
              {currentError?.hidden ? "⦸" : currentError?.missing ? "?" : "!"}
            </span>
            <h1>{errTitle}</h1>
            <p>{errText}</p>
            <div className="pp4-state-act">
              {currentError?.missing || currentError?.hidden ? (
                <>
                  <Link to="/login" className="pp4-btn is-go is-lg">
                    Створити свій журнал
                  </Link>
                  <Link to="/" className="pp4-btn is-out is-lg">
                    На головну
                  </Link>
                </>
              ) : null}
              {!currentError?.hidden && (
                <button
                  type="button"
                  className={
                    currentError?.missing ? "pp4-link" : "pp4-btn is-out is-lg"
                  }
                  onClick={() => setRetry((value) => value + 1)}
                >
                  Спробувати ще раз
                </button>
              )}
            </div>
          </section>
        </main>
      ) : (
        <main className="pp4-main" id="public-statistics">
          <section
            className="pp4-id"
            aria-label={`Картка ${hideName ? "гравця" : name}: ${gameOptions.find((g) => g.value === game)!.cardLabel}`}
          >
            <UserAvatar
              username={name}
              telegram={data?.telegram}
              className="pp4-ava"
            />
            <span className="pp4-id-t">
              <h1
                style={{
                  // в один рядок: довге ім'я — менший шрифт
                  ["--fit" as string]: `${Math.max(16, Math.min(32, Math.floor(340 / (name.length + 1))))}px`,
                }}
              >
                {hideName ? <UserName username={me} /> : `@${name}`}
              </h1>
              <p>
                Публічний журнал ·{" "}
                {gameOptions.find((g) => g.value === game)!.cardLabel} ·{" "}
                {activePeriod.label.toLowerCase()}
                {stats?.pendingBets ? (
                  <>
                    {" · "}
                    <span>Очікують результату: {stats.pendingBets}</span>
                  </>
                ) : null}
              </p>
            </span>
            <button
              type="button"
              className={`pp4-share${copied ? " is-done" : ""}`}
              aria-label={
                copied ? "Посилання скопійовано" : "Копіювати посилання"
              }
              title="Копіювати посилання"
              onClick={share}
            >
              {copied ? (
                <Check size={18} aria-hidden="true" />
              ) : (
                <Copy size={18} aria-hidden="true" />
              )}
            </button>
          </section>
          {shareError && (
            <div className="pp4-fallback" role="alert">
              <p>Скопіюйте посилання вручну:</p>
              <input
                aria-label="Посилання на профіль"
                readOnly
                value={window.location.href}
                onFocus={(event) => event.currentTarget.select()}
              />
            </div>
          )}

          <div className="pp4-tools">
            <div
              className="pp4-seg is-light"
              role="group"
              aria-label="Гра для всієї статистики"
            >
              {gameOptions.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={game === item.value}
                  className={game === item.value ? "is-on" : ""}
                  onClick={() => updateFilter("game", item.value)}
                >
                  {item.value === "all" ? "Усі ігри" : item.label}
                </button>
              ))}
            </div>
            <label className="pp4-select">
              <select
                aria-label="Період статистики"
                value={period}
                onChange={(event) => updateFilter("period", event.target.value)}
              >
                {periodOptions.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              <span className="pp4-select-i" aria-hidden="true">
                ▾
              </span>
            </label>
            {sums && (
              <div
                className="pp4-seg"
                role="group"
                aria-label="Валюта статистики"
              >
                {(["UAH", "USD"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={currency === value}
                    className={currency === value ? "is-on" : ""}
                    onClick={() => updateFilter("currency", value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            ref={regionRef}
            className="pp4-region"
            aria-busy={loading}
            style={
              loading && loadingHeight
                ? { minHeight: loadingHeight }
                : undefined
            }
          >
            {loading || !stats || !data ? (
              <div className="pp4-loading" role="status">
                <span className="pp4-sr">Завантажуємо статистику…</span>
                <div className="pp4-skel" />
                <div className="pp4-skel" />
                <div className="pp4-skel is-wide" />
              </div>
            ) : (
              <>
                <div className="pp4-grid">
                  <section className="pp4-card pp4-form" aria-label="Форма">
                    <div className="pp4-card-h">
                      <span className="pp4-lab">Форма та ігри</span>
                      <span className="pp4-pill">
                        {gameOptions.find((g) => g.value === game)!.cardLabel}
                      </span>
                    </div>
                    <div className="pp4-form-body">
                      <WinRing
                        wins={stats.wins}
                        losses={stats.losses}
                        rate={winRate}
                      />
                      <div className="pp4-wl">
                        <div>
                          <span className="pp4-wl-h">
                            <b>Виграші</b>
                            <span>
                              {stats.wins} із {decided}
                            </span>
                          </span>
                          <span className="pp4-track">
                            <i
                              className="is-green"
                              style={{
                                width: `${decided ? (stats.wins / decided) * 100 : 0}%`,
                              }}
                            />
                          </span>
                        </div>
                        <div>
                          <span className="pp4-wl-h">
                            <b>Програші</b>
                            <span>{stats.losses}</span>
                          </span>
                          <span className="pp4-track">
                            <i
                              className="is-red"
                              style={{
                                width: `${decided ? (stats.losses / decided) * 100 : 0}%`,
                              }}
                            />
                          </span>
                        </div>
                        {stats.refunds > 0 && (
                          <span className="pp4-dim">
                            Повернення / скасування: {stats.refunds}
                          </span>
                        )}
                      </div>
                    </div>
                    <hr />
                    <div className="pp4-card-h">
                      <span className="pp4-lab is-sm">Останні результати</span>
                      {streak > 1 && (
                        <span className="pp4-dim">
                          Серія: {streak}{" "}
                          {settled[0].result === "Win" ? "виграші" : "програші"}{" "}
                          поспіль
                        </span>
                      )}
                    </div>
                    <div className="pp4-last">
                      {recent.length ? (
                        recent.map((b, i) => (
                          <span
                            key={i}
                            className={
                              b.result === "Win"
                                ? "is-w"
                                : b.result === "Loss"
                                  ? "is-l"
                                  : ""
                            }
                            title={`${b.match} · ${resultLabel(b.result)}`}
                          >
                            {b.result === "Win"
                              ? "В"
                              : b.result === "Loss"
                                ? "П"
                                : b.result === "Pending"
                                  ? "…"
                                  : "="}
                          </span>
                        ))
                      ) : (
                        <span className="pp4-dim">Ще немає записів</span>
                      )}
                    </div>
                  </section>

                  <section
                    className="pp4-card pp4-kpi"
                    aria-label="Ключові показники"
                  >
                    {sums &&
                      (() => {
                        // the ₴/$ switch: the total result in the chosen currency
                        const v = displayValue(
                          stats.displayProfit,
                          currency,
                          data?.exchangeRate ?? null,
                        );
                        return (
                          <div className="pp4-total">
                            <span>
                              Прибуток · {activePeriod.label.toLowerCase()}
                            </span>
                            <b
                              className={
                                v === null
                                  ? ""
                                  : v > 0
                                    ? "is-green"
                                    : v < 0
                                      ? "is-red"
                                      : ""
                              }
                            >
                              {v === null
                                ? "—"
                                : `${signedNumber(Math.round(v))} ${unit}`}
                            </b>
                          </div>
                        );
                      })()}
                    <dl className="pp4-kpis">
                      <div>
                        <dt>ROI · {activePeriod.label.toLowerCase()}</dt>
                        <dd
                          className={`is-big${roi !== null && roi < 0 ? " is-red" : roi !== null && roi > 0 ? " is-green" : ""}`}
                        >
                          {signedNumber(roi === null ? null : Math.round(roi))}
                          {roi !== null && "%"}
                        </dd>
                        <span>прибуток / сума ставок</span>
                      </div>
                      <div>
                        <dt>Вінрейт</dt>
                        <dd>
                          {formatNumber(winRate, 0)}
                          {winRate !== null && <i>%</i>}
                        </dd>
                        <span>без повернень</span>
                      </div>
                      <div>
                        <dt>Сер. коефіцієнт</dt>
                        <dd>{formatNumber(stats.avgOdds, 2)}</dd>
                        <span>за завершеними ставками</span>
                      </div>
                      <div>
                        <dt>Завершені</dt>
                        <dd>
                          {formatNumber(stats.completedBets)}
                          <i>ставок</i>
                        </dd>
                        <span>
                          {stats.pendingBets
                            ? `ще ${stats.pendingBets} очікують`
                            : activePeriod.label.toLowerCase()}
                        </span>
                      </div>
                    </dl>
                    <div className="pp4-months">
                      <div className="pp4-card-h">
                        <span className="pp4-lab is-sm">
                          {sums ? "Прибуток" : "ROI"} за місяцями
                        </span>
                        <span className="pp4-dim">
                          мінус ← 0 → плюс · {unit}
                        </span>
                      </div>
                      {months.length ? (
                        months.map((m) => {
                          const w = (
                            (Math.abs(m.value || 0) / maxMonth) *
                            100
                          ).toFixed(1);
                          const neg = (m.value || 0) < 0;
                          return (
                            <div key={m.month} className="pp4-month">
                              <span>{monthLabel(m.month)}</span>
                              <span className="pp4-div">
                                <span className="is-neg">
                                  {neg && <i style={{ width: `${w}%` }} />}
                                </span>
                                <span className="is-pos">
                                  {!neg && <i style={{ width: `${w}%` }} />}
                                </span>
                              </span>
                              <b className={neg ? "is-red" : "is-green"}>
                                {m.value === null
                                  ? "—"
                                  : `${signedNumber(Math.round(m.value))} ${unit}`}
                              </b>
                              <span className="pp4-dim">
                                {m.count}{" "}
                                {m.count === 1
                                  ? "запис"
                                  : m.count < 5
                                    ? "записи"
                                    : "записів"}
                              </span>
                            </div>
                          );
                        })
                      ) : (
                        <p className="pp4-dim">Немає завершених місяців</p>
                      )}
                    </div>
                  </section>
                </div>

                <section className="pp4-bets" aria-labelledby="pp4-bets-t">
                  <div
                    className="pp4-notch"
                    role="group"
                    aria-label="Фільтр ставок"
                  >
                    {(
                      [
                        ["all", "Усі", recent.length],
                        [
                          "win",
                          "Виграші",
                          recent.filter((b) => b.result === "Win").length,
                        ],
                        [
                          "loss",
                          "Програші",
                          recent.filter((b) => b.result === "Loss").length,
                        ],
                      ] as const
                    ).map(([k, l, n]) => (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={tab === k}
                        className={tab === k ? "is-on" : ""}
                        onClick={() => setTab(k)}
                      >
                        {l}
                        <i>{n}</i>
                      </button>
                    ))}
                  </div>
                  <div className="pp4-bets-h">
                    <h2 id="pp4-bets-t">Останні ставки</h2>
                    <span>
                      {recent.length} із {stats.totalBets}
                    </span>
                  </div>
                  {shown.length ? (
                    <ul className="pp4-rows">
                      {shown.map((b, i) => {
                        const p = betPercent(b);
                        const ex = /^експрес/i.test(b.match);
                        const exN = Number(
                          /(\d+)\s*x/i.exec(String(b.betType || ""))?.[1] ||
                            /[—-]\s*(\d+)/.exec(b.match)?.[1] ||
                            0,
                        );
                        const [m1, m2] = b.match.split(/\s+vs\.?\s+|\s+—\s+/i);
                        const t1 = b.team1 || m1 || "";
                        const t2 = b.team2 || m2 || "";
                        // «Match Winner - Alliance» → «Alliance»
                        const pick = String(b.betType || "")
                          .split(" - ")
                          .slice(1)
                          .join(" - ")
                          .trim();
                        const side =
                          pick && pick === t1 ? 1 : pick && pick === t2 ? 2 : 0;
                        const st =
                          b.result === "Win"
                            ? "win"
                            : b.result === "Loss"
                              ? "loss"
                              : "";
                        return (
                          <li
                            key={`${b.date}-${i}`}
                            className={`pp4-row is-j${st ? ` is-${st}` : ""}`}
                          >
                            {ex ? (
                              <span
                                className="pp4-avs is-ex"
                                aria-hidden="true"
                              >
                                <span>×{exN || "N"}</span>
                              </span>
                            ) : (
                              <span className="pp4-avs" aria-hidden="true">
                                {[1, 2].map((n) => {
                                  const name = n === 1 ? t1 : t2;
                                  return (
                                    <span
                                      key={n}
                                      className={
                                        side === n
                                          ? "is-pick"
                                          : side
                                            ? "is-other"
                                            : ""
                                      }
                                    >
                                      <LogoImg
                                        urls={[
                                          proxyLogoUrl(
                                            ownLogo(
                                              name,
                                              n === 1
                                                ? b.logoTeam1
                                                : b.logoTeam2,
                                            ),
                                            b.game,
                                          ),
                                        ]}
                                        className="pp4-av-i"
                                        fallback={initials(name)}
                                      />
                                    </span>
                                  );
                                })}
                              </span>
                            )}
                            <span className="pp4-row-t">
                              <b>
                                {ex ? (
                                  `Експрес · ${exN ? `${exN} ${eventsW(exN)}` : "кілька подій"}`
                                ) : t1 && t2 ? (
                                  <>
                                    <span>{t1}</span> vs <span>{t2}</span>
                                  </>
                                ) : (
                                  b.match
                                )}
                              </b>
                              <span className="pp4-row-c">
                                <span className="pp4-pick">
                                  {ex
                                    ? "Експрес"
                                    : pick
                                      ? `${side === 1 ? "П1 · " : side === 2 ? "П2 · " : ""}${pick}`
                                      : b.game}
                                </span>
                                <small>
                                  {shortDate(b.date)} · коеф.{" "}
                                  {b.odds.toFixed(2).replace(".", ",")}
                                </small>
                              </span>
                            </span>
                            <span
                              className={`pp4-amt${p !== null && p > 0 ? " is-green" : p !== null && p < 0 ? " is-red" : ""}`}
                              aria-label={resultLabel(b.result)}
                            >
                              {b.profit !== null ? (
                                <>
                                  {signedNumber(Math.round(b.profit))}{" "}
                                  {b.currency === "USD" ? "$" : "₴"}
                                  <small>{pct(p)}</small>
                                </>
                              ) : !sums && p !== null ? (
                                pct(p)
                              ) : (
                                resultLabel(b.result)
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : stats.totalBets === 0 ? (
                    <div className="pp4-empty">
                      <p>
                        {game !== "all" || period !== "all"
                          ? "За цими фільтрами ставок немає"
                          : "Ще немає записів"}
                      </p>
                      {(game !== "all" || period !== "all") && (
                        <button
                          type="button"
                          className="pp4-btn is-dark"
                          onClick={resetFilters}
                        >
                          Показати всі ставки
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="pp4-empty">
                      <p>Серед останніх ставок таких немає</p>
                    </div>
                  )}
                  <p className="pp4-bets-f">
                    {sums
                      ? "Результат показано у % від ставки, поруч — сума в оригінальній валюті запису."
                      : "Результат показано у % від ставки. Суми власник не показує."}
                  </p>
                </section>
              </>
            )}
          </div>

          {!authed && (
            <section className="pp4-card pp4-cta">
              <span>
                <h2>Ведіть свій журнал так само</h2>
                <p>
                  Записи, стратегії, цілі й аналітика в одному місці. MatchIQ —
                  інструмент обліку, не букмекер: не приймає ставки.
                </p>
              </span>
              <Link to="/login" className="pp4-btn is-go is-lg">
                Створити свій журнал
              </Link>
            </section>
          )}
        </main>
      )}

      <footer className="pp4-foot">
        Дані з журналу користувача. Минулі результати не гарантують майбутніх.
        MatchIQ — інструмент обліку, не букмекер: не приймає ставки. 21+ ·
        Відповідальна гра: ліміти в Профілі.
      </footer>
    </div>
  );
}
