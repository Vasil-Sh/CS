// Профіль v4 — новий користувач: перші кроки (макети PdEmpty і PdMobileEmpty)
import { ProfileIcon } from "./profileIcons";
import { useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import type { Lang } from "@/lib/i18n";
import { formatNumber, money, type ProfilePrefs } from "./profileV4Model";
import { TIMEZONES } from "./ProfileV4Sheets";

export const RECOMMENDED = { maxStake: 5, dailyLoss: 600, stakePercent: 2 };

interface Props {
  isPhone: boolean;
  username: string;
  bankSet: number | null;
  prefs: ProfilePrefs;
  setPrefs: (p: Partial<ProfilePrefs>) => void;
  maxStakePercent: number;
  onMaxStake: (v: number) => void;
  onSaveBank: (amount: number, currency: "UAH" | "USD") => Promise<void>;
  publicUrl: string;
  language: Lang;
  onLanguageChange: (l: Lang) => void;
  exchangeRate: number;
  onExchangeRateChange: (v: number) => void;
  onFetchRate: () => void;
  isFetchingRate: boolean;
  onImport: (file: File) => void;
  /** Екран «Бекап» (Мобільна · бекап / Профіль v4 · екран «Бекап»). */
  onOpenBackups?: () => void;
  onDelete: () => void;
}

function Step(p: {
  n: number;
  done: boolean;
  active?: boolean;
  title: string;
  sub: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      className={`mq4e-step${p.active ? " is-active" : ""}${p.done ? " is-done" : ""}`}
    >
      <span className="mq4e-num" aria-hidden="true">
        {p.done ? "✓" : p.n}
      </span>
      <span className="mq4e-step-text">
        <b>{p.title}</b>
        <span className="mq4p-k">{p.sub}</span>
      </span>
      {p.action && <span className="mq4e-step-act">{p.action}</span>}
      {p.children && <div className="mq4e-step-body">{p.children}</div>}
    </div>
  );
}

export default function ProfileV4Start(p: Props) {
  const navigate = useNavigate();
  const [raw, setRaw] = useState("10 000");
  const [cur, setCur] = useState<"UAH" | "USD">("UAH");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [rateDraft, setRateDraft] = useState<string | null>(null);
  const [limitsOpen, setLimitsOpen] = useState(false);
  const [bankEdit, setBankEdit] = useState(false);
  const [limitsEdit, setLimitsEdit] = useState(false);
  const [stakeDraft, setStakeDraft] = useState("");
  const [lossDraft, setLossDraft] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const limitsDone = !!p.prefs.dailyLossLimit;
  const done = [p.bankSet != null, limitsDone, false];
  const count = done.filter(Boolean).length;
  const active =
    p.bankSet == null || bankEdit ? 1 : !limitsDone || limitsEdit ? 2 : 3;
  const openLimitsEditor = () => {
    setStakeDraft(
      String(limitsDone ? p.maxStakePercent : RECOMMENDED.maxStake),
    );
    setLossDraft(String(p.prefs.dailyLossLimit || RECOMMENDED.dailyLoss));
    setLimitsEdit(true);
  };
  const saveLimits = () => {
    const stake = Math.round(Number(stakeDraft.replace(",", ".")));
    const loss = Math.round(
      Number(lossDraft.replace(/\s/g, "").replace(",", ".")),
    );
    if (!(stake >= 1 && stake <= 100) || !(loss > 0)) {
      toast.error("Перевірте значення: ставка 1–100%, ліміт більше 0");
      return;
    }
    p.onMaxStake(stake);
    p.setPrefs({ dailyLossLimit: loss });
    setLimitsEdit(false);
    setLimitsOpen(false);
    toast.success("Ліміти збережено");
  };
  const edit = (label: string, onClick: () => void) => (
    <button
      type="button"
      className="mq4e-edit"
      aria-label={label}
      title="Змінити"
      onClick={onClick}
    >
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
      </svg>
    </button>
  );

  const saveBank = async () => {
    const amount = Math.round(Number(raw.replace(/\s/g, "").replace(",", ".")));
    if (!Number.isFinite(amount) || amount <= 0) {
      setError(true);
      return;
    }
    setError(false);
    setSaving(true);
    try {
      await p.onSaveBank(amount, cur);
      setBankEdit(false);
      toast.success(`Стартовий банк ${money(amount, cur)} збережено`);
    } finally {
      setSaving(false);
    }
  };
  const acceptLimits = () => {
    p.onMaxStake(RECOMMENDED.maxStake);
    p.setPrefs({
      dailyLossLimit: RECOMMENDED.dailyLoss,
      stakeMode: "percent",
      stakePercent: RECOMMENDED.stakePercent,
    });
    toast.success("Рекомендовані ліміти увімкнено");
  };

  const bankForm = (
    <div className="mq4e-bank">
      <input
        className={`mq4e-amount${error ? " is-error" : ""}`}
        inputMode="numeric"
        aria-label="Стартовий банк"
        value={raw}
        onChange={(e) => setRaw(e.target.value.replace(/[^\d\s,.]/g, ""))}
        onKeyDown={(e) => e.key === "Enter" && saveBank()}
      />
      <div
        className="mq4p-seg mq4e-cur"
        role="radiogroup"
        aria-label="Валюта банку"
      >
        {(
          [
            ["₴", "UAH"],
            ["$", "USD"],
          ] as const
        ).map(([l, v]) => (
          <button
            type="button"
            role="radio"
            aria-checked={cur === v}
            key={v}
            className={cur === v ? "is-on" : ""}
            onClick={() => setCur(v)}
          >
            {l}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="mq4p-btn is-green mq4e-save"
        onClick={saveBank}
        disabled={saving}
      >
        {saving ? "Зберігаємо…" : "Зберегти"}
      </button>
    </div>
  );

  const dashes = (
    <span className="mq4e-dashes" aria-hidden="true">
      {done.map((d, i) => (
        <i
          key={i}
          className={d ? "is-done" : i + 1 === active ? "is-on" : ""}
        />
      ))}
    </span>
  );

  const steps = (
    <section className="mq4p-card mq4e-steps" aria-label="Перші кроки">
      <div className="mq4e-steps-head">
        <span>
          <span className="mq4p-k">Перші кроки</span>
          <h2>
            {p.isPhone
              ? "Налаштуйте профіль"
              : "Налаштуйте профіль за 2 хвилини"}
          </h2>
        </span>
        {p.isPhone ? (
          <span className="mq4p-k mq4e-count">
            <b>{count} з 3</b>
          </span>
        ) : (
          <span className="mq4e-progress">
            <span className="mq4p-k">
              <b>{count} з 3</b> готово
            </span>
            {dashes}
          </span>
        )}
      </div>
      {p.isPhone && dashes}

      <Step
        n={1}
        active={active === 1}
        done={done[0] && !bankEdit}
        title="Стартовий банк"
        sub={
          p.bankSet != null && !bankEdit
            ? `${money(p.bankSet)} · точка відліку для ROI`
            : p.isPhone
              ? "без нього не порахувати ROI"
              : "без нього не порахувати ROI і ліміти"
        }
        action={
          p.bankSet != null &&
          !bankEdit &&
          edit("Змінити стартовий банк", () => {
            setRaw(formatNumber(p.bankSet || 0));
            setBankEdit(true);
          })
        }
      >
        {(p.bankSet == null || bankEdit) && (
          <>
            {bankForm}
            <p className="mq4p-k">
              {p.isPhone
                ? "Скільки зараз на рахунку в букмекера. Гроші не проходять через MatchIQ — це точка відліку для ROI."
                : "Скільки зараз на вашому рахунку в букмекера. Гроші не проходять через MatchIQ — це лише точка відліку для ROI. Є рахунок і в доларах? Додасте потім."}
            </p>
            {bankEdit && (
              <button
                type="button"
                className="mq4e-link"
                onClick={() => setBankEdit(false)}
              >
                Скасувати
              </button>
            )}
          </>
        )}
      </Step>
      <Step
        n={2}
        active={active === 2}
        done={limitsDone && !limitsEdit}
        title={p.isPhone ? "Ліміти" : "Ліміти й дисципліна"}
        sub={
          limitsDone && !limitsEdit
            ? `ставка до ${p.maxStakePercent}% · програш до ${money(p.prefs.dailyLossLimit || 0)} на день`
            : `рекомендовано: ${p.isPhone ? "5% · 600 ₴/день · пауза після 3" : "ставка до 5% банку · програш до 600 ₴ на день · пауза після 3 програшів"}`
        }
        action={
          limitsEdit ? null : limitsDone ? (
            edit("Змінити ліміти", openLimitsEditor)
          ) : p.isPhone ? (
            <button
              type="button"
              className={`mq4e-chev${limitsOpen ? " is-open" : ""}`}
              aria-label="Ліміти: показати рекомендовані"
              aria-expanded={limitsOpen}
              onClick={() => setLimitsOpen((v) => !v)}
            >
              ›
            </button>
          ) : (
            <>
              <button
                type="button"
                className="mq4p-btn is-outline"
                onClick={acceptLimits}
              >
                Прийняти рекомендовані
              </button>
              <button
                type="button"
                className="mq4e-link"
                onClick={openLimitsEditor}
              >
                Змінити
              </button>
            </>
          )
        }
      >
        {limitsEdit ? (
          <>
            <div className="mq4e-fields">
              <label className="mq4p-field">
                <span>Макс. ставка, % банку</span>
                <input
                  inputMode="numeric"
                  value={stakeDraft}
                  onChange={(e) => setStakeDraft(e.target.value)}
                />
              </label>
              <label className="mq4p-field">
                <span>Ліміт програшу на день, ₴</span>
                <input
                  inputMode="numeric"
                  value={lossDraft}
                  onChange={(e) => setLossDraft(e.target.value)}
                />
              </label>
            </div>
            <div className="mq4e-actions">
              <button
                type="button"
                className="mq4p-btn is-green mq4e-save"
                onClick={saveLimits}
              >
                Зберегти
              </button>
              <button
                type="button"
                className="mq4e-link"
                onClick={() => setLimitsEdit(false)}
              >
                Скасувати
              </button>
            </div>
          </>
        ) : (
          p.isPhone &&
          limitsOpen &&
          !limitsDone && (
            <>
              <div className="mq4e-rec">
                <span>
                  Макс. ставка <b>5% банку</b>
                </span>
                <span>
                  Ліміт програшу <b>600 ₴ / день</b>
                </span>
                <span>
                  Сума за замовчуванням <b>2% банку</b>
                </span>
              </div>
              <div className="mq4e-actions">
                <button
                  type="button"
                  className="mq4p-btn is-green mq4e-save"
                  onClick={() => {
                    acceptLimits();
                    setLimitsOpen(false);
                  }}
                >
                  Прийняти рекомендовані
                </button>
                <button
                  type="button"
                  className="mq4e-link"
                  onClick={openLimitsEditor}
                >
                  Змінити значення
                </button>
              </div>
            </>
          )
        )}
      </Step>
      <Step
        n={3}
        active={active === 3}
        done={false}
        title="Перший запис"
        sub={
          p.isPhone
            ? "з’являться підсумок і форма"
            : "після нього з’являться підсумок, дисципліна й форма"
        }
        action={
          p.isPhone ? (
            <Link
              to="/app/my-bets"
              className="mq4e-chev"
              aria-label="Додати перший запис"
            >
              ›
            </Link>
          ) : (
            <button
              type="button"
              className="mq4p-btn is-outline"
              onClick={() => navigate("/app/my-bets")}
            >
              Додати запис →
            </button>
          )
        }
      />
    </section>
  );

  const pub = (
    <section
      id="public"
      className="mq4p-card mq4e-pub"
      aria-label="Публічний профіль"
    >
      <header className="mq4p-card-head">
        <span className="mq4p-ico" aria-hidden="true">
          <ProfileIcon name="eye" />
        </span>
        <h2>Публічний профіль</h2>
        <span className="mq4p-card-aside">
          {p.isPhone ? (
            <span className="mq4p-k">
              {p.prefs.publicProfile ? "увімкнено" : "вимкнено"}
            </span>
          ) : (
            <span className="mq4p-inline">
              <button
                type="button"
                role="switch"
                aria-checked={p.prefs.publicProfile}
                aria-label="Публічний профіль"
                className={`mq4p-switch${p.prefs.publicProfile ? " is-on" : ""}`}
                onClick={() =>
                  p.setPrefs({ publicProfile: !p.prefs.publicProfile })
                }
              >
                <i />
              </button>
              <b className="mq4p-k">
                {p.prefs.publicProfile ? "Публічний" : "Прихований"}
              </b>
            </span>
          )}
        </span>
      </header>
      {!p.isPhone && (
        <p className="mq4e-text">
          Сторінка з вашою статистикою за посиланням{" "}
          <b>{p.publicUrl.replace(/^https?:\/\//, "")}</b>. За замовчуванням
          вимкнена.
        </p>
      )}
      <p className={p.isPhone ? "mq4p-k" : "mq4p-foot-note"}>
        {!p.isPhone && <i className="mq4p-dot is-yellow" aria-hidden="true" />}
        <span>
          Радимо вмикати після{" "}
          {p.isPhone ? (
            "20 розрахованих записів"
          ) : (
            <b>20 розрахованих записів</b>
          )}{" "}
          — на меншій кількості{" "}
          {p.isPhone ? "статистика випадкова" : "вінрейт і ROI випадкові"}.
        </span>
      </p>
      {!p.isPhone && (
        <>
          <div className="mq4m-kv">
            <span className="mq4p-k">Показувати суми</span>
            <span className="mq4p-k">
              {p.prefs.publicShowAmounts ? "у гривнях" : "лише % і ROI"}
            </span>
          </div>
          <div className="mq4m-kv">
            <span className="mq4p-k">Очікувані записи</span>
            <span className="mq4p-k">
              {p.prefs.publicPendingAfterFinish ? "після завершення" : "одразу"}
            </span>
          </div>
          <Link
            to={`/user/${encodeURIComponent(p.username)}`}
            className="mq4p-more mq4e-bottom"
          >
            Подивитися приклад сторінки
          </Link>
        </>
      )}
    </section>
  );

  const restore = (
    <>
      <button
        type="button"
        className="mq4e-restore"
        onClick={() =>
          p.onOpenBackups ? p.onOpenBackups() : fileRef.current?.click()
        }
      >
        <span>
          <b>
            {p.isPhone
              ? "Вели журнал на іншому пристрої?"
              : "Вже вели журнал на іншому пристрої?"}
          </b>
          <span className="mq4p-k">
            {p.isPhone ? "Відновіть з бекапу" : "Відновіть з файлу бекапу"}
          </span>
        </span>
        <span aria-hidden="true">›</span>
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) p.onImport(f);
          e.target.value = "";
        }}
      />
    </>
  );

  if (p.isPhone)
    return (
      <div className="mq4p mq4m mq4e">
        <header className="mq4m-top">
          <span>
            <h1>Профіль</h1>
            <p>Вітаємо в MatchIQ</p>
          </span>
          <Link
            to={`/user/${encodeURIComponent(p.username)}`}
            className="mq4m-pub"
            aria-label="Публічна сторінка"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M7 17 17 7M8 7h9v9" />
            </svg>
          </Link>
        </header>
        {steps}
        {pub}
        <section className="mq4p-card" aria-label="Дані">
          <header className="mq4p-card-head">
            <span className="mq4p-ico" aria-hidden="true">
              <ProfileIcon name="db" />
            </span>
            <h2>Дані</h2>
          </header>
          {restore}
        </section>
        <div className="mq4m-legal">
          <span className="mq4m-21">21+</span>
          <span>
            Інструмент обліку, не букмекер — не приймає ставки й не зберігає
            кошти.
          </span>
          <button
            type="button"
            className="mq4m-legal-link"
            onClick={() => {
              if (!limitsDone) setLimitsOpen(true);
              else openLimitsEditor();
              document
                .querySelector(".mq4e-steps")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          >
            Ліміти →
          </button>
        </div>
      </div>
    );

  return (
    <div className="mq4p mq4e">
      <header className="mq4p-head">
        <span className="mq4p-head-text">
          <h1>Профіль</h1>
          <p>
            Вітаємо в MatchIQ. Кілька налаштувань — і застосунок почне рахувати
            за вас.
          </p>
        </span>
      </header>
      <div className="mq4p-grid mq4e-row1">
        {steps}
        {pub}
      </div>
      <div className="mq4p-grid mq4p-grid-2b">
        <section className="mq4p-card" aria-label="Банк і рух коштів">
          <header className="mq4p-card-head">
            <span className="mq4p-ico" aria-hidden="true">
              <ProfileIcon name="bank" />
            </span>
            <h2>Банк і рух коштів</h2>
            <span className="mq4p-card-aside">
              {p.bankSet == null && (
                <span className="mq4e-tag">після кроку 1</span>
              )}
            </span>
          </header>
          <p className="mq4e-text">
            Тут будуть банки в ₴ і $ та відмітки, коли ви клали чи знімали гроші
            в букмекера. Так банк збігатиметься з рахунком, а прибуток
            рахуватиметься лише зі ставок.
          </p>
          <div className="mq4e-rows">
            <div className="mq4m-kv">
              <span>Банк · гривні</span>
              <b>{p.bankSet != null ? money(p.bankSet) : "—"}</b>
            </div>
            <div className="mq4m-kv">
              <span>Банк · долари</span>
              <b>не додано</b>
            </div>
            <div className="mq4m-kv">
              <span>Історія руху</span>
              <b>порожньо</b>
            </div>
          </div>
        </section>
        <section className="mq4p-card" aria-label="Дисципліна і ліміти">
          <header className="mq4p-card-head">
            <span className="mq4p-ico" aria-hidden="true">
              <ProfileIcon name="shield" />
            </span>
            <h2>Дисципліна і ліміти</h2>
            <span className="mq4p-card-aside">
              {p.bankSet == null && (
                <span className="mq4e-tag">після кроку 1</span>
              )}
            </span>
          </header>
          <p className="mq4e-text">
            Ліміти рахуються від банку, тому запрацюють після кроку 1. Перевірки
            в «Додати запис» спиратимуться саме на них.
          </p>
          <div className="mq4e-rows">
            <div className="mq4m-kv">
              <span>Макс. ставка</span>
              <b>{p.maxStakePercent}% банку</b>
            </div>
            <div className="mq4m-kv">
              <span>Ліміт програшу · день</span>
              <b>{money(p.prefs.dailyLossLimit || RECOMMENDED.dailyLoss)}</b>
            </div>
            <div className="mq4m-kv">
              <span>Пауза після програшів поспіль</span>
              <b>3</b>
            </div>
            <div className="mq4m-kv">
              <span>Сума за замовчуванням</span>
              <b>{p.prefs.stakePercent}% банку</b>
            </div>
          </div>
        </section>
      </div>
      <div className="mq4p-grid mq4p-grid-2b">
        <section className="mq4p-card" aria-label="Налаштування">
          <header className="mq4p-card-head">
            <span className="mq4p-ico" aria-hidden="true">
              <ProfileIcon name="gear" />
            </span>
            <h2>Налаштування</h2>
            <span className="mq4p-card-aside">
              <span className="mq4p-k">
                <i className="mq4p-dot is-green" /> зберігається автоматично
              </span>
            </span>
          </header>
          <div className="mq4p-settings">
            <label className="mq4p-field">
              <span>Мова</span>
              <select
                aria-label="Мова"
                value={p.language}
                onChange={(e) => p.onLanguageChange(e.target.value as Lang)}
              >
                <option value="uk">Українська</option>
                <option value="en">English</option>
              </select>
              <span className="mq4p-k">інтерфейс і формат чисел</span>
            </label>
            <label className="mq4p-field">
              <span>Часовий пояс</span>
              <select
                aria-label="Часовий пояс"
                value={p.prefs.timezone}
                onChange={(e) => p.setPrefs({ timezone: e.target.value })}
              >
                {TIMEZONES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <span className="mq4p-k">визначено автоматично · час матчів</span>
            </label>
            <div className="mq4p-field">
              <span>Основна валюта</span>
              <div
                className="mq4p-seg"
                role="radiogroup"
                aria-label="Основна валюта"
              >
                {(
                  [
                    ["₴ гривня", "UAH"],
                    ["$ долар", "USD"],
                  ] as const
                ).map(([l, v]) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={p.prefs.mainCurrency === v}
                    key={v}
                    className={p.prefs.mainCurrency === v ? "is-on" : ""}
                    onClick={() => p.setPrefs({ mainCurrency: v })}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <span className="mq4p-k">у ній показуємо підсумки</span>
            </div>
            <div className="mq4p-field">
              <span>Курс USD → UAH</span>
              <span className="mq4p-rate">
                <input
                  inputMode="decimal"
                  aria-label="Курс USD до UAH"
                  value={rateDraft ?? formatNumber(p.exchangeRate, 2)}
                  onChange={(e) => setRateDraft(e.target.value)}
                  onBlur={() => {
                    const v = Number((rateDraft || "").replace(",", "."));
                    setRateDraft(null);
                    if (Number.isFinite(v) && v > 0)
                      p.onExchangeRateChange(Math.round(v * 100) / 100);
                  }}
                />
                <button
                  type="button"
                  className="mq4p-round"
                  aria-label="Оновити курс"
                  onClick={p.onFetchRate}
                  disabled={p.isFetchingRate}
                >
                  ↻
                </button>
              </span>
              <span className="mq4p-k">
                ↻ — актуальний курс із відкритого джерела
              </span>
            </div>
          </div>
        </section>
        <section className="mq4p-card" aria-label="Дані й акаунт">
          <header className="mq4p-card-head">
            <span className="mq4p-ico" aria-hidden="true">
              <ProfileIcon name="db" />
            </span>
            <h2>Дані й акаунт</h2>
          </header>
          <div className="mq4p-tile">
            <b>Бекапів ще немає</b>
            <span className="mq4p-k">
              Створіть перший у Профілі після кількох записів
            </span>
          </div>
          {restore}
          <div className="mq4p-sep" />
          <div className="mq4p-setrow">
            <span className="mq4p-k">Передумали користуватися?</span>
            <button
              type="button"
              className="mq4p-btn is-danger"
              onClick={p.onDelete}
            >
              Видалити акаунт
            </button>
          </div>
        </section>
      </div>
      <p className="mq4p-legal">
        MatchIQ — інструмент обліку, не букмекер: не приймає ставки й не
        зберігає кошти. 21+ · Відповідальна гра: ліміти в Профілі.
      </p>
    </div>
  );
}
