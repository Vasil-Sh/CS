// «Коефіцієнти» — AnOdds / AnMobileOdds / AnEmptyOdds.
import { Link } from "react-router-dom";
import type { Bet } from "@/types/betting";
import { money } from "@/components/journal/v4/journalV4Model";
import {
  buckets,
  oddsInsights,
  pct,
  stW,
  type Bucket,
  type Cur,
} from "./analyticsV4Model";

const Arrow = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M7 17 17 7M9 7h8v8"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Web: hatched bars (win share), dashed step line (needed), cap or gap. */
function OddsChart({ bs, empty }: { bs: Bucket[]; empty?: boolean }) {
  const H = 250;
  const y = (v: number) => H - (Math.min(100, Math.max(0, v)) / 100) * H;
  return (
    <div className="mq4a-oc">
      <div className="mq4a-oc-plot" style={{ height: H }}>
        {[100, 75, 50, 25, 0].map((v) => (
          <span key={v} className="mq4a-oc-g" style={{ top: y(v) }}>
            <i>{v}%</i>
          </span>
        ))}
        <div className="mq4a-oc-cols">
          {bs.map((b, i) => {
            const wr = b.winrate ?? 0;
            const next = bs[i + 1];
            const low = Math.min(wr, b.need);
            return (
              <div key={b.key} className="mq4a-oc-col">
                <span
                  className="mq4a-oc-need"
                  style={{ top: y(b.need) }}
                  aria-hidden="true"
                />
                {next && (
                  <span
                    className="mq4a-oc-step"
                    style={{
                      top: Math.min(y(b.need), y(next.need)),
                      height: Math.abs(y(b.need) - y(next.need)),
                    }}
                    aria-hidden="true"
                  />
                )}
                {empty ? (
                  <>
                    <span className="mq4a-oc-nl">{Math.round(b.need)}%</span>
                    <span
                      className="mq4a-oc-bar is-ghost"
                      style={{ height: 4 }}
                    />
                  </>
                ) : b.n === 0 ? null : b.few ? (
                  <>
                    <span
                      className="mq4a-oc-bar is-few"
                      style={{ height: H - y(wr) }}
                    />
                    <span
                      className="mq4a-oc-tag is-few"
                      style={{ top: y(Math.max(wr, b.need)) - 34 }}
                    >
                      мало даних
                    </span>
                  </>
                ) : (
                  <>
                    <span
                      className="mq4a-oc-bar"
                      style={{ height: H - y(low) }}
                    />
                    {wr >= b.need ? (
                      <span
                        className="mq4a-oc-cap"
                        style={{ top: y(wr), height: y(b.need) - y(wr) + 2 }}
                      />
                    ) : (
                      <span
                        className="mq4a-oc-gap"
                        style={{ top: y(b.need), height: y(wr) - y(b.need) }}
                      />
                    )}
                    <span
                      className={`mq4a-oc-tag${wr >= b.need ? "" : " is-r"}`}
                      style={{ top: y(Math.max(wr, b.need)) - 34 }}
                    >
                      {wr >= b.need ? "запас" : "бракує"}{" "}
                      {Math.round(Math.abs(wr - b.need))}%
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function OddsTab({
  list,
  cur,
  phone,
  empty,
}: {
  list: Bet[];
  cur: Cur;
  phone?: boolean;
  empty?: boolean;
}) {
  const bs = buckets(list);
  const ins = oddsInsights(bs);
  const insights = !empty && (ins.best || ins.worst) && (
    <div className="mq4a-ins">
      {ins.best && (
        <p className="mq4a-ins-c is-g">
          <span className="mq4a-ins-i">
            <Arrow />
          </span>
          <span>
            <b>{ins.best.label} — ваш найкращий діапазон:</b>{" "}
            {money(ins.best.profit, cur, true)} і виграєте на{" "}
            {Math.round(ins.best.margin ?? 0)}% більше, ніж треба.
          </span>
        </p>
      )}
      {ins.worst && (
        <p className="mq4a-ins-c is-r">
          <span className="mq4a-ins-i">!</span>
          <span>
            <b>Від {ins.worst.from.toFixed(2).replace(".", ",")} — у мінусі:</b>{" "}
            {money(ins.worst.profit, cur, true)} за {ins.worst.n}{" "}
            {stW(ins.worst.n)}. Можна обмежити коефіцієнт у{" "}
            <Link to="/app/strategy" className="mq4a-lnk">
              стратегії
            </Link>
            .
          </span>
        </p>
      )}
    </div>
  );

  if (phone)
    return (
      <>
        <section
          className="mq4a-wc mq4a-om"
          aria-label="Вінрейт за коефіцієнтами"
        >
          <h3>Вінрейт за коефіцієнтами</h3>
          <span className="mq4a-mut">
            Смужка — ваш вінрейт, зелена риска — скільки треба, щоб не бути в
            мінусі. Що вищий коефіцієнт, то рідше треба вигравати.
          </span>
          <div className="mq4a-om-list">
            {bs.map((b) => {
              const bad = !b.few && b.margin != null && b.margin < 0;
              return (
                <span key={b.key} className="mq4a-om-r">
                  <span>
                    <b>{b.label}</b>
                    <span className="mq4a-mut">
                      {b.n} ст.{b.few && b.n > 0 ? " · мало" : ""}
                    </span>
                  </span>
                  <span
                    className={`mq4a-om-t${b.n === 0 ? " is-none" : ""}`}
                    aria-hidden="true"
                  >
                    {b.n > 0 && (
                      <i
                        className={b.few ? "is-few" : bad ? "is-r" : ""}
                        style={{ width: `${b.winrate ?? 0}%` }}
                      />
                    )}
                    <em style={{ left: `${Math.min(98, b.need)}%` }} />
                  </span>
                  <b
                    className={
                      b.n === 0 ? "is-m" : b.few ? "is-m" : bad ? "is-r" : ""
                    }
                  >
                    {b.n ? pct(b.winrate) : "—"}
                  </b>
                </span>
              );
            })}
          </div>
        </section>
        {insights}
      </>
    );

  return (
    <>
      <section
        className="mq4a-wc mq4a-odds"
        aria-label={
          empty
            ? "Скільки треба вигравати на кожному коефіцієнті"
            : "Чи вистачає ваших виграшів на кожному коефіцієнті"
        }
      >
        <span className="mq4a-wc-h">
          <span>
            <h3>
              {empty
                ? "Скільки треба вигравати на кожному коефіцієнті"
                : "Чи вистачає ваших виграшів на кожному коефіцієнті"}
            </h3>
            <span className="mq4a-mut">
              {empty
                ? "Це видно вже зараз: пунктир — мінімальний вінрейт, щоб не бути в мінусі. Ваші стовпчики з’являться після перших розрахованих ставок."
                : "Що вищий коефіцієнт, то рідше треба вигравати. Важливо не скільки ви виграєте, а чи це більше за потрібне."}
            </span>
          </span>
        </span>
        {!empty && (
          <span className="mq4a-oleg">
            <span>
              <i className="is-hatch" /> стовпчик — ваш вінрейт
            </span>
            <span>
              <i className="is-dash" /> пунктир — скільки треба, щоб вийти в
              нуль
            </span>
            <span>
              <i className="is-g" /> запас
            </span>
            <span>
              <i className="is-gap" /> бракує
            </span>
          </span>
        )}
        <OddsChart bs={bs} empty={empty} />
        <div className="mq4a-oc-labels">
          {bs.map((b) => (
            <span key={b.key}>
              <b>коеф. {b.label}</b>
              {empty ? (
                <span className="mq4a-mut">треба {Math.round(b.need)}%</span>
              ) : (
                <>
                  <span>
                    {b.n ? (
                      <>
                        виграли <b>{pct(b.winrate)}</b> · треба{" "}
                        {Math.round(b.need)}%
                      </>
                    ) : (
                      `треба ${Math.round(b.need)}%`
                    )}
                  </span>
                  <span className="mq4a-mut">
                    {b.n} {stW(b.n)}
                  </span>
                  {b.n === 0 ? null : b.few ? (
                    <>
                      <span className="mq4a-mut is-b">рано судити</span>
                      <b className={b.profit < 0 ? "is-r" : "is-g"}>
                        {money(b.profit, cur, true)}
                      </b>
                    </>
                  ) : (
                    <>
                      <em className={b.profit < 0 ? "is-r" : "is-g"}>
                        {b.profit < 0 ? "× у мінусі" : "✓ у плюсі"}
                      </em>
                      <b className={b.profit < 0 ? "is-r" : "is-g"}>
                        {money(b.profit, cur, true)}
                      </b>
                    </>
                  )}
                </>
              )}
            </span>
          ))}
        </div>
      </section>
      {insights}
    </>
  );
}
