// Картка підписки — макети «Профіль v4 · Main» (веб) і PdMobileFull (телефон).
const MANAGER = "https://t.me/cs2beet";
const PRICE = { basic: 300, pro: 600 } as const;
const DAY = 86_400_000;

interface Sub {
  username?: string;
  plan: "trial" | "basic" | "pro" | null;
  trialEndDate: string | null;
  startDate: string | null;
  endDate: string | null;
}

function readSub(username: string): Sub | null {
  try {
    const raw = localStorage.getItem("subscription");
    const s = raw ? (JSON.parse(raw) as Sub) : null;
    if (!s || !s.plan) return null;
    if (s.username && s.username.toLowerCase() !== username.toLowerCase())
      return null;
    return s;
  } catch {
    return null;
  }
}

const dayStart = (iso: string) => {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return Number.isFinite(d.getTime()) ? d : null;
};
const longDate = (d: Date) =>
  d.toLocaleDateString("uk-UA", { day: "numeric", month: "long" });
const shortDate = (d: Date) =>
  d.toLocaleDateString("uk-UA", { day: "numeric", month: "short" });
const daysWord = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? "день"
    : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)
      ? "дні"
      : "днів";

export default function SubscriptionCard({
  username,
  isPhone,
}: {
  username: string;
  isPhone: boolean;
}) {
  const sub = readSub(username);
  if (!sub) return null;
  // Власник/адмін керує підписками в адмінці
  if (localStorage.getItem("userRole") === "admin") return null;
  const trial = sub.plan === "trial";
  const end = dayStart((trial ? sub.trialEndDate : sub.endDate) || "");
  if (!end) return null;
  const start = dayStart(sub.startDate || "");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const left = Math.max(0, Math.round((end.getTime() - today.getTime()) / DAY));
  const total = Math.max(
    1,
    start
      ? Math.round((end.getTime() - start.getTime()) / DAY)
      : trial
        ? 7
        : 30,
  );
  const share = Math.min(1, left / total);
  const ended = left === 0;
  const tone = ended ? "is-red" : left <= 2 ? "is-yellow" : "is-green";
  const planName = sub.plan === "pro" ? "Pro" : "Базова";
  const badge = sub.plan === "pro" ? "PRO" : "БАЗОВА";
  const showChoose = trial || left <= 7;
  const choose = (
    <a
      href={MANAGER}
      target="_blank"
      rel="noreferrer"
      className={`mq4p-btn is-green mq4sub-go${ended ? " is-pulse" : ""}`}
    >
      {trial ? "Обрати план" : "Продовжити"}
    </a>
  );

  if (isPhone)
    return (
      <section className={`mq4m-card mq4sub ${tone}`} aria-label="Підписка">
        <span className="mq4sub-row">
          <span className="mq4sub-num">{left}</span>
          <span className="mq4sub-t">
            <b>
              <i
                className={`mq4sub-badge${sub.plan === "pro" ? " is-pro" : ""}`}
              >
                {badge}
              </i>
              {trial && (
                <i className={`mq4sub-badge ${ended ? "is-end" : "is-trial"}`}>
                  {ended ? "ЗАКІНЧИЛАСЬ" : "ПРОБНИЙ"}
                </i>
              )}
            </b>
            <span className="mq4p-k">
              {ended
                ? "лише перегляд — оберіть план"
                : `залишилось ${left} ${daysWord(left)}${trial ? ` із ${total}` : ""} · до ${shortDate(end)}`}
            </span>
          </span>
          {showChoose && choose}
        </span>
        <span className="mq4sub-track">
          <i style={{ width: `${share * 100}%` }} />
        </span>
        <span className="mq4p-k">
          Базова {PRICE.basic} ₴/міс · Pro {PRICE.pro} ₴/міс · оплата — через
          менеджера в Telegram
        </span>
      </section>
    );

  return (
    <section
      className={`mq4p-card mq4sub is-web ${tone}`}
      aria-label="Підписка"
    >
      <span className="mq4sub-row">
        <span className="mq4sub-num">{left}</span>
        <span className="mq4sub-t">
          <span className="mq4sub-h">
            <b>
              {planName}
              {trial ? " · пробний період" : ""}
            </b>
            <i className="mq4sub-gk">
              {ended
                ? "закінчився"
                : `${left} ${daysWord(left)}${trial ? ` із ${total}` : ""}`}
            </i>
          </span>
          <span className="mq4p-k">
            до {longDate(end)}
            {trial ? ` · далі ${PRICE.basic} ₴ / міс` : ""}
          </span>
        </span>
      </span>
      <span className="mq4sub-mid">
        <span className="mq4sub-track">
          <i style={{ width: `${share * 100}%` }} />
        </span>
        <span className="mq4p-k">
          {trial
            ? "Після пробного — лише перегляд, доки не оберете план. Оплата — через менеджера в Telegram."
            : "Оплата — через менеджера в Telegram, без автосписань."}
        </span>
      </span>
      {showChoose && <span className="mq4sub-act">{choose}</span>}
    </section>
  );
}
