// Порожня «Аналітика» на телефоні — AnMobileEmpty / AnMobileEmptyOdds / AnMobileEmptyPeriods.
import { Link } from "react-router-dom";
import {
  BUCKETS,
  bucketLabel,
  daysIn,
  rangeText,
  type Range,
} from "./analyticsV4Model";

type Tab = "profit" | "odds" | "periods";

const Ex = ({
  cls,
  title,
  children,
}: {
  cls?: string;
  title: string;
  children: React.ReactNode;
}) => (
  <div className={`mq4a-xcard${cls ? ` ${cls}` : ""}`}>
    <span className="mq4a-row">
      <span className="mq4a-xcard-t">{title}</span>
      <i>приклад</i>
    </span>
    {children}
  </div>
);

function ProfitArt() {
  return (
    <div className="mq4a-eart is-profit" aria-hidden="true">
      <div className="mq4a-eart-in">
        <svg width="420" height="300" viewBox="0 0 420 300">
          <defs>
            <linearGradient id="mq4a-ang" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3ddc84" stopOpacity=".45" />
              <stop offset="1" stopColor="#3ddc84" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="mq4a-anr" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#3a6cf0" stopOpacity=".3" />
              <stop offset="1" stopColor="#3a6cf0" stopOpacity="0" />
            </radialGradient>
            <pattern
              id="mq4a-anw"
              width="7"
              height="7"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(25)"
            >
              <rect width="7" height="7" fill="#3ddc84" />
              <rect width="3" height="7" fill="#2fc070" />
            </pattern>
            <pattern
              id="mq4a-anl"
              width="7"
              height="7"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(25)"
            >
              <rect width="7" height="7" fill="#ff8a7a" />
              <rect width="3" height="7" fill="#ec6f5e" />
            </pattern>
          </defs>
          <ellipse cx="210" cy="130" rx="210" ry="120" fill="url(#mq4a-anr)" />
          <path d="M20 60 H400 M20 110 H400 M20 160 H400" stroke="#ffffff10" />
          <path
            className="mq4a-an-area"
            d="M20 170 C 50 160, 70 150, 96 152 S 140 120, 168 108 S 200 132, 226 140 S 270 96, 300 78 S 350 50, 400 36 V 200 H 20 Z"
            fill="url(#mq4a-ang)"
          />
          <path
            className="mq4a-an-line"
            d="M20 170 C 50 160, 70 150, 96 152 S 140 120, 168 108 S 200 132, 226 140 S 270 96, 300 78 S 350 50, 400 36"
            fill="none"
            stroke="#3ddc84"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M168 108 V 140"
            stroke="#ff8a7a"
            strokeWidth="2"
            strokeDasharray="3 4"
          />
          {[
            [96, 152, "#3ddc84", 0.53],
            [168, 108, "#3ddc84", 0.71],
            [226, 140, "#ff8a7a", 0.89],
            [300, 78, "#3ddc84", 1.07],
          ].map(([x, y, c, d]) => (
            <circle
              key={x}
              className="mq4a-an-dot"
              style={{ animationDelay: `${d}s` }}
              cx={x}
              cy={y}
              r="6"
              fill={c as string}
              stroke="#191e2a"
              strokeWidth="3"
            />
          ))}
          <circle
            className="mq4a-an-dot"
            style={{ animationDelay: "1.25s" }}
            cx="400"
            cy="36"
            r="8"
            fill="#fff"
            stroke="#3ddc84"
            strokeWidth="4"
          />
          <path d="M20 200 H400" stroke="#ffffff26" />
          <rect
            className="mq4a-an-rb"
            style={{ animationDelay: "1.22s" }}
            x="34"
            y="208"
            width="34"
            height="26"
            rx="6"
            fill="url(#mq4a-anw)"
          />
          <rect
            className="mq4a-an-rb"
            style={{ animationDelay: "1.34s" }}
            x="96"
            y="208"
            width="34"
            height="44"
            rx="6"
            fill="url(#mq4a-anw)"
          />
          <rect
            className="mq4a-an-rb"
            style={{ animationDelay: "1.46s" }}
            x="158"
            y="208"
            width="34"
            height="20"
            rx="6"
            fill="url(#mq4a-anl)"
          />
        </svg>
        <span className="mq4a-an-tag is-dd" style={{ animationDelay: "1.4s" }}>
          просідання −6%
        </span>
        <span className="mq4a-an-tag is-pk" style={{ animationDelay: "1.6s" }}>
          пік 11 940 ₴
        </span>
        <span className="mq4a-an-m">
          <span>серп.</span>
          <span>верес.</span>
          <span>жовт.</span>
        </span>
        <Ex cls="is-bank" title="Банк">
          <b>11 778 ₴</b>
          <span className="mq4a-row">
            <em className="is-g">+160 ₴ за місяць</em>
            <em>ROI +11,4%</em>
          </span>
        </Ex>
      </div>
    </div>
  );
}

const ODDS_EX: [string, number, number, boolean][] = [
  ["1,30–1,60", 76, 69, true],
  ["1,60–1,90", 68, 57, true],
  ["1,90–2,30", 41, 48, false],
  ["2,30+", 30, 37, false],
];
function OddsArt() {
  return (
    <div className="mq4a-eart is-odds" aria-hidden="true">
      <span className="mq4a-an-tag is-leg" style={{ animationDelay: ".2s" }}>
        <i /> треба вигравати
      </span>
      <div className="mq4a-eq">
        {ODDS_EX.map(([l, wr, need, ok], i) => (
          <span key={l}>
            <span className="mq4a-eq-p">
              <i
                className={`mq4a-eq-b${ok ? "" : " is-r"}`}
                style={{
                  height: `${wr}%`,
                  animationDelay: `${0.3 + i * 0.12}s`,
                }}
              />
              <i className="mq4a-eq-n" style={{ bottom: `${need}%` }} />
            </span>
            <b>{l}</b>
            <em className={ok ? "is-g" : "is-r"}>
              {wr}% / {need}%
            </em>
          </span>
        ))}
      </div>
      <Ex cls="is-odds" title="Найкраще">
        <b>1,60–1,90</b>
        <em className="is-g">вінрейт 68% · треба 57%</em>
      </Ex>
    </div>
  );
}

function PeriodsArt() {
  return (
    <div className="mq4a-eart is-per" aria-hidden="true">
      <span className="mq4a-eart-leg">
        <span className="mq4a-an-tag" style={{ animationDelay: ".1s" }}>
          <i className="is-a" />
          Жовтень
        </span>
        <span className="mq4a-an-tag is-mut" style={{ animationDelay: ".2s" }}>
          <i className="is-b" />
          Вересень
        </span>
      </span>
      <svg viewBox="0 0 320 150" width="100%" height="150">
        <path d="M0 30 H320 M0 75 H320 M0 120 H320" stroke="#ffffff10" />
        <path
          className="mq4a-an-area"
          d="M4 128 C 50 120, 80 112, 120 104 S 200 92, 240 84 S 290 78, 314 74"
          fill="none"
          stroke="#8f95a3"
          strokeWidth="2.5"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />
        <path
          className="mq4a-an-line"
          d="M4 128 C 40 118, 70 100, 110 92 S 180 60, 230 46 S 290 28, 314 22"
          fill="none"
          stroke="#3ddc84"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle
          className="mq4a-an-dot"
          style={{ animationDelay: "1.4s" }}
          cx="314"
          cy="22"
          r="7"
          fill="#fff"
          stroke="#3ddc84"
          strokeWidth="4"
        />
        <circle
          className="mq4a-an-dot"
          style={{ animationDelay: "1.5s" }}
          cx="314"
          cy="74"
          r="5"
          fill="#191e2a"
          stroke="#8f95a3"
          strokeWidth="3"
        />
        <path d="M314 30 V 66" stroke="#3ddc84" strokeWidth="2" />
      </svg>
      <span
        className="mq4a-an-tag is-pk is-d"
        style={{ animationDelay: "1.6s" }}
      >
        +650 ₴
      </span>
      <Ex cls="is-per" title="Жовтень проти вересня">
        <span className="mq4a-row">
          <b className="is-g">+650 ₴</b>
          <b className="is-s">
            +1,5 п.п. <small>ROI</small>
          </b>
        </span>
      </Ex>
    </div>
  );
}

export function EmptyHeroPhone({
  tab,
  onAdd,
}: {
  tab: Tab;
  onAdd: () => void;
}) {
  const [title, text] =
    tab === "odds"
      ? [
          "Тут буде видно, на яких коефіцієнтах ви в плюсі",
          "Що вищий коефіцієнт, то рідше треба вигравати. MatchIQ порівняє ваш вінрейт із потрібним у кожному діапазоні — після 10 розрахованих записів.",
        ]
      : tab === "periods"
        ? [
            "Тут ви порівняєте будь-які два періоди",
            "Цей місяць проти минулого, тиждень проти тижня — прибуток, ROI і вінрейт поруч. Потрібні розраховані записи в обох періодах.",
          ]
        : [
            "Тут буде видно, як змінюється ваш банк",
            "Кожен розрахований запис додає виграш або віднімає ставку. З них складаються банк, прибуток за місяцями й ROI — перші висновки після 10 записів.",
          ];
  return (
    <section className="mq4t-card mq4a-mhero" aria-label="Поки немає даних">
      <span className="mq4a-lab">Поки немає даних</span>
      <b className="mq4a-mhero-h">{title}</b>
      <span className="mq4a-mut">{text}</span>
      {tab === "odds" ? (
        <OddsArt />
      ) : tab === "periods" ? (
        <PeriodsArt />
      ) : (
        <ProfitArt />
      )}
      <button
        type="button"
        className="mq4p-btn is-green mq4a-mhero-add"
        onClick={onAdd}
      >
        + Додати запис
      </button>
      <Link className="mq4a-mhero-bk" to="/app/profile?tab=backup">
        або відновити з бекапу
      </Link>
    </section>
  );
}

export function EmptyBoardPhone({
  tab,
  pair,
  onPick,
}: {
  tab: Tab;
  pair: [Range, Range];
  onPick: () => void;
}) {
  if (tab === "odds") {
    const need = BUCKETS.map(([a, z]) => {
      const mid = z === Infinity ? a + 0.5 : ((a || 1.2) + z) / 2;
      return { l: bucketLabel([a, z]), n: Math.round(100 / mid) };
    });
    return (
      <section className="mq4a-mboard" aria-label="Скільки треба вигравати">
        <span className="mq4a-mboard-h">
          <b>Скільки треба вигравати</b>
          <span className="mq4a-mut">
            Це видно вже зараз: зелена риска — мінімальний вінрейт, щоб не бути
            в мінусі. Ваш вінрейт з’явиться після перших розрахованих ставок.
          </span>
        </span>
        {need.map((x) => (
          <span key={x.l} className="mq4a-need-r">
            <b>{x.l}</b>
            <span className="mq4a-need-t">
              <i style={{ left: `${x.n}%` }} />
            </span>
            <span>
              треба <b>{x.n}%</b>
            </span>
          </span>
        ))}
        <span className="mq4a-mboard-n">
          Порада: що вищий коефіцієнт, то важливіше стежити за розміром ставки —
          вигравати доведеться рідко.
        </span>
      </section>
    );
  }
  if (tab === "periods") {
    const d = (r: Range) => {
      const n = daysIn(r);
      return `${n} ${n % 10 === 1 && n % 100 !== 11 ? "день" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "дні" : "днів"}`;
    };
    return (
      <section className="mq4a-mboard" aria-label="Порівняння періодів">
        <div className="mq4a-mpp">
          {pair.map((r, i) => (
            <button
              key={i}
              type="button"
              className={i === 0 ? "is-a" : ""}
              onClick={onPick}
            >
              <span>
                <i className={i ? "is-dash" : ""} aria-hidden="true" />
                Період {i + 1}
              </span>
              <b>{rangeText(r)}</b>
              <span>{d(r)}</span>
            </button>
          ))}
        </div>
        <button type="button" className="mq4a-mpp-go" onClick={onPick}>
          ⇄ Змінити періоди
        </button>
        <div className="mq4a-mpp-tiles">
          {["Чистий результат", "ROI", "Вінрейт", "Розраховано"].map((l) => (
            <span key={l}>
              <span>{l}</span>
              <b>—</b>
              <i />
              <i />
            </span>
          ))}
        </div>
        <span className="mq4a-mboard-n">
          Цифри й графік динаміки з’являться, щойно в обох періодах будуть
          розраховані записи.
        </span>
      </section>
    );
  }
  const cards: [string, string, React.ReactNode][] = [
    [
      "Прибуток",
      "Банк у часі, прибуток за місяцями і зв’язок коефіцієнта з результатом.",
      <span className="mq4a-soonx">
        <span className="mq4a-row">
          <span>Прибуток за місяцями</span>
          <b>Жовт. +1 790 ₴</b>
        </span>
        <span className="mq4a-soonx-bars">
          {[45, 20, 70, 38, 60, 100, 30].map((h, i) => (
            <i
              key={i}
              className={i === 1 ? "is-r" : ""}
              style={{ height: `${h}%`, animationDelay: `${0.5 + i * 0.06}s` }}
            />
          ))}
        </span>
      </span>,
    ],
    [
      "Коефіцієнти",
      "Вінрейт у кожному діапазоні проти беззбитковості — на яких коефіцієнтах ви в плюсі.",
      <span className="mq4a-soonx">
        <span className="mq4a-row">
          <span>Вінрейт за коефіцієнтами</span>
          <b>1,60–1,80 — найкраще</b>
        </span>
        {[
          [86, "#171a21"],
          [66, "#3fbf6f"],
          [33, "#e5533f"],
        ].map(([w, c], i) => (
          <span key={i} className="mq4a-soonx-h">
            <i style={{ width: `${w}%`, background: c as string }} />
          </span>
        ))}
      </span>,
    ],
    [
      "Періоди",
      "Будь-які два проміжки поруч: прибуток, ROI, вінрейт і динаміка день за днем.",
      <span className="mq4a-soonx is-row">
        <span>Жовтень проти вересня</span>
        <b>+650 ₴ · ROI +1,5 в.п.</b>
      </span>,
    ],
  ];
  return (
    <section className="mq4a-mboard" aria-label="Що з’явиться в аналітиці">
      <span className="mq4a-mboard-h">
        <b>Що з’явиться в аналітиці</b>
        <span className="mq4a-mut">
          Три розділи — відкриються, щойно буде з чого рахувати
        </span>
      </span>
      {cards.map(([h, t, ex]) => (
        <div key={h} className="mq4a-mcard">
          <span className="mq4a-row">
            <b>{h}</b>
            <span className="mq4a-chip is-sm">після 10 записів</span>
          </span>
          <span className="mq4a-mut">{t}</span>
          {ex}
        </div>
      ))}
    </section>
  );
}
