import { useState } from "react";
import { useDocumentBackground } from "@/hooks/useDocumentBackground";
import { Link } from "react-router-dom";
import { Check, Eye, EyeOff } from "lucide-react";
import { useLogin, type LoginNotice } from "@/hooks/useLogin";
import { formatLeft } from "@/lib/authSession";
import { SEO } from "@/components/SEO";
import "./LoginPage.css";

interface LoginPageProps {
  demo?: boolean;
}

const SUPPORT_URL = "https://t.me/cs2beet";

const FEATURES = [
  {
    title: "Журнал і банк",
    text: "Кожен запис з коефіцієнтом, сумою й результатом",
  },
  {
    title: "Ліміти й пауза",
    text: "Ставка, програш за день, пауза після серії",
  },
  { title: "Telegram-групи", text: "Чиї прогнози справді приносять плюс" },
];

function LogoMark() {
  return (
    <span className="mq-signin-logo-mark" aria-hidden="true">
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 16v5M16 14v7M20 10v11M4 18v3M8 14v7" />
        <path d="m22 3-8.6 8.6a.5.5 0 0 1-.7 0L9.4 8.4a.5.5 0 0 0-.7 0L2 15" />
      </svg>
    </span>
  );
}

function Notice({
  notice,
  lockedMs,
}: {
  notice: LoginNotice | null;
  lockedMs: number;
}) {
  if (lockedMs > 0) {
    return (
      <div
        className="mq-signin-alert is-warn"
        role="alert"
        id="mq-signin-alert"
      >
        <span className="mq-signin-alert-ic" aria-hidden="true">
          !
        </span>
        <span>
          Забагато спроб. Спробуйте за{" "}
          <span className="mq-signin-num">{formatLeft(lockedMs)}</span> або{" "}
          <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">
            відновіть пароль
          </a>
          .
        </span>
      </div>
    );
  }
  if (!notice) return null;
  const tone =
    notice.kind === "error"
      ? "is-err"
      : notice.kind === "info"
        ? "is-info"
        : "is-warn";
  return (
    <div
      className={`mq-signin-alert ${tone}`}
      role={notice.kind === "info" ? "status" : "alert"}
      id="mq-signin-alert"
    >
      <span className="mq-signin-alert-ic" aria-hidden="true">
        {notice.kind === "info" ? "i" : "!"}
      </span>
      <span>{notice.text}</span>
    </div>
  );
}

export default function LoginPage({ demo = false }: LoginPageProps) {
  useDocumentBackground("#070c18");
  const {
    username,
    setUsername,
    password,
    setPassword,
    remember,
    setRemember,
    isLoading,
    notice,
    fieldErrors,
    lockedMs,
    offline,
    passwordRef,
    usernameRef,
    handleSubmit,
  } = useLogin();
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const locked = lockedMs > 0;
  const hasAlert = locked || Boolean(notice);
  const retry = !locked && (offline || notice?.kind === "offline");
  const submitLabel = isLoading
    ? "Входимо…"
    : locked
      ? `Увійти · ${formatLeft(lockedMs)}`
      : retry
        ? "Спробувати ще раз"
        : demo
          ? "Увійти в демо"
          : "Увійти";

  const describe = (...ids: (string | false | undefined)[]) =>
    ids.filter(Boolean).join(" ") || undefined;

  return (
    <main className="mq-signin">
      <SEO
        title={demo ? "Демо — Увійти" : "Увійти"}
        description="Увійди до MatchIQ — облік ставок на CS2 та Dota 2: журнал, банк, ліміти й прогнози з Telegram-груп."
        canonical={
          demo
            ? "https://matchiq.pro/login-digesto-demo"
            : "https://matchiq.pro/login"
        }
      />

      <header className="mq-signin-top">
        <Link
          className="mq-signin-logo"
          to="/"
          aria-label="MatchIQ — на головну"
        >
          <LogoMark />
          MatchIQ
        </Link>
      </header>

      <div className="mq-signin-grid">
        <section
          className="mq-signin-hero"
          aria-labelledby="mq-signin-hero-title"
        >
          <h2 id="mq-signin-hero-title">
            {demo ? (
              <>Зазирніть усередину MatchIQ.</>
            ) : (
              <>
                Облік ставок, <br className="mq-br-wide" />
                що чесно <br className="mq-br-wide" />
                показує цифри.
              </>
            )}
          </h2>
          <p className="mq-signin-lead">
            <span className="mq-wide">
              Журнал, банк, ліміти й прогнози з Telegram-груп в одному місці.
              Без реклами «виграй мільйон» — лише ваші дані.
            </span>
            <span className="mq-narrow">
              Журнал, банк, ліміти й прогнози з Telegram — в одному місці.
            </span>
          </p>
          <ul className="mq-signin-features" aria-label="Що є в MatchIQ">
            {FEATURES.map((f, i) => (
              <li key={f.title} className={i === 2 ? "is-accent" : undefined}>
                <b>{f.title}</b>
                <span>{f.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mq-signin-card" aria-labelledby="mq-signin-title">
          <p className="mq-signin-eyebrow">
            {demo ? "Демо MatchIQ" : "Вхід у MatchIQ"}
          </p>
          <div className="mq-signin-head">
            <h1 id="mq-signin-title">
              {demo ? "Зазирніть усередину." : "З поверненням."}
            </h1>
            <p>
              {demo
                ? "Введіть логін і пароль демо-облікового запису, щоб переглянути застосунок."
                : "Увійдіть, щоб побачити банк, журнал і ліміти."}
            </p>
          </div>

          <Notice notice={notice} lockedMs={lockedMs} />

          <form
            onSubmit={handleSubmit}
            aria-label="Вхід до MatchIQ"
            aria-busy={isLoading}
            noValidate
            className="mq-signin-form"
          >
            <div
              className={`mq-signin-field${fieldErrors.username ? " has-error" : ""}`}
            >
              <label htmlFor="username">Логін або email</label>
              <input
                ref={usernameRef}
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Логін або email"
                required
                disabled={isLoading}
                aria-invalid={Boolean(fieldErrors.username)}
                aria-describedby={describe(
                  fieldErrors.username && "mq-signin-username-err",
                  hasAlert && "mq-signin-alert",
                )}
              />
              {fieldErrors.username && (
                <span
                  className="mq-signin-field-err"
                  id="mq-signin-username-err"
                >
                  {fieldErrors.username}
                </span>
              )}
            </div>

            <div
              className={`mq-signin-field${fieldErrors.password ? " has-error" : ""}`}
            >
              <label htmlFor="password">Пароль</label>
              <div className="mq-signin-password">
                <input
                  ref={passwordRef}
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => setCapsLock(e.getModifierState("CapsLock"))}
                  onKeyUp={(e) => setCapsLock(e.getModifierState("CapsLock"))}
                  onBlur={() => setCapsLock(false)}
                  placeholder="Введіть пароль"
                  required
                  disabled={isLoading}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={describe(
                    fieldErrors.password && "mq-signin-password-err",
                    capsLock && "mq-signin-caps",
                  )}
                />
                <button
                  type="button"
                  className="mq-signin-eye"
                  disabled={isLoading}
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword ? "Приховати пароль" : "Показати пароль"
                  }
                  aria-pressed={showPassword}
                  aria-controls="password"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {fieldErrors.password && (
                <span
                  className="mq-signin-field-err"
                  id="mq-signin-password-err"
                >
                  {fieldErrors.password}
                </span>
              )}
              <span
                id="mq-signin-caps"
                className="mq-signin-caps"
                role="status"
              >
                {capsLock ? "Увімкнено Caps Lock" : ""}
              </span>
            </div>

            <div className="mq-signin-row">
              <label className="mq-signin-check">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  disabled={isLoading}
                />
                <span className="mq-signin-box" aria-hidden="true">
                  <Check size={11} strokeWidth={3.2} />
                </span>
                Запам’ятати мене
              </label>
              <a
                className="mq-signin-link"
                href={SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Забули пароль?
              </a>
            </div>

            <button
              className={`mq-signin-submit${isLoading ? " is-loading" : ""}`}
              type="submit"
              disabled={isLoading || locked}
              aria-disabled={isLoading || locked}
            >
              {isLoading && (
                <span className="mq-signin-spinner" aria-hidden="true" />
              )}
              <span>{submitLabel}</span>
            </button>
            <p className="mq-signin-sr" role="status">
              {isLoading ? "Перевіряємо дані входу…" : ""}
            </p>
          </form>

          <p className="mq-signin-foot">
            {demo ? "Немає демодоступу?" : "Немає акаунта?"}{" "}
            <a
              className="mq-signin-link"
              href={SUPPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {demo ? "Отримати доступ" : "Створити"}
            </a>
          </p>
          <p className="mq-signin-foot">
            <Link className="mq-signin-link is-quiet" to="/#possibilities">
              Переглянути приклади
            </Link>
            {demo && (
              <>
                {" · "}
                <Link className="mq-signin-link is-quiet" to="/login">
                  Вхід у власний акаунт
                </Link>
              </>
            )}
          </p>
        </section>
      </div>

      <footer className="mq-signin-legal">
        <span className="mq-signin-age" aria-hidden="true">
          21+
        </span>
        <span>
          MatchIQ — інструмент обліку, не букмекер: не приймає ставки й не
          зберігає кошти.
          <span className="mq-sr-only"> Лише для повнолітніх, 21+.</span>
        </span>
        <span className="mq-signin-legal-links">
          <Link to="/privacy">Конфіденційність</Link> ·{" "}
          <Link to="/terms">Умови</Link>
        </span>
      </footer>
    </main>
  );
}
