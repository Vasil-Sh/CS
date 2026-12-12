// Стратегії v4 — шторка правил (StMobileDetail) і «Прибрати» (StDelete / StMobileDelete).
import { useEffect, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import type { ActionMode, CS2Strategy } from "@/types/strategy";
import type { Bet } from "@/types/betting";
import {
  RISK,
  ddmm,
  matchShort,
  odds2,
  pickOf,
  recW,
  sPct,
  sUah,
  type RuleRow,
  type StratVm,
} from "./stratModel";

const X = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M6 6l12 12M18 6 6 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

function Risk({ r }: { r: CS2Strategy["riskLevel"] }) {
  const x = RISK[r] || RISK.Medium;
  return (
    <span className={`mq4s-risk ${x.cls} is-dark`}>
      <span className="mq4s-risk-b" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <i key={i} className={i <= x.n ? "is-on" : ""} />
        ))}
      </span>
      {x.label}
    </span>
  );
}

/** Правила стратегії на телефоні: плитки й режим кожного правила. */
export function StrategyDetailSheet({
  vm,
  onClose,
  onMode,
  onRecords,
  onEdit,
  onRemove,
  onPrimary,
}: {
  vm: StratVm | null;
  onClose: () => void;
  onMode: (v: StratVm, row: RuleRow, m: ActionMode) => void;
  onRecords: () => void;
  onEdit: (s: CS2Strategy) => void;
  onRemove: (s: CS2Strategy) => void;
  onPrimary: (s: CS2Strategy) => void;
}) {
  const v = vm;
  const roi = v?.st.roi;
  return (
    <Dialog open={!!v} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg mq4s-dlg" onClose={onClose}>
        {v && (
          <>
            <div className="mq4t-dlg-body">
              <div className="mq4t-dlg-head is-plain">
                <span>
                  <span className="mq4s-chips">
                    <Risk r={v.s.riskLevel} />
                    {v.primary && (
                      <span className="mq4s-gk is-sel">★ Основна</span>
                    )}
                  </span>
                  <DialogTitle>{v.s.name}</DialogTitle>
                </span>
                <DialogClose className="mq4p-round" aria-label="Закрити">
                  <X />
                </DialogClose>
              </div>
              <DialogDescription className="mq4s-cap">
                {v.primary
                  ? "Основна — підставляється у форму «Додати запис» автоматично"
                  : v.s.description || "Власні правила ставок"}
              </DialogDescription>
              <div className="mq4s-dtiles is-phone">
                <span>
                  <b
                    className={
                      (roi ?? 0) < 0 ? "is-r" : (roi ?? 0) > 0 ? "is-g" : ""
                    }
                  >
                    {roi == null ? "—" : sPct(roi)}
                  </b>
                  <span>
                    ROI {v.early ? "попередньо" : ""} · план {v.plan}%
                  </span>
                </span>
                <span>
                  <b
                    className={
                      v.st.profit < 0 ? "is-r" : v.st.profit > 0 ? "is-g" : ""
                    }
                  >
                    {sUah(v.st.profit)}
                  </b>
                  <span>
                    Прибуток · {v.recs.length} {recW(v.recs.length)}
                  </span>
                </span>
                <span>
                  <b className={v.badN ? "is-a" : "is-g"}>
                    {v.okN} з {v.recs.length}
                  </b>
                  <span>Записи за правилами</span>
                </span>
                <span>
                  <b className={v.badN ? "is-r" : ""}>{v.badN}</b>
                  <span>Записано всупереч правилам</span>
                </span>
              </div>
              <span className="mq4s-row">
                <b className="mq4s-h4">Правила · {v.rows.length} активних</b>
                <span className="mq4s-cap">торкніться режиму</span>
              </span>
              <span className="mq4s-leg">
                <span className="is-block">
                  ● блокує — запис поза стратегією
                </span>
                <span className="is-warn">● попереджає</span>
              </span>
              <div className="mq4s-rules is-phone">
                {v.rows.map((row) => (
                  <div
                    key={row.key}
                    className={`mq4s-prule is-${row.mode === "block" ? "block" : row.mode === "warning" ? "warn" : "remind"}`}
                  >
                    <span className="mq4s-prule-h">
                      <i />
                      <span>
                        <b>{row.title}</b>
                        <span className="mq4s-cap">{row.sub}</span>
                      </span>
                    </span>
                    {row.mode === "remind" || row.key === "tilt" ? (
                      <span className="mq4s-cap">
                        {row.mode === "remind"
                          ? "Нагадує у формі запису — не блокує"
                          : "Пропонує паузу після програшів поспіль"}
                      </span>
                    ) : (
                      <span
                        className="mq4s-pseg"
                        role="group"
                        aria-label={`Режим: ${row.title}`}
                      >
                        {(
                          [
                            ["block", "Блокує"],
                            ["warning", "Попереджає"],
                          ] as const
                        ).map(([m, l]) => (
                          <button
                            key={m}
                            type="button"
                            aria-pressed={row.mode === m}
                            className={`is-${m}`}
                            onClick={() => onMode(v, row, m)}
                          >
                            {l}
                          </button>
                        ))}
                      </span>
                    )}
                  </div>
                ))}
                {!v.rows.length && (
                  <span className="mq4s-cap">
                    Правил ще немає — додайте їх у редагуванні.
                  </span>
                )}
              </div>
              {!v.s.archived && !v.primary && (
                <button
                  type="button"
                  className="mq4s-lnk"
                  onClick={() => onPrimary(v.s)}
                >
                  ☆ Зробити основною
                </button>
              )}
            </div>
            <div className="mq4t-dlg-foot mq4s-dfoot">
              <button
                type="button"
                className="mq4p-btn is-green"
                onClick={onRecords}
              >
                Записи стратегії
              </button>
              <button
                type="button"
                className="mq4s-rnd"
                aria-label="Редагувати"
                onClick={() => onEdit(v.s)}
              >
                ✎
              </button>
              <button
                type="button"
                className="mq4s-rnd is-red"
                aria-label="Прибрати стратегію"
                onClick={() => onRemove(v.s)}
              >
                ✕
              </button>
            </div>
          </>
        )}
      </SwipeSheet>
    </Dialog>
  );
}

/** «Прибрати»: в архів (рекомендуємо) або видалити назавжди. */
export function StrategyRemoveDialog({
  s,
  n,
  onClose,
  onArchive,
  onDelete,
}: {
  s: CS2Strategy | null;
  n: number;
  onClose: () => void;
  onArchive: (s: CS2Strategy) => void;
  onDelete: (s: CS2Strategy) => void;
}) {
  const [k, setK] = useState<"arch" | "del">("arch");
  useEffect(() => setK("arch"), [s]);
  const recs = `${n} ${recW(n)}`;
  return (
    <Dialog open={!!s} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet
        className="mq4p-dialog mq4t-dlg mq4s-dlg is-narrow"
        onClose={onClose}
      >
        {s && (
          <>
            <div className="mq4t-dlg-body">
              <div className="mq4t-dlg-head is-plain">
                <span>
                  <span className="mq4s-del-l">Стратегія · {recs}</span>
                  <DialogTitle>Прибрати «{s.name}»?</DialogTitle>
                </span>
                <DialogClose className="mq4p-round" aria-label="Закрити">
                  <X />
                </DialogClose>
              </div>
              <DialogDescription className="mq4t-sr">
                Перенести в архів або видалити назавжди
              </DialogDescription>
              <div className="mq4s-opts" role="radiogroup">
                <button
                  type="button"
                  role="radio"
                  aria-checked={k === "arch"}
                  className={k === "arch" ? "is-on" : ""}
                  onClick={() => setK("arch")}
                >
                  <span className="mq4s-rad" />
                  <span>
                    <span className="mq4s-opt-h">
                      <b>Перенести в архів</b>
                      <em>рекомендуємо</em>
                    </span>
                    <span className="mq4s-cap">
                      Не з’являтиметься у формі запису, але статистика
                      {n ? ` й ${recs}` : ""} залишаться для порівняння. Можна
                      відновити.
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={k === "del"}
                  className={k === "del" ? "is-on is-del" : "is-del"}
                  onClick={() => setK("del")}
                >
                  <span className="mq4s-rad" />
                  <span>
                    <b>Видалити назавжди</b>
                    <span className="mq4s-cap">
                      Правила й статистику буде видалено.
                      {n
                        ? ` ${recs} залишиться в журналі, але без стратегії.`
                        : ""}{" "}
                      Дію неможливо скасувати.
                    </span>
                  </span>
                </button>
              </div>
            </div>
            <div className="mq4t-dlg-foot">
              <DialogClose className="mq4p-btn is-outline">
                Скасувати
              </DialogClose>
              <button
                type="button"
                className={`mq4p-btn ${k === "arch" ? "is-green" : "is-danger"}`}
                onClick={() => (k === "arch" ? onArchive(s) : onDelete(s))}
              >
                {k === "arch" ? "В архів" : "Видалити"}
              </button>
            </div>
          </>
        )}
      </SwipeSheet>
    </Dialog>
  );
}

/** «Прив’язати» записи без стратегії: для кожного — стратегія з тих, чиїм правилам він відповідає. */
export function BindRecordsDialog({
  open,
  records,
  strategies,
  suggest,
  onClose,
  onBind,
}: {
  open: boolean;
  records: Bet[];
  strategies: CS2Strategy[];
  suggest: (b: Bet) => string;
  onClose: () => void;
  onBind: (pairs: { bet: Bet; strategy: string }[]) => void;
}) {
  const [pick, setPick] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!open) return;
    const next: Record<string, string> = {};
    records.forEach((b) => (next[String(b.id)] = suggest(b)));
    setPick(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const chosen = records.filter((b) => pick[String(b.id)]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet
        className="mq4p-dialog mq4t-dlg mq4s-dlg is-narrow"
        onClose={onClose}
      >
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head is-plain">
            <span>
              <span className="mq4s-del-l">
                {records.length} {recW(records.length)} без стратегії
              </span>
              <DialogTitle>Прив’язати записи</DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              <X />
            </DialogClose>
          </div>
          <DialogDescription className="mq4s-cap is-lh">
            Прив’язані записи підуть у статистику стратегії. Підставили ту, чиїм
            правилам запис відповідає, — можна змінити.
          </DialogDescription>
          <div className="mq4s-bind">
            {records.map((b) => (
              <label key={String(b.id)} className="mq4s-bind-r">
                <span>
                  <b>{matchShort(b)}</b>
                  <span className="mq4s-cap">
                    {ddmm(new Date(b.date).getTime())} · {pickOf(b) || "—"} ·
                    коеф. {odds2(Number(b.odds) || 0)}
                  </span>
                </span>
                <select
                  value={pick[String(b.id)] || ""}
                  aria-label={`Стратегія для ${matchShort(b)}`}
                  onChange={(e) =>
                    setPick((p) => ({ ...p, [String(b.id)]: e.target.value }))
                  }
                >
                  <option value="">Без стратегії</option>
                  {strategies.map((s) => (
                    <option key={s.id || s.name} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>
        <div className="mq4t-dlg-foot">
          <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          <button
            type="button"
            className="mq4p-btn is-green"
            disabled={!chosen.length}
            onClick={() =>
              onBind(
                chosen.map((b) => ({ bet: b, strategy: pick[String(b.id)] })),
              )
            }
          >
            Прив’язати{chosen.length > 1 ? ` · ${chosen.length}` : ""}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}
