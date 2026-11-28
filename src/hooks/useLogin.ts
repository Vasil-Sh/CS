import { useState, useCallback, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  MAX_ATTEMPTS,
  addFail,
  attemptsWord,
  lockFor,
  readFails,
  rememberSession,
  resetFails,
  sectionName,
  takeSessionExpired,
} from "@/lib/authSession";

export type LoginNotice =
  | { kind: "error"; text: string }
  | { kind: "locked"; text: string }
  | { kind: "info"; text: string }
  | { kind: "offline"; text: string };

interface FieldErrors {
  username?: string;
  password?: string;
}

interface UseLoginReturn {
  username: string;
  setUsername: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  remember: boolean;
  setRemember: (v: boolean) => void;
  isLoading: boolean;
  /** Text of the current error, kept for older callers. */
  error: string;
  notice: LoginNotice | null;
  fieldErrors: FieldErrors;
  /** Milliseconds left in the pause after too many attempts (0 = not locked). */
  lockedMs: number;
  offline: boolean;
  passwordRef: React.RefObject<HTMLInputElement>;
  usernameRef: React.RefObject<HTMLInputElement>;
  handleSubmit: (e: React.FormEvent) => Promise<void>;
}

const DEFAULT_AFTER_LOGIN = "/app/analytics";

/**
 * Login form logic: validation, failed-attempt pause, expired-session note,
 * offline state and «Запам'ятати мене». Shared by /login and the demo login.
 */
export function useLogin(): UseLoginReturn {
  const [username, setUsernameRaw] = useState("");
  const [password, setPasswordRaw] = useState("");
  const [remember, setRemember] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [notice, setNotice] = useState<LoginNotice | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [lockUntil, setLockUntil] = useState(() => readFails().until);
  const [now, setNow] = useState(() => Date.now());
  const [offline, setOffline] = useState(
    () => typeof navigator !== "undefined" && navigator.onLine === false,
  );
  const passwordRef = useRef<HTMLInputElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const fromState = (location.state as { from?: string } | null)?.from;
  const [returnTo] = useState<string | null>(() => {
    const expired = takeSessionExpired();
    return (
      expired || (fromState && fromState.startsWith("/app") ? fromState : null)
    );
  });
  const [expiredShown] = useState(() => Boolean(returnTo));

  // «Сесія завершилась» note on arrival
  useEffect(() => {
    if (!expiredShown || !returnTo) return;
    const name = sectionName(returnTo);
    setNotice({
      kind: "info",
      text: `Сесія завершилась — увійдіть знову.${name ? ` Повернемо вас на «${name}».` : ""}`,
    });
  }, [expiredShown, returnTo]);

  // Countdown while paused
  const lockedMs = Math.max(0, lockUntil - now);
  useEffect(() => {
    if (lockUntil <= Date.now()) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= lockUntil) {
        window.clearInterval(id);
        setLockUntil(0);
        resetFails();
        setNotice((n) => (n?.kind === "locked" ? null : n));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [lockUntil]);

  // Network status
  useEffect(() => {
    const on = () => {
      setOffline(false);
      setNotice((n) => (n?.kind === "offline" ? null : n));
    };
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const setUsername = useCallback((v: string) => {
    setUsernameRaw(v);
    setFieldErrors((f) => (f.username ? { ...f, username: undefined } : f));
  }, []);
  const setPassword = useCallback((v: string) => {
    setPasswordRaw(v);
    setFieldErrors((f) => (f.password ? { ...f, password: undefined } : f));
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (isLoading || lockUntil > Date.now()) return;

      const errs: FieldErrors = {};
      if (!username.trim()) errs.username = "Введіть логін або email";
      if (!password) errs.password = "Введіть пароль";
      setFieldErrors(errs);
      if (errs.username || errs.password) {
        (errs.username ? usernameRef : passwordRef).current?.focus();
        return;
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setOffline(true);
        setNotice({
          kind: "offline",
          text: "Немає з’єднання з інтернетом. Перевірте мережу й спробуйте знову.",
        });
        return;
      }

      setNotice(null);
      setIsLoading(true);
      let result;
      try {
        result = await login(username.trim(), password);
      } catch {
        result = {
          success: false,
          reason: "server" as const,
          error: "Помилка входу. Спробуйте ще раз.",
        };
      }
      setIsLoading(false);

      if (result.success) {
        resetFails();
        rememberSession(remember);
        navigate(returnTo || DEFAULT_AFTER_LOGIN, { replace: true });
        return;
      }

      switch (result.reason) {
        case "network":
          setOffline(true);
          setNotice({
            kind: "offline",
            text: result.error || "Немає з’єднання з інтернетом.",
          });
          return;
        case "locked": {
          const f = result.retryAfterSec
            ? lockFor(result.retryAfterSec * 1000)
            : lockFor(10 * 60 * 1000);
          setNow(Date.now());
          setLockUntil(f.until);
          setNotice({ kind: "locked", text: "Забагато спроб." });
          return;
        }
        case "credentials": {
          const f = addFail();
          setPasswordRaw("");
          if (f.until) {
            setNow(Date.now());
            setLockUntil(f.until);
            setNotice({ kind: "locked", text: "Забагато спроб." });
            return;
          }
          const left = result.attemptsLeft ?? MAX_ATTEMPTS - f.n;
          setNotice({
            kind: "error",
            text:
              left > 0 && left < MAX_ATTEMPTS - 1
                ? `Неправильний логін або пароль. Залишилось ${attemptsWord(left)}.`
                : "Неправильний логін або пароль.",
          });
          window.setTimeout(() => passwordRef.current?.focus(), 0);
          return;
        }
        default:
          setNotice({
            kind: "error",
            text: result.error || "Помилка входу. Спробуйте ще раз.",
          });
      }
    },
    [
      isLoading,
      lockUntil,
      username,
      password,
      login,
      navigate,
      remember,
      returnTo,
    ],
  );

  return {
    username,
    setUsername,
    password,
    setPassword,
    remember,
    setRemember,
    isLoading,
    error: notice && notice.kind !== "info" ? notice.text : "",
    notice,
    fieldErrors,
    lockedMs,
    offline,
    passwordRef,
    usernameRef,
    handleSubmit,
  };
}
