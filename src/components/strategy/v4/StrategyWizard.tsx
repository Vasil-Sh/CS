// Майстер стратегії v4: 1. Основне → 2. Правила → 3. Перевірка
// (макети StCreate / StCreateRules / StCreateReview / StMobileCreate*).
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import type { ActionMode, CS2Strategy } from "@/types/strategy";
import {
  draftFrom,
  emptyDraft,
  strategyFrom,
  type StrategyDraft,
} from "../StrategyDialogs";
import { Ico } from "@/components/goals/v4/GoalsV4Parts";
import { RISK } from "./stratModel";

type Mode = "warning" | "block";
interface Draft extends StrategyDraft {
  roi: string;
  tiltMode: Mode;
  tpl: string;
}
const FORMATS = ["BO1", "BO2", "BO3", "BO5"];
const TYPES = ["Ординар", "Експрес"];
const n = (v: string) => Number(v.trim().replace(",", "."));
const odds2 = (v: number) => v.toFixed(2).replace(".", ",");
const isBlock = (m?: string) => m === "block";

const TPLS: {
  id: string;
  risk: CS2Strategy["riskLevel"] | null;
  title: string;
  sub: string;
  roi: number;
  d: Partial<Draft>;
}[] = [
  {
    id: "low",
    risk: "Low",
    title: "Консервативна",
    sub: "коеф. 1,30–1,80 · BO3 · ординари",
    roi: 8,
    d: {
      name: "Консервативна BO3",
      description: "Обмеження коефіцієнтів і форматів. Лише ординари на BO3.",
      riskLevel: "Low",
      roi: "8",
      on: { odds: true, format: true, type: true, limit: true, tilt: true },
      mode: {
        odds: "block",
        format: "block",
        type: "warning",
        limit: "warning",
      } as Draft["mode"],
      min: "1,30",
      max: "1,80",
      formats: ["BO3"],
      types: ["Ординар"],
      perDay: "4",
      tLoss: "3",
      tMin: "60",
      criteria: ["Аналіз останніх 10 матчів команд"],
    },
  },
  {
    id: "mid",
    risk: "Medium",
    title: "Збалансована",
    sub: "коеф. 1,50–2,50 · BO1/BO3 · 2–3% банку",
    roi: 15,
    d: {
      name: "Збалансована",
      description: "Ординари й експреси з контролем суми ставки.",
      riskLevel: "Medium",
      roi: "15",
      on: { odds: true, format: true, type: false, limit: true, tilt: true },
      mode: {
        odds: "warning",
        format: "warning",
        type: "warning",
        limit: "warning",
      } as Draft["mode"],
      min: "1,50",
      max: "2,50",
      formats: ["BO1", "BO3"],
      types: [],
      perDay: "5",
      tLoss: "3",
      tMin: "60",
      criteria: ["Ставка 2–3% банку"],
    },
  },
  {
    id: "high",
    risk: "High",
    title: "Агресивна",
    sub: "від 2,00 · експреси · андердоги",
    roi: 25,
    d: {
      name: "Агресивна",
      description: "Андердоги й експреси з жорстким тільт-захистом.",
      riskLevel: "High",
      roi: "25",
      on: { odds: true, format: false, type: true, limit: true, tilt: true },
      mode: {
        odds: "warning",
        format: "warning",
        type: "warning",
        limit: "block",
      } as Draft["mode"],
      min: "2,00",
      max: "",
      formats: [],
      types: ["Експрес"],
      perDay: "3",
      tLoss: "2",
      tMin: "120",
      criteria: ["Фокус на андердогах"],
    },
  },
];

const fresh = (primary: boolean): Draft => ({
  ...emptyDraft(),
  roi: "10",
  tiltMode: "block",
  tpl: "",
  primary,
});

function Risk({
  r,
  none,
}: {
  r: CS2Strategy["riskLevel"] | null;
  none?: boolean;
}) {
  const x = r ? RISK[r] : null;
  return (
    <span className={`mq4s-risk is-dark ${x?.cls || ""}`}>
      <span className="mq4s-risk-b" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <i key={i} className={x && i <= x.n ? "is-on" : ""} />
        ))}
      </span>
      {x ? x.label : none ? "Ризик — на ваш вибір" : ""}
    </span>
  );
}

export function StrategyWizard({
  open,
  editing,
  editingPrimary,
  strategies,
  phone,
  onClose,
  onCreate,
  onUpdate,
}: {
  open: boolean;
  editing: CS2Strategy | null;
  editingPrimary: boolean;
  strategies: CS2Strategy[];
  phone?: boolean;
  onClose: () => void;
  onCreate: (s: CS2Strategy, primary: boolean) => Promise<unknown>;
  onUpdate: (
    s: CS2Strategy,
    prev: CS2Strategy,
    primary: boolean,
  ) => Promise<unknown>;
}) {
  const [d, setD] = useState<Draft>(() => fresh(false));
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const noActive = !strategies.some((s) => !s.archived);
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setTried(false);
    setFail("");
    if (editing) {
      const base = draftFrom(editing, editingPrimary);
      const nm = (m: ActionMode | string) =>
        (m === "block" ? "block" : "warning") as ActionMode;
      setD({
        ...base,
        mode: {
          odds: nm(base.mode.odds),
          format: nm(base.mode.format),
          type: nm(base.mode.type),
          limit: nm(base.mode.limit),
        },
        roi: String(editing.expectedROI ?? 0),
        tiltMode: isBlock(editing.activityLimits?.actionMode)
          ? "block"
          : "warning",
        tpl: "",
        min: base.min ? odds2(n(base.min)) : "",
        max: base.max ? odds2(n(base.max)) : "",
      });
    } else setD(fresh(noActive));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing]);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const on = (k: keyof Draft["on"], v: boolean) =>
    setD((x) => ({ ...x, on: { ...x.on, [k]: v } }));
  const mode = (k: keyof Draft["mode"], v: Mode) =>
    setD((x) => ({ ...x, mode: { ...x.mode, [k]: v as ActionMode } }));
  const tog = (arr: string[], v: string) =>
    arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];

  // ── validation per step ──
  const e1: Record<string, string> = {};
  if (!d.name.trim()) e1.name = "Вкажіть назву стратегії.";
  else if (
    strategies.some(
      (s) =>
        s !== editing &&
        s.name.trim().toLocaleLowerCase() === d.name.trim().toLocaleLowerCase(),
    )
  )
    e1.name = "Стратегія з такою назвою вже існує.";
  if (!d.roi.trim() || !Number.isFinite(n(d.roi)))
    e1.roi = "Вкажіть число, наприклад 8.";
  if (!editing && strategies.length >= 25) e1.name = "Максимум 25 стратегій.";
  const e2: Record<string, string> = {};
  const int = (v: string) => Number.isSafeInteger(n(v)) && n(v) > 0;
  if (d.on.odds) {
    const a = d.min.trim() ? n(d.min) : null;
    const b = d.max.trim() ? n(d.max) : null;
    if (a == null && b == null) e2.odds = "Вкажіть хоча б одну межу.";
    else if ((a != null && !(a > 1)) || (b != null && !(b > 1)))
      e2.odds = "Коефіцієнт має бути більшим за 1.";
    else if (a != null && b != null && a > b)
      e2.odds = "«Від» має бути не більшим за «До».";
  }
  if (d.on.format && !d.formats.length)
    e2.format = "Оберіть хоча б один формат.";
  if (d.on.type && !d.types.length) e2.type = "Оберіть хоча б один тип.";
  if (d.on.limit && !int(d.perDay)) e2.limit = "Ціле число більше нуля.";
  if (d.on.tilt && !(int(d.tLoss) && int(d.tMin)))
    e2.tilt = "Цілі числа більше нуля.";
  const errs = step === 0 ? e1 : step === 1 ? e2 : { ...e1, ...e2 };
  const show = (k: string) => (tried ? errs[k] : undefined);

  const strat = useMemo(() => {
    const s = strategyFrom(d, editing || undefined);
    s.expectedROI = Number.isFinite(n(d.roi)) ? n(d.roi) : 0;
    if (s.activityLimits)
      s.activityLimits.actionMode = d.tiltMode as ActionMode;
    return s;
  }, [d, editing]);

  const rules = useMemo(() => {
    const out: { t: string; m: "block" | "warning" | "remind" }[] = [];
    if (d.on.odds && (d.min.trim() || d.max.trim()))
      out.push({
        t: `Коефіцієнт ${d.min.trim() || "…"} – ${d.max.trim() || "…"}`,
        m: isBlock(d.mode.odds) ? "block" : "warning",
      });
    if (d.on.format && d.formats.length)
      out.push({
        t: `Лише ${d.formats.join(" · ")}`,
        m: isBlock(d.mode.format) ? "block" : "warning",
      });
    if (d.on.type && d.types.length)
      out.push({
        t:
          d.types.length === 1
            ? d.types[0] === "Ординар"
              ? "Лише ординари"
              : "Лише експреси"
            : "Ординари й експреси",
        m: isBlock(d.mode.type) ? "block" : "warning",
      });
    if (d.on.limit)
      out.push({
        t: `До ${d.perDay} ставок на день`,
        m: isBlock(d.mode.limit) ? "block" : "warning",
      });
    if (d.on.tilt)
      out.push({
        t: `${d.tLoss} програші → пауза ${d.tMin} хв`,
        m: d.tiltMode,
      });
    d.criteria
      .filter((c) => c.trim())
      .forEach((c) => out.push({ t: c.trim(), m: "remind" }));
    return out;
  }, [d]);

  const next = () => {
    setTried(true);
    if (Object.keys(errs).length) return;
    setTried(false);
    setStep((x) => Math.min(2, x + 1));
  };
  const save = async () => {
    setTried(true);
    if (Object.keys({ ...e1, ...e2 }).length) {
      setStep(Object.keys(e1).length ? 0 : 1);
      return;
    }
    setBusy(true);
    setFail("");
    try {
      if (editing) await onUpdate(strat, editing, d.primary);
      else await onCreate(strat, d.primary);
      onClose();
    } catch (err) {
      setFail(
        err instanceof Error
          ? err.message
          : "Не вдалося зберегти. Спробуйте ще раз.",
      );
    } finally {
      setBusy(false);
    }
  };

  const toggle = (
    v: boolean,
    onChange: (v: boolean) => void,
    label: string,
  ) => (
    <button
      type="button"
      role="switch"
      aria-checked={v}
      aria-label={label}
      className={`mq4w-sw${v ? " is-on" : ""}`}
      onClick={() => onChange(!v)}
    >
      <i />
    </button>
  );
  const modeSeg = (m: Mode | undefined, onChange: (m: Mode) => void) => (
    <span className="mq4w-mode" role="group" aria-label="Режим правила">
      <button
        type="button"
        aria-pressed={!isBlock(m)}
        className="is-warn"
        onClick={() => onChange("warning")}
      >
        ⚠ Попереджати
      </button>
      <button
        type="button"
        aria-pressed={isBlock(m)}
        className="is-block"
        onClick={() => onChange("block")}
      >
        ⛔ Блокувати
      </button>
    </span>
  );
  const ruleCard = (
    k: keyof Draft["on"],
    title: string,
    sub: string,
    m: Mode | undefined,
    onMode: (m: Mode) => void,
    body: ReactNode,
  ) => (
    <div
      className={`mq4w-rule${d.on[k] ? " is-on" : ""}${d.on[k] && isBlock(m) ? " is-block" : d.on[k] ? " is-warn" : ""}`}
    >
      <span className="mq4w-rule-h">
        {toggle(d.on[k], (v) => on(k, v), title)}
        <span>
          <b>{title}</b>
          <span className="mq4s-cap">{sub}</span>
        </span>
        {d.on[k] && !phone && modeSeg(m, onMode)}
      </span>
      {d.on[k] && phone && modeSeg(m, onMode)}
      {d.on[k] && body}
      {d.on[k] &&
        show(k === "format" ? "format" : k === "type" ? "type" : k) && (
          <span className="mq4t-err">
            {show(k === "format" ? "format" : k === "type" ? "type" : k)}
          </span>
        )}
    </div>
  );
  const field = (
    label: string,
    v: string,
    onChange: (v: string) => void,
    sfx?: string,
    err?: boolean,
  ) => (
    <label className="mq4t-fl">
      <span className="mq4s-cap">{label}</span>
      <span className="mq4w-sfx">
        <input
          className={`mq4t-fin${err ? " is-err" : ""}`}
          inputMode="decimal"
          value={v}
          onChange={(e) => onChange(e.target.value)}
        />
        {sfx && <span>{sfx}</span>}
      </span>
    </label>
  );

  const titles = editing
    ? ["Основне", "Правила стратегії", "Перевірте зміни"]
    : phone
      ? ["Основне", "Правила стратегії", "Перевірте стратегію"]
      : ["Створити стратегію", "Правила стратегії", "Перевірте стратегію"];
  const sup = editing
    ? `Редагування · крок ${step + 1} з 3`
    : phone
      ? `Нова стратегія · крок ${step + 1} з 3`
      : step === 1 && d.name.trim()
        ? d.name.trim()
        : "Нова стратегія";

  // a sample record outside the odds rule, for the preview
  const sample = useMemo(() => {
    const a = d.min.trim() ? n(d.min) : null;
    const b = d.max.trim() ? n(d.max) : null;
    if (!d.on.odds || (a == null && b == null)) return null;
    const o =
      b != null
        ? Math.round((b + 0.35) * 100) / 100
        : Math.max(1.05, (a as number) - 0.2);
    return { o, a, b, block: isBlock(d.mode.odds) };
  }, [d]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg mq4w" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head">
            {!phone && (
              <span className="mq4t-dlg-ico mq4w-ico">
                {editing ? "✎" : "+"}
              </span>
            )}
            <span>
              <span className="mq4t-lab is-xs">{sup}</span>
              <DialogTitle>{titles[step]}</DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              <Ico n="close" />
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-sr">
            Три кроки: основне, правила, перевірка
          </DialogDescription>
          <div className="mq4w-steps" aria-label={`Крок ${step + 1} з 3`}>
            {["Основне", "Правила", "Перевірка"].map((l, i) => (
              <button
                key={l}
                type="button"
                className={i < step ? "is-done" : i === step ? "is-on" : ""}
                disabled={i > step}
                onClick={() => i < step && setStep(i)}
              >
                <i />
                <span>
                  {i < step && !phone ? "✓ " : ""}
                  {i + 1}. {l}
                </span>
              </button>
            ))}
          </div>

          {step === 0 && (
            <>
              <span className="mq4s-row">
                <span className="mq4s-lab">Почати з шаблону</span>
                <span className="mq4s-cap">усі поля можна змінити</span>
              </span>
              <div className="mq4w-tpls">
                {TPLS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={d.tpl === t.id ? "is-on" : ""}
                    onClick={() =>
                      setD((x) => ({
                        ...x,
                        ...t.d,
                        tpl: t.id,
                        primary: x.primary,
                      }))
                    }
                  >
                    <span className="mq4w-tpl-h">
                      <Risk r={t.risk} />
                      {phone && (
                        <span className="mq4s-cap">план ROI {t.roi}%</span>
                      )}
                    </span>
                    <b>{t.title}</b>
                    <span className="mq4s-cap">
                      {t.sub}
                      {!phone && ` · ROI ${t.roi}%`}
                    </span>
                  </button>
                ))}
                {phone && (
                  <button
                    type="button"
                    className={`is-zero${d.tpl === "zero" ? " is-on" : ""}`}
                    onClick={() =>
                      setD((x) => ({
                        ...fresh(x.primary),
                        name: x.name,
                        tpl: "zero",
                      }))
                    }
                  >
                    <span className="mq4w-tpl-h">
                      <Risk r={null} none />
                    </span>
                    <b>З нуля</b>
                    <span className="mq4s-cap">
                      Власні правила й критерії — коли жоден шаблон не підходить
                    </span>
                  </button>
                )}
              </div>
              <label className="mq4t-fl">
                <span className="mq4t-lab">
                  Назва стратегії <b>*</b>
                </span>
                <input
                  className={`mq4t-fin${show("name") ? " is-err" : ""}`}
                  value={d.name}
                  maxLength={60}
                  placeholder="Наприклад, Консервативна BO3"
                  onChange={(e) => set({ name: e.target.value })}
                />
                {show("name") ? (
                  <span className="mq4t-err">{show("name")}</span>
                ) : (
                  phone && (
                    <span className="mq4t-hint">
                      Видно у формі запису та в аналітиці
                    </span>
                  )
                )}
              </label>
              <label className="mq4t-fl">
                <span className="mq4t-lab">
                  Опис{phone ? " · необов’язково" : ""}
                </span>
                <textarea
                  className="mq4t-fta"
                  rows={2}
                  maxLength={240}
                  value={d.description}
                  placeholder="Коротко: на що ставите й чого уникаєте"
                  onChange={(e) => set({ description: e.target.value })}
                />
              </label>
              <div className="mq4w-grid2 is-risk">
                <div className="mq4t-fl">
                  <span className="mq4t-lab">Рівень ризику</span>
                  <span
                    className="mq4w-risk"
                    role="radiogroup"
                    aria-label="Рівень ризику"
                  >
                    {(["Low", "Medium", "High"] as const).map((r, i) => (
                      <button
                        key={r}
                        type="button"
                        role="radio"
                        aria-checked={d.riskLevel === r}
                        className={`${RISK[r].cls}${d.riskLevel === r ? " is-on" : ""}`}
                        onClick={() => set({ riskLevel: r })}
                      >
                        <span className="mq4s-risk-b" aria-hidden="true">
                          {[1, 2, 3].map((j) => (
                            <i key={j} className={j <= i + 1 ? "is-on" : ""} />
                          ))}
                        </span>
                        {["Низький", "Середній", "Високий"][i]}
                      </button>
                    ))}
                  </span>
                  <span className="mq4t-hint">
                    Ваша оцінка ризику, не прогноз
                  </span>
                </div>
                <label className="mq4t-fl">
                  <span className="mq4t-lab">Очікуваний ROI</span>
                  <span className="mq4w-sfx">
                    <input
                      className={`mq4t-fin${show("roi") ? " is-err" : ""}`}
                      inputMode="decimal"
                      value={d.roi}
                      onChange={(e) => set({ roi: e.target.value })}
                    />
                    <span>%</span>
                  </span>
                  {show("roi") ? (
                    <span className="mq4t-err">{show("roi")}</span>
                  ) : (
                    <span className="mq4t-hint">Порівнюватимемо з фактом</span>
                  )}
                </label>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <span className="mq4s-cap is-lh mq4w-lead">
                {!phone && "Увімкніть потрібні правила. "}
                <b className="is-a">Попереджати</b> — запис можна зберегти після
                підтвердження. <b className="is-r">Блокувати</b> — запис
                збережеться поза стратегією.
              </span>
              {ruleCard(
                "odds",
                "Коефіцієнти",
                "Порожнє поле — без обмеження",
                d.mode.odds as Mode,
                (m) => mode("odds", m),
                <div className="mq4w-grid2 is-keep">
                  {field(
                    "Від",
                    d.min,
                    (v) => set({ min: v }),
                    undefined,
                    !!show("odds"),
                  )}
                  {field(
                    "До",
                    d.max,
                    (v) => set({ max: v }),
                    undefined,
                    !!show("odds"),
                  )}
                </div>,
              )}
              {ruleCard(
                "format",
                "Формати матчів",
                "Які формати дозволені",
                d.mode.format as Mode,
                (m) => mode("format", m),
                <span className="mq4w-picks">
                  {FORMATS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={d.formats.includes(f)}
                      onClick={() => set({ formats: tog(d.formats, f) })}
                    >
                      {d.formats.includes(f) && !phone ? "✓ " : ""}
                      {f}
                    </button>
                  ))}
                </span>,
              )}
              {ruleCard(
                "type",
                "Типи ставок",
                "Ординари, експреси",
                d.mode.type as Mode,
                (m) => mode("type", m),
                <span className="mq4w-picks">
                  {TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={d.types.includes(t)}
                      onClick={() => set({ types: tog(d.types, t) })}
                    >
                      {d.types.includes(t) && !phone ? "✓ " : ""}
                      {t}
                    </button>
                  ))}
                </span>,
              )}
              {ruleCard(
                "limit",
                "Ліміт на день",
                "Скільки записів за стратегією на день",
                d.mode.limit as Mode,
                (m) => mode("limit", m),
                <div className="mq4w-grid2 is-keep">
                  {field(
                    "Ставок на день, до",
                    d.perDay,
                    (v) => set({ perDay: v }),
                    undefined,
                    !!show("limit"),
                  )}
                </div>,
              )}
              {ruleCard(
                "tilt",
                "Тільт-захист",
                "Пауза після серії програшів",
                d.tiltMode,
                (m) => set({ tiltMode: m }),
                <div className="mq4w-grid2 is-keep">
                  {field(
                    "Після програшів поспіль",
                    d.tLoss,
                    (v) => set({ tLoss: v }),
                    undefined,
                    !!show("tilt"),
                  )}
                  {field(
                    "Пауза",
                    d.tMin,
                    (v) => set({ tMin: v }),
                    "хв",
                    !!show("tilt"),
                  )}
                </div>,
              )}
              <div className="mq4t-fl">
                <span className="mq4t-lab">Власні критерії</span>
                {d.criteria.map((c, i) => (
                  <span key={i} className="mq4w-crit">
                    <input
                      className="mq4t-fin"
                      value={c}
                      maxLength={120}
                      placeholder="Наприклад, аналіз останніх 10 матчів"
                      aria-label={`Критерій ${i + 1}`}
                      onChange={(e) =>
                        set({
                          criteria: d.criteria.map((x, j) =>
                            j === i ? e.target.value : x,
                          ),
                        })
                      }
                    />
                    <button
                      type="button"
                      aria-label="Прибрати критерій"
                      onClick={() =>
                        set({ criteria: d.criteria.filter((_, j) => j !== i) })
                      }
                    >
                      ✕
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  className="mq4w-addc"
                  disabled={d.criteria.length >= 8}
                  onClick={() => set({ criteria: [...d.criteria, ""] })}
                >
                  + Додати критерій
                </button>
                <span className="mq4t-hint">
                  Не перевіряються автоматично — показуємо як нагадування у
                  формі запису
                </span>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="mq4w-sum">
                <span className="mq4s-row">
                  <span className="mq4w-sum-r">
                    <Risk r={d.riskLevel} />
                    {!phone && (
                      <span className="mq4s-cap">план ROI {d.roi || 0}%</span>
                    )}
                  </span>
                  <button
                    type="button"
                    className="mq4w-link"
                    onClick={() => setStep(0)}
                  >
                    Змінити
                  </button>
                </span>
                <b>{d.name.trim() || "Без назви"}</b>
                <span className="mq4s-cap">
                  {phone ? `план ROI ${d.roi || 0}%` : ""}
                  {phone && d.description.trim() ? " · " : ""}
                  {d.description.trim()}
                </span>
              </div>
              <span className="mq4s-row">
                <span className="mq4s-lab">
                  {rules.length}{" "}
                  {rules.length === 1
                    ? "правило"
                    : rules.length >= 2 && rules.length <= 4
                      ? "правила"
                      : "правил"}
                </span>
                <button
                  type="button"
                  className="mq4w-link"
                  onClick={() => setStep(1)}
                >
                  Змінити
                </button>
              </span>
              <div className="mq4w-rlist">
                {rules.map((r, i) => (
                  <span key={i} className="mq4w-rrow">
                    <span>{r.t}</span>
                    <em className={`is-${r.m}`}>
                      {r.m === "block"
                        ? "⛔ Блокує"
                        : r.m === "warning"
                          ? "⚠ Попереджає"
                          : "Нагадування"}
                    </em>
                  </span>
                ))}
                {!rules.length && (
                  <span className="mq4s-cap">
                    Правил немає — стратегія лише рахуватиме ROI.
                  </span>
                )}
              </div>
              {sample && (
                <div className="mq4w-prev">
                  <span className="mq4w-prev-h">
                    Так це виглядатиме у формі «Додати запис»
                  </span>
                  <span className="mq4w-prev-f">
                    <span>
                      Стратегія: <b>{d.name.trim() || "—"}</b>
                    </span>
                    <span
                      className={`mq4w-prev-o${sample.block ? " is-block" : " is-warn"}`}
                    >
                      {odds2(sample.o)}
                    </span>
                  </span>
                  <span
                    className={`mq4w-prev-m${sample.block ? " is-block" : " is-warn"}`}
                  >
                    <b>
                      Коефіцієнт {odds2(sample.o)} поза правилом{" "}
                      {sample.a != null ? odds2(sample.a) : "…"}–
                      {sample.b != null ? odds2(sample.b) : "…"}.
                    </b>{" "}
                    {sample.block
                      ? "Запис збережеться поза цією стратегією."
                      : "Запис можна зберегти після підтвердження."}
                  </span>
                </div>
              )}
              <button
                type="button"
                role="switch"
                aria-checked={d.primary}
                className="mq4w-tog"
                disabled={noActive && !editing}
                onClick={() => set({ primary: !d.primary })}
              >
                <span className={`mq4w-sw${d.primary ? " is-on" : ""}`}>
                  <i />
                </span>
                <span>
                  <b>Зробити основною</b>
                  <span className="mq4s-cap">
                    {noActive && !editing
                      ? "Перша стратегія завжди основна"
                      : "Підставлятиметься у формі запису за замовчуванням"}
                  </span>
                </span>
              </button>
              {fail && <span className="mq4t-err">{fail}</span>}
            </>
          )}
        </div>
        <div className="mq4t-dlg-foot mq4w-foot">
          {!phone &&
            (step === 0 ? (
              <span className="mq4s-cap">Крок 1 з 3</span>
            ) : (
              <button
                type="button"
                className="mq4w-back"
                onClick={() => setStep(step - 1)}
              >
                ← Назад
              </button>
            ))}
          {phone && step > 0 ? (
            <button
              type="button"
              className="mq4p-btn is-outline"
              onClick={() => setStep(step - 1)}
            >
              ← Назад
            </button>
          ) : (
            <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          )}
          {step < 2 ? (
            <button type="button" className="mq4p-btn is-green" onClick={next}>
              {step === 0 ? "Далі: правила →" : "Далі: перевірка →"}
            </button>
          ) : (
            <button
              type="button"
              className="mq4p-btn is-green"
              disabled={busy}
              onClick={save}
            >
              {busy
                ? "Зберігаємо…"
                : editing
                  ? "Зберегти зміни"
                  : "Створити стратегію"}
            </button>
          )}
        </div>
      </SwipeSheet>
    </Dialog>
  );
}
