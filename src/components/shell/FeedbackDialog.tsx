// «Проблема чи побажання» — макети PdFeedback / PdMobileFeedback / PdFeedbackSent.
// Відкривається з шапки або подією window "mq:feedback" ({ detail: { kind } }).
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import { api } from "@/lib/apiClient";
import "./FeedbackDialog.css";

type Kind = "problem" | "idea";
const MAX = 1000;

export function openFeedback(kind: Kind = "idea") {
  window.dispatchEvent(new CustomEvent("mq:feedback", { detail: { kind } }));
}

const PAGE: [RegExp, string][] = [
  [/\/app\/matches/, "Матчі"],
  [/\/app\/my-bets/, "Журнал"],
  [/\/app\/analytics/, "Аналітика"],
  [/\/app\/strategy/, "Стратегії"],
  [/\/app\/goals/, "Цілі"],
  [/\/app\/risky-teams/, "Ризики"],
  [/\/app\/telegram/, "Telegram"],
  [/\/app\/profile/, "Профіль"],
];

function browser(): string {
  const ua = navigator.userAgent;
  const b =
    (/Edg\/(\d+)/.exec(ua) && `Edge ${/Edg\/(\d+)/.exec(ua)![1]}`) ||
    (/Chrome\/(\d+)/.exec(ua) && `Chrome ${/Chrome\/(\d+)/.exec(ua)![1]}`) ||
    (/Firefox\/(\d+)/.exec(ua) && `Firefox ${/Firefox\/(\d+)/.exec(ua)![1]}`) ||
    (/Version\/(\d+).*Safari/.exec(ua) &&
      `Safari ${/Version\/(\d+)/.exec(ua)![1]}`) ||
    "Браузер";
  const os = /iPhone|iPad/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${b} · ${os}` : b;
}

export function FeedbackDialog({ username }: { username: string }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("idea");
  const [text, setText] = useState("");
  const [email, setEmail] = useState("");
  const [tech, setTech] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState<number | null>(null);

  useEffect(() => {
    const on = (e: Event) => {
      const k = (e as CustomEvent<{ kind?: Kind }>).detail?.kind;
      setKind(k === "problem" ? "problem" : "idea");
      setSent(null);
      setErr("");
      setOpen(true);
    };
    window.addEventListener("mq:feedback", on);
    return () => window.removeEventListener("mq:feedback", on);
  }, []);

  const page = PAGE.find(([re]) => re.test(pathname))?.[1] || "Інше";
  const screen = `${window.innerWidth}×${window.innerHeight}`;
  const chips = [
    `Сторінка: ${page}`,
    browser(),
    `Екран ${screen}`,
    `@${username}`,
  ];
  const bug = kind === "problem";
  const emailBad = !!email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim());
  const can = !!text.trim() && !emailBad && !busy;

  const close = () => {
    setOpen(false);
    if (sent != null) {
      setText("");
      setSent(null);
    }
  };
  const send = async () => {
    if (!can) return;
    setBusy(true);
    setErr("");
    const body =
      text.trim() +
      (email.trim() ? `\n\nEmail для відповіді: ${email.trim()}` : "");
    const first = text.trim().split("\n")[0];
    try {
      const r = (await api.post("/support", {
        kind,
        subject: `${bug ? "Проблема" : "Побажання"}: ${first.slice(0, 80)}${first.length > 80 ? "…" : ""}`,
        message: body,
        meta: tech
          ? {
              device: browser(),
              screen: `${page} · ${screen}`,
              appVersion: "web",
            }
          : {},
      })) as { id?: number };
      setSent(typeof r?.id === "number" ? r.id : 0);
    } catch {
      setErr("Не вдалося надіслати. Перевірте з’єднання й спробуйте ще раз.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <SwipeSheet className="mqfb" onClose={close}>
        {sent == null ? (
          <>
            <div className="mqfb-body">
              <div className="mqfb-head">
                <span>
                  <span className="mqfb-lab is-sm">Зворотний зв’язок</span>
                  <DialogTitle>Що покращити?</DialogTitle>
                </span>
                <DialogClose className="mqfb-x" aria-label="Закрити">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </DialogClose>
              </div>
              <DialogDescription className="mqfb-sr">
                Опишіть проблему або побажання — лист надійде команді MatchIQ
              </DialogDescription>
              <div
                className="mqfb-types"
                role="radiogroup"
                aria-label="Тип звернення"
              >
                {(
                  [
                    ["problem", "Проблема", "Щось не працює", "!"],
                    ["idea", "Побажання", "Ідея чи покращення", "✦"],
                  ] as const
                ).map(([k, l, s, i]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={kind === k}
                    className={`is-${k}`}
                    onClick={() => setKind(k)}
                  >
                    <span className="mqfb-ti" aria-hidden="true">
                      {i}
                    </span>
                    <span>
                      <b>{l}</b>
                      <span className="mqfb-cap">{s}</span>
                    </span>
                  </button>
                ))}
              </div>
              <label className="mqfb-fl">
                <span className="mqfb-row">
                  <span className="mqfb-lab">
                    {bug ? "Опишіть проблему" : "Опишіть ідею"}
                  </span>
                  <span className="mqfb-cap">
                    {text.length} / {MAX}
                  </span>
                </span>
                <textarea
                  rows={5}
                  maxLength={MAX}
                  value={text}
                  placeholder={
                    bug
                      ? "Що ви робили, що очікували і що сталося натомість"
                      : "Що хочете додати або змінити і навіщо це вам"
                  }
                  onChange={(e) => setText(e.target.value)}
                />
                {bug && (
                  <span className="mqfb-cap">
                    Підказка: що ви робили, що очікували і що сталося натомість.
                  </span>
                )}
              </label>
              <label className="mqfb-fl">
                <span className="mqfb-row">
                  <span className="mqfb-lab">Email для відповіді</span>
                  <span className="mqfb-cap">необов’язково</span>
                </span>
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  className={emailBad ? "is-err" : ""}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {emailBad && <span className="mqfb-err">Перевірте email.</span>}
              </label>
              <div className="mqfb-tech">
                <span className="mqfb-row">
                  <span className="mqfb-cap is-soft">Автоматично додамо</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={tech}
                    className="mqfb-sw"
                    onClick={() => setTech(!tech)}
                  >
                    <span className={`mqfb-track${tech ? " is-on" : ""}`}>
                      <i />
                    </span>
                    {tech ? "Увімкнено" : "Вимкнено"}
                  </button>
                </span>
                <span className={`mqfb-chips${tech ? "" : " is-off"}`}>
                  {chips.map((c) => (
                    <span key={c}>{c}</span>
                  ))}
                </span>
              </div>
              {err && (
                <span className="mqfb-err" role="alert">
                  {err}
                </span>
              )}
            </div>
            <div className="mqfb-foot">
              <span className="mqfb-cap">Лист надійде команді MatchIQ</span>
              <DialogClose className="mqfb-btn is-out">Скасувати</DialogClose>
              <button
                type="button"
                className="mqfb-btn is-go"
                disabled={!can}
                onClick={send}
              >
                {busy
                  ? "Надсилаємо…"
                  : bug
                    ? "Надіслати звіт"
                    : "Надіслати побажання"}
              </button>
            </div>
          </>
        ) : (
          <div className="mqfb-sent" role="status">
            <span className="mqfb-ok" aria-hidden="true">
              ✓
            </span>
            <DialogTitle>Дякуємо, отримали!</DialogTitle>
            <DialogDescription>
              {bug
                ? "Звіт про проблему надіслано команді MatchIQ. Якщо ви вказали email, ми напишемо, коли виправимо."
                : "Побажання надіслано команді MatchIQ. Ми читаємо кожне й враховуємо їх у планах."}
            </DialogDescription>
            {sent > 0 && (
              <span className="mqfb-num">
                Номер звернення <i>#MQ-{sent}</i>
              </span>
            )}
            <span className="mqfb-sent-b">
              <button
                type="button"
                className="mqfb-btn is-out"
                onClick={() => {
                  setText("");
                  setSent(null);
                }}
              >
                Надіслати ще одне
              </button>
              <DialogClose className="mqfb-btn is-go">Готово</DialogClose>
            </span>
          </div>
        )}
      </SwipeSheet>
    </Dialog>
  );
}
