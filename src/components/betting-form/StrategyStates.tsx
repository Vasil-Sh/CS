// Стани стратегії у формі «Додати запис» (StStates / StMobileStates 04–06):
// жорстке правило, попередження, тільт-пауза.
import { useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import type { StrategyViolation } from "./types";
import "@/components/shell/FeedbackDialog.css";
import "./StrategyStates.css";

const lossesW = (n: number) => {
  const m10 = n % 10,
    m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} програш`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} програші`;
  return `${n} програшів`;
};
const rulesW = (n: number) => {
  const m10 = n % 10,
    m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} правило порушено`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14))
    return `${n} правила порушено`;
  return `${n} правил порушено`;
};
const hhmm = (t: number) =>
  new Date(t).toLocaleTimeString("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
  });

function StratRow({ name, primary }: { name: string; primary: boolean }) {
  return (
    <span className="mqrs-strat">
      <span className="mqrs-lab">Стратегія</span>
      <span>
        <b>{name}</b>
        {primary && <span className="mqrs-mut"> · основна</span>}
      </span>
    </span>
  );
}

/** 04 · Жорстке правило: запис можна зберегти лише поза стратегією. */
export function StrategyBlockDialog({
  open,
  strategyName,
  primary = true,
  violations,
  onFix,
  onSave,
}: {
  open: boolean;
  strategyName: string;
  primary?: boolean;
  violations: StrategyViolation[];
  onFix: () => void;
  onSave: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const hard = violations.filter((v) => v.mode === "block");
  const odds = hard.some((v) => v.type === "odds");
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onFix();
      }}
    >
      <SwipeSheet className="mqfb mqrs is-narrow" onClose={onFix}>
        <div className="mqfb-body">
          <div className="mqfb-head">
            <span>
              <span className="mqfb-lab is-sm">Жорстке правило</span>
              <DialogTitle>Запис поза стратегією</DialogTitle>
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
          <StratRow name={strategyName} primary={primary} />
          <div className="mqrs-err" role="alert">
            <span className="mqrs-err-i" aria-hidden="true" />
            <span>
              {hard.map((v, i) => (
                <b key={i}>{v.message}.</b>
              ))}
              <DialogDescription>
                Жорстке правило. Якщо ставку вже зроблено — запис збережеться в
                журнал з позначкою «порушення» і не піде в статистику стратегії.
              </DialogDescription>
            </span>
          </div>
          <input
            className="mqrs-in"
            value={reason}
            maxLength={200}
            placeholder="Причина · необов’язково"
            aria-label="Причина"
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <div className="mqfb-foot mqrs-foot">
          <button type="button" className="mqfb-btn is-out" onClick={onFix}>
            {odds ? "Змінити коефіцієнт" : "Змінити запис"}
          </button>
          <button
            type="button"
            className="mqfb-btn mqrs-red"
            onClick={() => {
              onSave(reason);
              setReason("");
            }}
          >
            Зберегти поза стратегією
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

/** 05 · Попередження: запис лишається в стратегії з позначкою «всупереч правилам». */
export function StrategyWarnDialog({
  open,
  strategyName,
  primary = true,
  violations,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  strategyName: string;
  primary?: boolean;
  violations: StrategyViolation[];
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onCancel();
      }}
    >
      <SwipeSheet className="mqfb mqrs is-narrow" onClose={onCancel}>
        <div className="mqfb-body">
          <div className="mqfb-head">
            <span>
              <span className="mqfb-lab is-sm">Попередження</span>
              <DialogTitle>Перевірте запис</DialogTitle>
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
          <StratRow name={strategyName} primary={primary} />
          <div className="mqrs-warn" role="alert">
            <b>⚠ {rulesW(violations.length)}</b>
            <ul>
              {violations.map((v, i) => (
                <li key={i}>{v.message}</li>
              ))}
            </ul>
          </div>
          <DialogDescription className="mqrs-txt">
            Запис збережеться і лишиться в стратегії, але з позначкою «всупереч
            правилам» — так ви побачите, чи правила справді допомагають.
          </DialogDescription>
        </div>
        <div className="mqfb-foot mqrs-foot">
          <button type="button" className="mqfb-btn is-out" onClick={onCancel}>
            Не ставитиму
          </button>
          <button type="button" className="mqfb-btn is-go" onClick={onConfirm}>
            Зберегти з позначкою
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

/** 06 · Тільт-захист спрацював: пауза з таймером. */
export function TiltPauseCard({
  until,
  total,
  minutesLeft,
  losses,
  strategyName,
  override,
  onOverride,
}: {
  until: number;
  total: number;
  minutesLeft: number;
  losses: number;
  strategyName: string;
  override: boolean;
  onOverride: (on: boolean) => void;
}) {
  const [folded, setFolded] = useState(false);
  const left = Math.max(0, Math.min(1, minutesLeft / Math.max(1, total)));
  const C = 2 * Math.PI * 26;
  if (override)
    return (
      <div className="mqrs-tilt-line is-override" role="status">
        <span>
          <b>Записуєте під час паузи</b> — запис збережеться з позначкою «під
          час паузи» і не піде в статистику стратегії.
        </span>
        <button type="button" onClick={() => onOverride(false)}>
          Скасувати
        </button>
      </div>
    );
  if (folded)
    return (
      <div className="mqrs-tilt-line" role="status">
        <span>
          <b>Пауза до {hhmm(until)}</b> · ще {minutesLeft} хв
        </span>
        <button type="button" onClick={() => onOverride(true)}>
          Записати з позначкою
        </button>
      </div>
    );
  return (
    <section className="mqrs-tilt" role="alert" aria-labelledby="mqrs-tilt-h">
      <span className="mqrs-ring" aria-hidden="true">
        <svg viewBox="0 0 60 60">
          <circle cx="30" cy="30" r="26" className="bg" />
          <circle
            cx="30"
            cy="30"
            r="26"
            className="fg"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - left)}
          />
        </svg>
        <b>{minutesLeft}′</b>
      </span>
      <span className="mqrs-tilt-t">
        <b id="mqrs-tilt-h">Пауза до {hhmm(until)}</b>
        <span className="mqrs-mut">
          {lossesW(losses)} поспіль
          {strategyName ? ` · ${strategyName}` : ""}
        </span>
      </span>
      <span className="mqrs-dots" aria-label={`${lossesW(losses)} поспіль`}>
        {Array.from({ length: Math.min(losses, 6) }, (_, i) => (
          <i key={i}>П</i>
        ))}
        <i className="is-next">•</i>
      </span>
      <span className="mqrs-tilt-p">
        Пауза {total} хв, щоб не відігруватись. Якщо ставку вже зроблено —
        запишіть її: вона збережеться з позначкою «під час паузи» і не піде в
        статистику стратегії.
      </span>
      <span className="mqrs-tilt-b">
        <button
          type="button"
          className="mqfb-btn is-out"
          onClick={() => onOverride(true)}
        >
          Записати з позначкою
        </button>
        <button
          type="button"
          className="mqfb-btn is-go"
          onClick={() => setFolded(true)}
        >
          Зрозуміло
        </button>
      </span>
    </section>
  );
}
