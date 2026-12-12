// «Створити ціль» v4 (макети GlCreate / GlCreateLadder / GlMobileCreate).
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import {
  calculateRemainingSteps,
  type Goal,
  type GoalDraft,
  type GoalType,
  type LadderMode,
} from "@/hooks/useGoals";
import { TYPES, TYPE_LABEL, num, odds, stepWord } from "./goalsModel";
import { Ico, TypeIco } from "./GoalsV4Parts";

interface Form {
  type: GoalType;
  name: string;
  target: string;
  start: string;
  min: string;
  max: string;
  mode: LadderMode;
  speed: number;
  perDay: number;
  dated: boolean;
  deadline: string;
  primary: boolean;
  currency: "UAH" | "USD";
}
const DEF: Record<GoalType, Partial<Form>> = {
  amount: { target: "100 000", name: "" },
  roi: { target: "15", name: "" },
  winrate: { target: "60", name: "" },
  ladder: { start: "1 000", target: "100 000", min: "1,30", max: "2,00" },
};
const SHORT: Record<GoalType, string> = {
  amount: "Дійти до суми прибутку",
  roi: "Тримати прибутковість",
  winrate: "Частка виграних ставок",
  ladder: "Від старту до цілі кроками",
};
const toNum = (s: string) =>
  Number(s.replace(/\s/g, "").replace(",", ".")) || 0;
const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
const fresh = (type: GoalType, primary: boolean): Form => ({
  type,
  name: "",
  target: "",
  start: "",
  min: "1,30",
  max: "2,00",
  mode: "soft",
  speed: 1,
  perDay: 5,
  dated: false,
  deadline: inDays(30),
  primary,
  currency: "UAH",
  ...DEF[type],
});

interface Tpl {
  key: string;
  type: GoalType;
  title: string;
  sub: string;
  star?: boolean;
  repeat?: boolean;
  form: Partial<Form>;
}

/** Small picture of each goal type on the type cards. */
function TypeViz({ t }: { t: GoalType }) {
  if (t === "amount")
    return (
      <span className="mq4g-tv-bar">
        <span />
      </span>
    );
  if (t === "roi")
    return (
      <svg width="100%" height="26" viewBox="0 0 120 26" aria-hidden="true">
        <path
          d="M0 18 H120"
          stroke="#ffffff26"
          strokeDasharray="3 4"
          fill="none"
        />
        <path
          className="mq4g-tv-line"
          d="M0 22 L18 18 L36 20 L54 12 L72 14 L90 6 L120 4"
          stroke="#3ddc84"
          strokeWidth="2"
          fill="none"
        />
      </svg>
    );
  if (t === "winrate")
    return (
      <span className="mq4g-tv-wr">
        {[1, 1, 0, 1, 1, 0, 1, 1, 1, 0].map((w, i) => (
          <i key={i} className={w ? "is-w" : ""} />
        ))}
      </span>
    );
  return (
    <span className="mq4g-tv-st">
      {[18, 28, 38, 48, 60, 72, 86, 100].map((h, i) => (
        <i
          key={i}
          className={i < 3 ? "is-w" : ""}
          style={{ height: `${h}%` }}
        />
      ))}
    </span>
  );
}

export function GoalCreateDialog({
  open,
  initialType,
  goals,
  phone,
  onClose,
  onCreate,
}: {
  open: boolean;
  initialType?: GoalType | null;
  goals: Goal[];
  phone?: boolean;
  onClose: () => void;
  onCreate: (d: GoalDraft) => boolean;
}) {
  const noActive = !goals.some((g) => g.status === "active");
  const [f, setF] = useState<Form>(() =>
    fresh(initialType || "amount", noActive),
  );
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!open) return;
    setF(fresh(initialType || "amount", noActive));
    setTried(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialType]);
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const pickType = (t: GoalType) =>
    setF((x) => ({
      ...fresh(t, x.primary),
      name: x.name,
      perDay: x.perDay,
      currency: x.currency,
    }));

  const done = goals.filter((g) => g.status === "completed");
  const tpls: Tpl[] = [
    {
      key: "lad",
      type: "ladder",
      title: "Обережна лесенка ×10",
      sub: "1 000 → 10 000 · коеф. 1,30–1,45",
      star: true,
      form: {
        name: "Обережна лесенка ×10",
        start: "1 000",
        target: "10 000",
        min: "1,30",
        max: "1,45",
        speed: 0,
      },
    },
    {
      key: "roi",
      type: "roi",
      title: "ROI 10% за місяць",
      sub: "до 4 ставок на день",
      form: {
        name: "ROI 10% за місяць",
        target: "10",
        perDay: 4,
        dated: true,
        deadline: inDays(30),
      },
    },
    {
      key: "amt",
      type: "amount",
      title: "Плюс 10 000 ₴",
      sub: "прибуток за місяць · до 5 ставок",
      form: {
        name: "Плюс 10 000 ₴",
        target: "10 000",
        perDay: 5,
        dated: true,
        deadline: inDays(30),
      },
    },
    {
      key: "wr",
      type: "winrate",
      title: "Вінрейт 60% на 30 ставках",
      sub: "коеф. до 2,0",
      form: {
        name: "Вінрейт 60% на 30 ставках",
        target: "60",
        min: "1,30",
        max: "2,00",
      },
    },
  ];
  const last = done[done.length - 1];
  if (last)
    tpls.push({
      key: "rep",
      type: last.type,
      title: `Повторити «${last.name}»`,
      sub: "ваша виконана ціль · ті самі правила, нове число",
      repeat: true,
      form: {
        name: last.name,
        perDay: last.betsPerDay || 5,
        min: last.minOdds ? odds(last.minOdds) : "1,30",
        max: last.maxOdds ? odds(last.maxOdds) : "2,00",
        start: last.startAmount ? num(last.startAmount) : "",
        target: "",
      },
    });
  const applyTpl = (t: Tpl) =>
    setF((x) => ({ ...fresh(t.type, x.primary), ...t.form }));

  const ladder = f.type === "ladder";
  const isMoney = ladder || f.type === "amount";
  const sym = f.currency === "USD" ? "$" : "₴";
  const target = toNum(f.target);
  const start = toNum(f.start);
  const min = toNum(f.min);
  const max = toNum(f.max);
  const speeds = useMemo(() => {
    if (!ladder || !(start > 0 && target > start && min > 1 && max >= min))
      return null;
    const mid = Math.round(((min + max) / 2) * 100) / 100;
    return (
      [
        [min, "Повільно", "найбезпечніше"],
        [mid, "Баланс", "середній ризик"],
        [max, "Швидко", "ризиковано"],
      ] as const
    ).map(([o, l, n]) => ({
      o,
      l,
      n,
      steps: calculateRemainingSteps(start, target, o),
    }));
  }, [ladder, start, target, min, max]);

  const errs: Partial<Record<"name" | "target" | "start" | "odds", string>> =
    {};
  if (!f.name.trim()) errs.name = "Дайте цілі назву";
  if (!(target > 0))
    errs.target =
      f.type === "roi" || f.type === "winrate"
        ? "Вкажіть відсоток"
        : "Вкажіть суму";
  else if (f.type === "winrate" && target > 100) errs.target = "Не більше 100%";
  if (ladder) {
    if (!(start > 0)) errs.start = "Вкажіть старт";
    else if (target > 0 && target <= start)
      errs.target = "Ціль має бути більшою за старт";
    if (!(min > 1) || !(max >= min))
      errs.odds = "Діапазон, наприклад 1,30–2,00";
  } else if (f.min || f.max) {
    if (
      (f.min && !(min > 1)) ||
      (f.max && !(max > 1)) ||
      (min && max && max < min)
    )
      errs.odds = "Діапазон, наприклад 1,30–2,00";
  }
  const bad = Object.keys(errs).length > 0;
  const show = (k: keyof typeof errs) => (tried ? errs[k] : undefined);

  const submit = () => {
    setTried(true);
    if (bad) return;
    const ok = onCreate({
      type: f.type,
      name: f.name,
      target,
      start,
      minOdds: min > 1 ? min : undefined,
      maxOdds: max > 1 ? max : undefined,
      avgOdds: speeds ? speeds[f.speed]?.o : undefined,
      mode: f.mode,
      betsPerDay: f.perDay,
      deadline: f.dated && !ladder ? f.deadline : undefined,
      primary: f.primary,
      currency: f.currency,
    });
    if (ok) onClose();
  };

  const field = (
    k: "target" | "start",
    label: string,
    suffix: string,
    hint?: string,
  ): ReactNode => (
    <label className="mq4t-fl">
      <span className="mq4t-lab">
        {label} <b>*</b>
      </span>
      <span className="mq4g-sfx">
        <input
          className={`mq4t-fin${show(k) ? " is-err" : ""}`}
          inputMode="decimal"
          value={f[k]}
          aria-invalid={!!show(k)}
          onChange={(e) => set({ [k]: e.target.value } as Partial<Form>)}
        />
        <span>{suffix}</span>
      </span>
      {show(k) ? (
        <span className="mq4t-err">{show(k)}</span>
      ) : (
        hint && <span className="mq4t-hint">{hint}</span>
      )}
    </label>
  );
  const oddsInputs = (
    <span className="mq4g-odds">
      <input
        className={`mq4t-fin${show("odds") ? " is-err" : ""}`}
        inputMode="decimal"
        aria-label="Мінімальний коефіцієнт"
        placeholder="1,30"
        value={f.min}
        onChange={(e) => set({ min: e.target.value })}
      />
      <span className="mq4g-cap">–</span>
      <input
        className={`mq4t-fin${show("odds") ? " is-err" : ""}`}
        inputMode="decimal"
        aria-label="Максимальний коефіцієнт"
        placeholder="2,00"
        value={f.max}
        onChange={(e) => set({ max: e.target.value })}
      />
    </span>
  );
  const toggle = (
    on: boolean,
    title: string,
    sub: string,
    onChange: (v: boolean) => void,
    disabled?: boolean,
  ) => (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      className="mq4g-tog"
      onClick={() => onChange(!on)}
    >
      <span className={`mq4g-sw${on ? " is-on" : ""}`}>
        <i />
      </span>
      <span>
        <b>{title}</b>
        <span className="mq4g-cap">{sub}</span>
      </span>
    </button>
  );

  const rulesBox = (
    <div className="mq4g-box">
      <span className="mq4g-row">
        <b>Правила дисципліни</b>
        <span className="mq4g-cap">необов’язково</span>
      </span>
      <div className="mq4g-grid2">
        <div className="mq4t-fl">
          <span className="mq4t-lab">Ставок на день, до</span>
          <span className="mq4g-step">
            <button
              type="button"
              className="mq4g-rb"
              aria-label="Менше"
              onClick={() => set({ perDay: Math.max(0, f.perDay - 1) })}
            >
              −
            </button>
            <span className="mq4g-step-v" aria-live="polite">
              {f.perDay || "∞"}
            </span>
            <button
              type="button"
              className="mq4g-rb"
              aria-label="Більше"
              onClick={() => set({ perDay: Math.min(50, f.perDay + 1) })}
            >
              +
            </button>
          </span>
        </div>
        {!ladder && (
          <div className="mq4t-fl">
            <span className="mq4t-lab">Коефіцієнти</span>
            {oddsInputs}
            {show("odds") && <span className="mq4t-err">{show("odds")}</span>}
          </div>
        )}
      </div>
      <span className="mq4g-cap is-lh">
        Записи поза правилами позначаться як відхилення й з’являться в
        «Дисципліні».
      </span>
      {toggle(
        f.primary,
        "Зробити основною ціллю",
        noActive
          ? "Перша ціль завжди основна"
          : "Буде першою на екрані й у формі запису",
        (v) => set({ primary: v }),
        noActive,
      )}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet
        className="mq4p-dialog mq4t-dlg mq4g-create"
        onClose={onClose}
      >
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head">
            {!phone && (
              <span className="mq4t-dlg-ico">
                <Ico n="plus" s={22} w={2} />
              </span>
            )}
            <span>
              <span className="mq4t-lab is-xs">Нова ціль</span>
              <DialogTitle>Створити ціль</DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              <Ico n="close" />
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-sr">
            Оберіть тип цілі, число й правила дисципліни
          </DialogDescription>

          <div className="mq4t-fl">
            <span className="mq4g-row">
              <span className="mq4t-lab">Почати з шаблону</span>
              <span className="mq4g-cap">або налаштуйте нижче</span>
            </span>
            <div className="mq4g-tpls">
              {tpls.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`mq4g-tpl${t.repeat ? " is-rep" : ""}`}
                  onClick={() => applyTpl(t)}
                >
                  {!phone && (
                    <span className="mq4g-tpl-i">
                      {t.repeat ? "↻" : <TypeIco t={t.type} s={15} />}
                    </span>
                  )}
                  <span className="mq4g-tpl-t">
                    <b>{t.title}</b>
                    <span className="mq4g-cap">{t.sub}</span>
                  </span>
                  {t.star && !phone && <span className="mq4g-tpl-s">★</span>}
                </button>
              ))}
            </div>
          </div>
          {!phone && <span className="mq4g-hr" />}

          <div className="mq4g-tcx" role="radiogroup" aria-label="Тип цілі">
            {TYPES.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={f.type === t}
                className={f.type === t ? "is-on" : ""}
                onClick={() => pickType(t)}
              >
                {!phone && (
                  <span className="mq4g-tcx-i">
                    <TypeIco t={t} s={16} />
                  </span>
                )}
                <span className="mq4g-tcx-t">
                  <b>{TYPE_LABEL[t]}</b>
                  <span className="mq4g-cap">{SHORT[t]}</span>
                </span>
                {!phone && <TypeViz t={t} />}
              </button>
            ))}
          </div>

          <label className="mq4t-fl">
            <span className="mq4t-lab">
              Назва цілі <b>*</b>
            </span>
            <input
              className={`mq4t-fin${show("name") ? " is-err" : ""}`}
              value={f.name}
              maxLength={80}
              placeholder={
                ladder
                  ? "Наприклад, 1 000 → 100 000"
                  : f.type === "roi"
                    ? "Наприклад, ROI 15% до кінця року"
                    : f.type === "winrate"
                      ? "Наприклад, Вінрейт 60% на CS2"
                      : "Наприклад, Банк 100 000 ₴"
              }
              aria-invalid={!!show("name")}
              onChange={(e) => set({ name: e.target.value })}
            />
            {show("name") && <span className="mq4t-err">{show("name")}</span>}
          </label>
          {isMoney && (
            <div className="mq4g-currow">
              <span className="mq4t-lab">Валюта</span>
              <div className="mq4g-cur" role="group" aria-label="Валюта">
                {(
                  [
                    ["UAH", "₴ Гривня"],
                    ["USD", "$ Долар"],
                  ] as const
                ).map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={f.currency === k}
                    onClick={() => set({ currency: k })}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          )}

          {ladder ? (
            <>
              <div className="mq4g-grid4">
                {field("start", "Старт", sym)}
                {field("target", "Ціль", sym)}
                <label className="mq4t-fl">
                  <span className="mq4t-lab">
                    Мін. коеф. <b>*</b>
                  </span>
                  <input
                    className={`mq4t-fin${show("odds") ? " is-err" : ""}`}
                    inputMode="decimal"
                    value={f.min}
                    onChange={(e) => set({ min: e.target.value })}
                  />
                </label>
                <label className="mq4t-fl">
                  <span className="mq4t-lab">
                    Макс. коеф. <b>*</b>
                  </span>
                  <input
                    className={`mq4t-fin${show("odds") ? " is-err" : ""}`}
                    inputMode="decimal"
                    value={f.max}
                    onChange={(e) => set({ max: e.target.value })}
                  />
                </label>
              </div>
              {show("odds") && <span className="mq4t-err">{show("odds")}</span>}
              <div className="mq4t-fl">
                <span className="mq4t-lab">
                  Якщо крок програно <b>*</b>
                </span>
                <div className="mq4g-modes" role="radiogroup">
                  {(
                    [
                      [
                        "soft",
                        "М’який",
                        "Продовжити зі стартової суми, пройдені кроки зберігаються",
                      ],
                      ["strict", "Жорсткий", "Почати лесенку заново з кроку 1"],
                    ] as const
                  ).map(([k, l, d]) => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={f.mode === k}
                      className={f.mode === k ? "is-on" : ""}
                      onClick={() => set({ mode: k })}
                    >
                      <span className="mq4g-rad" />
                      <span>
                        <b>{l}</b>
                        <span className="mq4g-cap">{d}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              {rulesBox}
              <div className="mq4g-box">
                <span className="mq4g-row">
                  <b>Скільки кроків до цілі</b>
                  <span className="mq4g-cap">залежить від коефіцієнта</span>
                </span>
                {speeds ? (
                  <div className="mq4g-speeds" role="radiogroup">
                    {speeds.map((s, i) => (
                      <button
                        key={s.l}
                        type="button"
                        role="radio"
                        aria-checked={f.speed === i}
                        className={f.speed === i ? "is-on" : ""}
                        onClick={() => set({ speed: i })}
                      >
                        <span className="mq4g-cap">{s.l}</span>
                        <b>
                          {s.steps} {stepWord(s.steps)}
                        </b>
                        <span className="mq4g-cap">
                          коеф. {odds(s.o)} · {s.n}
                        </span>
                        <span className="mq4g-speed-bars">
                          {Array.from(
                            { length: Math.min(s.steps, 20) },
                            (_: unknown, j: number) => (
                              <i
                                key={j}
                                style={{
                                  height: `${12 + (88 * j) / Math.max(Math.min(s.steps, 20) - 1, 1)}%`,
                                }}
                              />
                            ),
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="mq4g-cap">
                    Вкажіть старт, ціль і коефіцієнти — порахуємо кроки.
                  </span>
                )}
                <span className="mq4g-cap is-lh">
                  На кожному кроці ставиться весь банк лесенки. Один програш
                  обнуляє банк кроку — розрахунок плановий і не гарантує
                  результату.
                </span>
              </div>
            </>
          ) : (
            <div className="mq4g-grid2">
              {f.type === "amount"
                ? field(
                    "target",
                    "Цільовий прибуток",
                    sym,
                    "Від нуля на момент старту",
                  )
                : f.type === "roi"
                  ? field(
                      "target",
                      "Цільовий ROI",
                      "%",
                      "Прибуток ÷ сума ставок прив’язаних записів",
                    )
                  : field(
                      "target",
                      "Відсоток перемог",
                      "%",
                      `Оцінка — від ${30} розрахованих записів`,
                    )}
              <div className="mq4t-fl">
                <span className="mq4t-lab">Дедлайн</span>
                <div
                  className="mq4t-gpick mq4g-pick"
                  role="group"
                  aria-label="Дедлайн"
                >
                  <button
                    type="button"
                    aria-pressed={!f.dated}
                    onClick={() => set({ dated: false })}
                  >
                    Без дедлайну
                  </button>
                  <button
                    type="button"
                    aria-pressed={f.dated}
                    onClick={() => set({ dated: true })}
                  >
                    Дата
                  </button>
                </div>
                {f.dated ? (
                  <input
                    type="date"
                    className="mq4t-fin mq4g-date"
                    value={f.deadline}
                    min={inDays(1)}
                    aria-label="Дата дедлайну"
                    onChange={(e) => set({ deadline: e.target.value })}
                  />
                ) : (
                  <span className="mq4t-hint">
                    Додасть прогноз і графік «план / факт»
                  </span>
                )}
              </div>
            </div>
          )}

          {!ladder && rulesBox}
        </div>
        <div className="mq4t-dlg-foot mq4g-cfoot">
          {!phone && (
            <span className="mq4g-cap">
              Створення цілі не додає записів у журнал
            </span>
          )}
          <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          <button
            type="button"
            className="mq4p-btn is-green"
            aria-disabled={tried && bad}
            onClick={submit}
          >
            {ladder ? "Створити лесенку" : "Створити ціль"}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}
