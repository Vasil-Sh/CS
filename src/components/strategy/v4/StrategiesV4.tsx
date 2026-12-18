// Стратегії v4 (макети StDark / StWide / StEmpty / StMobile / StMobileEmpty / StMobileDetail / StDelete).
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useStrategies } from "@/hooks/useStrategies";
import type { ActionMode, CS2Strategy } from "@/types/strategy";
import {
  checkRecord,
  recordInput,
  recordsWithout,
  LOW_DATA,
  rulesOf,
} from "../strategyView";
import { toast } from "sonner";
import { openFeedback } from "@/components/shell/FeedbackDialog";
import { StrategyWizard } from "./StrategyWizard";
import {
  RISK,
  SORTS,
  TEMPLATES,
  betW,
  codeLabel,
  ddmm,
  dayMonth,
  keyOf,
  matchShort,
  ruleRows,
  odds2,
  pickOf,
  recW,
  resultLetter,
  sPct,
  sUah,
  sortVms,
  stratVm,
  withMode,
  type RuleRow,
  type SortKey,
  type StratVm,
} from "./stratModel";
import {
  BindRecordsDialog,
  StrategyDetailSheet,
  StrategyRemoveDialog,
} from "./StrategiesV4Dialogs";
import "@/components/profile/v4/ProfileV4.css";
import "@/components/telegram/v4/TelegramV4.css";
import "@/components/analytics/TelegramDashboard.css";
import "@/components/goals/GoalsScreen.css";
import "../StrategiesScreen.css";
import "./StrategiesV4.css";

const PHONE = "(max-width: 640px)";
const plural = (n: number, a: string, b: string, c: string) => {
  const m10 = n % 10,
    m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return a;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return b;
  return c;
};
const plRules = (n: number) => plural(n, "правило", "правила", "правил");
const plRecs = (n: number) => plural(n, "запис", "записи", "записів");
const ruleCount = (s: CS2Strategy) => ruleRows(rulesOf(s), []).length;
function useIsPhone() {
  const [p, setP] = useState(
    () => typeof window !== "undefined" && !!window.matchMedia?.(PHONE).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia?.(PHONE);
    if (!mq) return;
    const on = () => setP(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return p;
}

const FOOT =
  "Минулі результати не гарантують майбутніх. MatchIQ — інструмент обліку, не букмекер: не приймає ставки. 21+ · Відповідальна гра: ліміти в Профілі.";
export const MODE: Record<string, { l: string; s: string; cls: string }> = {
  block: { l: "Жорстке", s: "Блокує", cls: "is-block" },
  warning: { l: "Попереджає", s: "Попереджає", cls: "is-warn" },
  remind: { l: "Нагадує", s: "Нагадує", cls: "is-remind" },
};

export function RiskChip({
  r,
  dark,
}: {
  r: CS2Strategy["riskLevel"];
  dark?: boolean;
}) {
  const x = RISK[r] || RISK.Medium;
  return (
    <span className={`mq4s-risk ${x.cls}${dark ? " is-dark" : ""}`}>
      <span className="mq4s-risk-b" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <i key={i} className={i <= x.n ? "is-on" : ""} />
        ))}
      </span>
      {x.label}
    </span>
  );
}

export default function StrategiesV4() {
  const h = useStrategies();
  const navigate = useNavigate();
  const phone = useIsPhone();
  const [tab, setTab] = useState<"active" | "arch">("active");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("profit");
  const [selKey, setSelKey] = useState<string | null>(null);
  // undefined → the primary card starts open on phones
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CS2Strategy | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [removeOf, setRemoveOf] = useState<CS2Strategy | null>(null);
  const [bindOpen, setBindOpen] = useState(false);

  const vms = useMemo(
    () => h.strategies.map((s) => stratVm(s, h.bets, h.isPrimary(s))),
    [h.strategies, h.bets, h.isPrimary],
  );
  const active = vms.filter((v) => !v.s.archived);
  const arch = vms.filter((v) => v.s.archived);
  const primary = active.find((v) => v.primary) || null;
  const pool = tab === "active" ? active : arch;
  const ql = q.trim().toLowerCase();
  const shown = sortVms(
    pool.filter((v) => !ql || v.s.name.toLowerCase().includes(ql)),
    sort,
  );
  const sel =
    vms.find((v) => v.key === selKey) ||
    primary ||
    shown[0] ||
    active[0] ||
    null;
  const focus = primary || active[0] || null;
  const without = recordsWithout(h.bets);
  const noData = h.strategies.length === 0;
  const empty = !h.loading && !h.error && noData;
  const sheetVm = vms.find((v) => v.key === sheet) || null;

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (s: CS2Strategy) => {
    setEditing(s);
    setFormOpen(true);
  };
  const addRecord = (s?: CS2Strategy) => {
    if (s && !h.isPrimary(s))
      try {
        sessionStorage.setItem("mq_prefill_strategy", s.name);
      } catch {
        /* the strategy is picked by hand */
      }
    navigate("/app/my-bets?tab=add");
  };
  const setMode = (v: StratVm, row: RuleRow, mode: ActionMode) => {
    if (row.mode === mode || row.mode === "remind" || row.key === "tilt")
      return;
    h.patch(
      v.s,
      withMode(v.s, row.key, mode),
      `«${row.title}» — ${MODE[mode].l.toLowerCase()}`,
    );
  };

  const dialogs = (
    <>
      <StrategyWizard
        open={formOpen}
        phone={phone}
        editing={editing}
        editingPrimary={editing ? h.isPrimary(editing) : false}
        strategies={h.strategies}
        onClose={() => setFormOpen(false)}
        onCreate={async (s, pr) => {
          const saved = await h.create(s, pr, true);
          setSelKey(keyOf(saved));
          setTab("active");
          const n = ruleCount(saved);
          toast.success(`Стратегію «${saved.name}» створено`, {
            description: `${n} ${plRules(n)}.${h.isPrimary(saved) || pr ? " Вона тепер основна у формі запису." : ""}`,
            action: { label: "Додати запис", onClick: () => addRecord(saved) },
            classNames: { actionButton: "mq-toast-link" },
            duration: 4000,
          });
        }}
        onUpdate={async (s, prev, pr) => {
          await h.update(s, prev, pr, true);
          toast.success("Правила оновлено", {
            description:
              "Нові правила діють для записів з цього моменту. Старі не перераховуємо.",
            duration: 4000,
          });
        }}
      />
      <StrategyDetailSheet
        vm={phone ? sheetVm : null}
        onClose={() => setSheet(null)}
        onMode={setMode}
        onRecords={() => navigate("/app/my-bets")}
        onEdit={(s) => {
          setSheet(null);
          openEdit(s);
        }}
        onRemove={(s) => {
          setSheet(null);
          setRemoveOf(s);
        }}
        onPrimary={(s) => h.togglePrimary(s)}
      />
      <BindRecordsDialog
        open={bindOpen}
        records={without}
        strategies={active.map((v) => v.s)}
        suggest={(b) => {
          const fit = active.find(
            (v) => !checkRecord(rulesOf(v.s), recordInput(b)).length,
          );
          return (fit || primary || active[0])?.s.name || "";
        }}
        onClose={() => setBindOpen(false)}
        onBind={(pairs) => {
          setBindOpen(false);
          h.bindRecords(pairs);
          const left = without.length - pairs.length;
          const tail = left
            ? ` Ще ${left} ${recW(left)} без стратегії.`
            : " Записів без стратегії більше немає.";
          const first = pairs[0];
          const target = active.find((v) => v.s.name === first.strategy);
          const view = target
            ? {
                label: "Переглянути",
                onClick: () => {
                  setTab("active");
                  setSelKey(target.key);
                  setOpen(target.key);
                },
              }
            : undefined;
          if (pairs.length === 1)
            toast.success("Запис прив’язано", {
              description: `«${first.bet.team1 || matchShort(first.bet)} — ${pickOf(first.bet) || "прогноз"}» тепер у «${first.strategy}».${tail}`,
              action: view,
              classNames: { actionButton: "mq-toast-link" },
              duration: 4000,
            });
          else
            toast.success(`${pairs.length} ${recW(pairs.length)} прив’язано`, {
              description: `Вони тепер у статистиці стратегій.${tail}`,
              action: view,
              classNames: { actionButton: "mq-toast-link" },
              duration: 4000,
            });
        }}
      />
      <StrategyRemoveDialog
        s={removeOf}
        n={removeOf ? vms.find((v) => v.s === removeOf)?.recs.length || 0 : 0}
        onClose={() => setRemoveOf(null)}
        onArchive={(s) => {
          const n = vms.find((v) => v.s === s)?.recs.length || 0;
          const next = h.setArchived(s, true, true);
          setRemoveOf(null);
          toast.success(`«${s.name}» в архіві`, {
            description: n
              ? `Статистика й ${n} ${plRecs(n)} збережені.`
              : "Статистика збережена.",
            action: {
              label: "Повернути",
              onClick: () => h.setArchived(next, false),
            },
            classNames: { actionButton: "mq-toast-link" },
            duration: 4000,
          });
        }}
        onDelete={(s) => {
          h.remove(s);
          setRemoveOf(null);
          setSelKey(null);
        }}
      />
    </>
  );

  /* ── Focus (dark) ── */
  const recChips = (v: StratVm) => (
    <div className="mq4s-recs">
      {v.recs.slice(0, 4).map((b, i) => {
        const bad = v.checks.find((x) => x.b === b)?.codes.length;
        const l = resultLetter(b);
        return (
          <span
            key={b.id || i}
            className={`mq4s-rec${l === "…" ? " is-wait" : ""}${bad ? " is-bad" : ""}`}
          >
            <i className={l === "В" ? "is-w" : l === "П" ? "is-l" : ""}>{l}</i>
            {ddmm(new Date(b.date).getTime())} ·{" "}
            {matchShort(b).split(" vs ")[0]} {pickOf(b).slice(0, 14)}
            {b.result === "Pending" ? " · очікує" : ` · ${sUah(b.profit || 0)}`}
            {bad ? " · проти умови" : ""}
          </span>
        );
      })}
      {!v.recs.length && (
        <span className="mq4s-cap">
          Записів ще немає — виберіть стратегію у формі «Додати запис».
        </span>
      )}
    </div>
  );
  const segs = (n: number, of: number, cls = "") => (
    <span className="mq4s-segs" aria-hidden="true">
      {Array.from({ length: Math.min(of, 10) }, (_, i) => (
        <i key={i} className={i < n ? `is-on ${cls}` : ""} />
      ))}
    </span>
  );
  const tiles = (v: StratVm) => {
    const lim = v.rules.limit?.perDay;
    const tl = v.rules.tilt?.losses;
    const m = v.month;
    const mTotal = Math.max(1, m.ok + m.pending + m.bad);
    return (
      <div className="mq4s-tiles">
        <span className="mq4s-tile">
          <span className="mq4s-cap">Ставок сьогодні</span>
          <b>
            {v.today}
            {lim ? <small> з {lim}</small> : null}
          </b>
          {lim ? segs(v.today, lim, v.today > lim ? "is-r" : "") : <span />}
          <span className="mq4s-cap">
            {lim ? `ліміт стратегії · ${betW(lim)} на день` : "ліміт не задано"}
          </span>
        </span>
        <span className="mq4s-tile">
          <span className="mq4s-cap">Програші поспіль</span>
          <b>
            {v.streak}
            {tl ? <small> з {tl}</small> : null}
          </b>
          {tl ? segs(v.streak, tl, "is-r") : <span />}
          <span className="mq4s-cap">
            {v.tiltOn
              ? "тільт-пауза активна"
              : tl
                ? `на ${tl}-му — попередимо й запропонуємо паузу`
                : "тільт-захист вимкнено"}
          </span>
        </span>
        <span className="mq4s-tile">
          <span className="mq4s-cap">Цього місяця</span>
          <b className={m.profit > 0 ? "is-g" : m.profit < 0 ? "is-r" : ""}>
            {sUah(m.profit)}
          </b>
          <span className="mq4s-mbar" aria-hidden="true">
            <i className="is-ok" style={{ flex: m.ok / mTotal || 0 }} />
            <i className="is-wait" style={{ flex: m.pending / mTotal || 0 }} />
            <i className="is-bad" style={{ flex: m.bad / mTotal || 0 }} />
            {!m.ok && !m.pending && !m.bad && <i style={{ flex: 1 }} />}
          </span>
          <span className="mq4s-cap">
            {m.ok} за правилами
            {m.pending ? ` · ${m.pending} очікує` : ""}
            {m.bad ? ` · ${m.bad} проти умов` : ""}
          </span>
        </span>
      </div>
    );
  };
  const roiTxt = (v: StratVm) => (v.st.roi == null ? "—" : sPct(v.st.roi));
  const focusCard = (v: StratVm) => (
    <section className="mq4t-card mq4s-focus" aria-labelledby="mq4s-fh">
      {phone && (
        <span className="mq4s-chips">
          <RiskChip r={v.s.riskLevel} dark />
          {v.primary && (
            <span className="mq4s-gk is-sel">★ Основна стратегія</span>
          )}
        </span>
      )}
      <div className="mq4s-focus-top">
        <span className="mq4s-focus-t">
          {!phone && (
            <span className="mq4s-chips">
              <RiskChip r={v.s.riskLevel} dark />
              {v.primary && (
                <span className="mq4s-gk is-sel">★ Основна стратегія</span>
              )}
            </span>
          )}
          {phone ? (
            <button
              type="button"
              className="mq4s-mname"
              onClick={() => setSheet(v.key)}
            >
              <h2 id="mq4s-fh">
                {v.s.name}
                {"\u00a0"}
                <span className="mq4s-mchev" aria-hidden="true">
                  ›
                </span>
              </h2>
            </button>
          ) : (
            <h2 id="mq4s-fh">{v.s.name}</h2>
          )}
          <span className="mq4s-cap">
            {v.primary
              ? "Підставляється у форму запису автоматично"
              : v.s.description || "Оберіть її у формі запису"}
          </span>
        </span>
        <span className="mq4s-focus-big">
          <span
            className={`mq4s-num${(v.st.roi ?? 0) < 0 ? " is-r" : (v.st.roi ?? 0) > 0 ? " is-g" : ""}`}
          >
            {roiTxt(v)}
          </span>
          <span className="mq4s-cap">
            {phone
              ? `${Math.min(v.st.settled, LOW_DATA)} з ${LOW_DATA}`
              : `ROI ${v.early ? "попередньо" : ""} · план ${v.plan}%`}
            {v.early && <b className="mq4s-gold"> · рано судити</b>}
          </span>
        </span>
      </div>
      <span className="mq4s-row">
        <span className="mq4s-lab">Записи стратегії</span>
        <span className="mq4s-cap">
          {v.st.wins} В · {v.st.losses} П · {v.st.pending} очікує
          {!phone && v.early ? ` · висновки після ${LOW_DATA}` : ""}
        </span>
      </span>
      {recChips(v)}
      {tiles(v)}
      {!phone && (
        <div className="mq4s-first">
          <span className="mq4s-row">
            <span>
              {v.early ? "До перших висновків" : "Порівняння з планом"}
            </span>
            <b>
              {Math.min(v.st.settled, LOW_DATA)} / {LOW_DATA} розрахованих
            </b>
          </span>
          {segs(Math.min(v.st.settled, LOW_DATA), LOW_DATA * 1, "is-grey")}
          <span className="mq4s-cap">
            {v.early
              ? `Поки ${roiTxt(v)} — це ${v.st.settled} ${betW(v.st.settled)}, а не результат стратегії. Порівняння з планом ${v.plan}% — після ${LOW_DATA} розрахованих.`
              : `ROI ${roiTxt(v)} при плані ${v.plan}% — ${(v.st.roi ?? 0) >= v.plan ? "стратегія тримає план" : "нижче плану, варто переглянути правила"}.`}
          </span>
        </div>
      )}
    </section>
  );

  const nextPanel = (v: StratVm) => {
    const r = v.rules;
    const lim = r.limit?.perDay;
    const left = lim ? Math.max(0, lim - v.today) : null;
    const can = !v.tiltOn && left !== 0;
    const kv = (k: string, val: ReactNode, cls = "") => (
      <span className={`mq4s-kv ${cls}`} key={k}>
        <span>{k}</span>
        <b>{val}</b>
      </span>
    );
    const modeTxt = (m?: string) =>
      m
        ? ` · ${MODE[m === "block" ? "block" : "warning"].l.toLowerCase()}`
        : "";
    return (
      <section
        className={`mq4s-next${phone ? " is-phone" : ""} mq4t-card`}
        aria-label="Перед наступною ставкою"
      >
        <span className="mq4s-next-h">
          <span>Перед наступною ставкою</span>
          {phone ? (
            <span className={`mq4s-can${can ? "" : " is-no"}`}>
              {can
                ? "✓ Можна ставити"
                : v.tiltOn
                  ? "Тільт-пауза"
                  : "Ліміт вичерпано"}
            </span>
          ) : null}
        </span>
        <span className="mq4s-next-big">
          {r.odds
            ? `${r.odds.min ? odds2(r.odds.min) : "1,01"} – ${r.odds.max ? odds2(r.odds.max) : "∞"}`
            : "будь-який"}
        </span>
        <span className="mq4s-next-sub">
          дозволений коефіцієнт
          {r.formats ? ` · лише ${r.formats.list.join(", ")}` : ""}
          {r.types
            ? ` · ${r.types.list.map((t) => t.toLowerCase()).join(", ")}`
            : ""}
        </span>
        <div className="mq4s-kvs">
          {kv(
            "Формат",
            r.formats
              ? `${r.formats.list.join(" · ")}${modeTxt(r.formats.mode)}`
              : "будь-який",
          )}
          {kv(
            "Тип ставки",
            r.types
              ? `${r.types.list.map((t) => t.toLowerCase()).join(" · ")}${modeTxt(r.types.mode)}`
              : "будь-який",
          )}
          {kv(
            "Ліміт на сьогодні",
            left == null
              ? "без ліміту"
              : left > 0
                ? `ще ${left} ${betW(left)}`
                : "вичерпано",
            left == null ? "" : left > 0 ? "is-g" : "is-r",
          )}
          {kv(
            "Тільт-захист",
            !r.tilt
              ? "вимкнено"
              : v.tiltOn
                ? "активний — пауза"
                : "не активний",
            !r.tilt ? "" : v.tiltOn ? "is-r" : "is-g",
          )}
        </div>
        {r.custom[0] && (
          <div className="mq4s-crit">
            <span className="mq4s-row">
              <span>Власний критерій</span>
              <b>нагадування</b>
            </span>
            <span>{r.custom[0]} — MatchIQ нагадає у формі запису.</span>
          </div>
        )}
        <span className="mq4s-next-act">
          <button
            type="button"
            className="mq4p-btn is-green"
            onClick={() => addRecord(v.s)}
          >
            + Додати запис
          </button>
          <button
            type="button"
            className="mq4s-wbtn"
            onClick={() => openEdit(v.s)}
          >
            Змінити
          </button>
        </span>
      </section>
    );
  };

  /* ── Cards ── */
  const bar = (v: StratVm, dark?: boolean) => {
    // ROI scale −100…+100, the plan as a mark
    const pos = (x: number) => Math.max(0, Math.min(100, (x + 100) / 2));
    const roi = v.st.roi ?? 0;
    return (
      <span
        className={`mq4s-roibar${dark ? " is-dark" : ""}`}
        aria-hidden="true"
      >
        <span
          className={roi < 0 ? "is-r" : "is-g"}
          style={
            roi < 0
              ? { left: `${pos(roi)}%`, width: `${50 - pos(roi)}%` }
              : { left: "50%", width: `${pos(roi) - 50}%` }
          }
        />
        <i style={{ left: `${pos(v.plan)}%` }} />
      </span>
    );
  };
  const star = (v: StratVm) =>
    !v.primary &&
    !v.s.archived && (
      <span
        role="button"
        tabIndex={0}
        className="mq4s-star"
        title="Зробити основною"
        aria-label="Зробити основною"
        onClick={(e) => {
          e.stopPropagation();
          h.togglePrimary(v.s);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            h.togglePrimary(v.s);
          }
        }}
      >
        {phone ? "☆ Зробити основною" : "☆"}
      </span>
    );
  const card = (v: StratVm) => {
    const on = !phone && sel?.key === v.key;
    const exp = phone && (open === v.key || (open === undefined && v.primary));
    const big = v.s.riskLevel === "High" && v.st.losses >= 3 && v.streak >= 3;
    return (
      <div
        key={v.key}
        role="button"
        tabIndex={0}
        className={`mq4s-card${on ? " is-on" : ""}${exp ? " is-open" : ""}${phone && v.primary ? " is-main" : ""}${!v.recs.length ? " is-new" : ""}`}
        aria-pressed={phone ? undefined : on}
        aria-expanded={phone ? exp : undefined}
        onClick={() => (phone ? setOpen(exp ? null : v.key) : setSelKey(v.key))}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (phone) setOpen(exp ? null : v.key);
            else setSelKey(v.key);
          }
        }}
      >
        <span className="mq4s-card-h">
          <RiskChip r={v.s.riskLevel} dark={on} />
          {v.primary && !phone && (
            <span className="mq4s-gk is-sel is-sm">★ Основна</span>
          )}
          {v.s.archived && (
            <span className="mq4s-gk is-arch is-sm">В архіві</span>
          )}
          <span className="mq4s-card-x">
            {phone && v.primary ? (
              <span className="mq4s-gk is-sel is-sm">★ Основна</span>
            ) : (
              star(v)
            )}
          </span>
        </span>
        <b className="mq4s-card-n">{v.s.name}</b>
        {v.recs.length ? (
          <>
            <span className="mq4s-card-m">
              <span>
                <span className="mq4s-mut">
                  ROI {v.early ? "попередньо" : ""} · план {v.plan}%
                </span>
                <span
                  className={`mq4s-card-roi${(v.st.roi ?? 0) < 0 ? " is-r" : (v.st.roi ?? 0) > 0 ? " is-g" : ""}`}
                >
                  {roiTxt(v)}
                </span>
              </span>
              <span className="mq4s-mut mq4s-xs">
                {Math.min(v.st.settled, LOW_DATA)} з {LOW_DATA} розрахованих
              </span>
            </span>
            {bar(v, on)}
            {big ? (
              <span className="mq4s-pace is-red">
                {v.streak} з {v.streak} програні поспіль — вибірка мала, але
                варто зробити паузу
              </span>
            ) : (
              v.early && (
                <span className="mq4s-nxt">
                  Далі: ще {LOW_DATA - v.st.settled}{" "}
                  {recW(LOW_DATA - v.st.settled)} до висновків
                </span>
              )
            )}
            <span className="mq4s-ft">
              <span className="mq4s-mut">
                {v.recs.length} {recW(v.recs.length)} ·{" "}
                <b
                  className={
                    v.st.profit < 0 ? "is-r" : v.st.profit > 0 ? "is-g" : ""
                  }
                >
                  {sUah(v.st.profit)}
                </b>
                {v.st.pending ? ` · ${v.st.pending} очікує` : ""}
              </span>
              <b className={v.badN ? "is-a" : "is-g"}>
                {v.okN} з {v.recs.length} за правилами
              </b>
            </span>
          </>
        ) : (
          <>
            <span className="mq4s-card-m">
              <span>
                <span className="mq4s-mut">Мала вибірка · план {v.plan}%</span>
                <span className="mq4s-card-roi is-zero">0 / {LOW_DATA}</span>
              </span>
              <span className="mq4s-mut mq4s-xs">записів</span>
            </span>
            {bar(v, on)}
            <span className="mq4s-nxt">
              <u
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  addRecord(v.s);
                }}
              >
                Спробувати її
              </u>{" "}
              або{" "}
              <u
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  setRemoveOf(v.s);
                }}
              >
                перенести в архів
              </u>
              ?
            </span>
            <span className="mq4s-ft">
              <span className="mq4s-mut">Ще не використовували</span>
              <b className="mq4s-mut">—</b>
            </span>
          </>
        )}
        {phone && (
          <div className="mq4s-x">
            <div>
              <span className="mq4s-xact">
                <button
                  type="button"
                  className="is-dark"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSheet(v.key);
                  }}
                >
                  Правила
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate("/app/my-bets");
                  }}
                >
                  Записи
                </button>
                {v.s.archived ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      h.setArchived(v.s, false);
                    }}
                  >
                    Відновити
                  </button>
                ) : (
                  <button
                    type="button"
                    className="is-del"
                    onClick={(e) => {
                      e.stopPropagation();
                      setRemoveOf(v.s);
                    }}
                  >
                    В архів
                  </button>
                )}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };

  /* ── Detail (web, right) ── */
  const modeChip = (v: StratVm, row: RuleRow) =>
    row.mode === "remind" || row.key === "tilt" ? (
      <span className={`mq4s-mode ${MODE[row.mode].cls}`}>
        {row.mode === "remind" ? "• " : "⛔ "}
        {MODE[row.mode].l}
      </span>
    ) : (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className={`mq4s-mode ${MODE[row.mode].cls}`}>
            {row.mode === "block" ? "⛔ " : "⚠ "}
            {MODE[row.mode].l} ▾
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="mq4s-menu">
          {(["block", "warning"] as const).map((m) => (
            <DropdownMenuItem key={m} onSelect={() => setMode(v, row, m)}>
              {m === "block"
                ? "⛔ Жорстке — зупиняє запис"
                : "⚠ Попереджає — жовта плашка"}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  const detail = (v: StratVm) => (
    <section className="mq4s-detail" aria-label={`Правила «${v.s.name}»`}>
      <div className="mq4s-detail-top">
        <span>
          <span className="mq4s-chips">
            <RiskChip r={v.s.riskLevel} dark />
            {v.primary && <span className="mq4s-gk is-sel">★ Основна</span>}
            {v.s.archived && <span className="mq4s-gk is-arch">В архіві</span>}
          </span>
          <h3>{v.s.name}</h3>
          <span className="mq4s-cap">
            {v.primary ? (
              <>
                Основна — підставляється у форму «Додати запис» автоматично.{" "}
                <u
                  role="button"
                  tabIndex={0}
                  onClick={() => h.togglePrimary(v.s)}
                >
                  Змінити
                </u>
              </>
            ) : (
              v.s.description || "Власні правила ставок"
            )}
          </span>
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="mq4s-rnd"
              aria-label="Дії зі стратегією"
            >
              ⋯
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="mq4s-menu">
            {!v.s.archived && (
              <DropdownMenuItem onSelect={() => h.togglePrimary(v.s)}>
                {v.primary ? "Скасувати основну" : "☆ Зробити основною"}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => openEdit(v.s)}>
              Редагувати
            </DropdownMenuItem>
            {v.s.archived ? (
              <DropdownMenuItem onSelect={() => h.setArchived(v.s, false)}>
                Відновити з архіву
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                className="mq4s-menu-del"
                onSelect={() => setRemoveOf(v.s)}
              >
                Прибрати…
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="mq4s-dtiles">
        <span>
          <b
            className={
              (v.st.roi ?? 0) < 0 ? "is-r" : (v.st.roi ?? 0) > 0 ? "is-g" : ""
            }
          >
            {roiTxt(v)}
          </b>
          <span>
            ROI {v.early ? "попередньо" : ""} · план {v.plan}%
          </span>
        </span>
        <span>
          <b
            className={v.st.profit < 0 ? "is-r" : v.st.profit > 0 ? "is-g" : ""}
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
        <span className="mq4s-lab">Правила</span>
        <span className="mq4s-cap">
          {v.okN} з {v.recs.length} записів за правилами
        </span>
      </span>
      <span className="mq4s-row is-legend">
        <span className="mq4s-leg">
          <span className="is-block">⛔ жорстке</span>
          <span className="is-warn">⚠ попереджає</span>
          <span className="is-remind">• нагадує</span>
        </span>
        <span className="mq4s-cap">натисніть режим, щоб змінити</span>
      </span>
      <span className="mq4s-cap is-lh">
        Жорстке правило не видаляє запис: він зберігається, позначається
        порушенням і не рахується в статистиці стратегії. До ставки воно зупиняє
        в перевірці «Перед наступною ставкою».
      </span>
      <div className="mq4s-rules">
        {v.rows.map((row) => (
          <div
            key={row.key}
            className={`mq4s-rule${row.broken ? " is-bad" : ""}`}
          >
            <span>
              <b>{row.title}</b>
              <span className="mq4s-cap">{row.sub}</span>
            </span>
            {modeChip(v, row)}
          </div>
        ))}
        {!v.rows.length && (
          <span className="mq4s-cap">
            Правил ще немає — додайте їх у редагуванні.
          </span>
        )}
        <button
          type="button"
          className="mq4s-addrule"
          onClick={() => openEdit(v.s)}
        >
          + Додати правило
        </button>
      </div>
      <span className="mq4s-dact">
        <button
          type="button"
          className="mq4p-btn is-green"
          onClick={() => navigate("/app/my-bets")}
        >
          Записи стратегії
        </button>
        <button
          type="button"
          className="mq4s-rnd"
          aria-label="Редагувати"
          onClick={() => openEdit(v.s)}
        >
          ✎
        </button>
        <button
          type="button"
          className="mq4s-rnd is-red"
          aria-label="Прибрати стратегію"
          onClick={() => setRemoveOf(v.s)}
        >
          ✕
        </button>
      </span>
    </section>
  );

  /* ── Fired rules + records without a strategy ── */
  const fired = (v: StratVm) => {
    const list = v.checks.slice(0, phone ? 3 : 3);
    return (
      <div className={`mq4s-fired${phone ? " mq4t-card is-phone" : ""}`}>
        <span className="mq4s-row">
          <span>
            <b>Спрацювання правил{phone ? "" : ` · ${v.s.name}`}</b>
            <span className="mq4s-cap">
              {phone
                ? `${v.s.name} · змінюється разом із вибраною стратегією`
                : "Змінюється разом із вибраною стратегією"}
            </span>
          </span>
          <button
            type="button"
            className="mq4s-lnk"
            onClick={() => navigate("/app/my-bets")}
          >
            Усі {v.recs.length} →
          </button>
        </span>
        {list.map((x, i) => {
          const t = new Date(x.b.date).getTime();
          const st = x.codes.length
            ? "bad"
            : x.b.result === "Pending"
              ? "wait"
              : "ok";
          return (
            <div key={x.b.id || i} className="mq4s-frow">
              <span className="mq4s-frow-t">
                <b>{matchShort(x.b) || pickOf(x.b)}</b>
                <span className="mq4s-cap">
                  {x.codes.length
                    ? codeLabel(x.codes[0], v.rules)
                    : `${pickOf(x.b)} · коеф. ${odds2(x.b.odds || 0)}`}
                </span>
              </span>
              <span className="mq4s-cap">{dayMonth(t)}</span>
              <span className={`mq4s-fst is-${st}`}>
                {st === "bad"
                  ? "⚠ Записано всупереч"
                  : st === "wait"
                    ? "Очікує"
                    : "✓ За правилами"}
              </span>
              <b
                className={`mq4s-famt ${(x.b.profit || 0) > 0 ? "is-g" : (x.b.profit || 0) < 0 ? "is-r" : ""}`}
              >
                {x.b.result === "Pending" ? "очікує" : sUah(x.b.profit || 0)}
              </b>
            </div>
          );
        })}
        {!list.length && (
          <span className="mq4s-cap">Записів цієї стратегії ще немає.</span>
        )}
      </div>
    );
  };
  const withoutCard = without.length > 0 && (
    <div className={`mq4s-without${phone ? " is-phone" : ""}`}>
      <span className="mq4s-without-n" aria-hidden="true">
        {phone ? "" : without.length}
      </span>
      <span>
        <b>
          {phone
            ? `${without.length} ${recW(without.length)} без стратегії`
            : "Записи без стратегії"}
        </b>
        <span>
          {phone
            ? "Вони не рахуються в жодній стратегії — прив’яжіть їх, щоб статистика була повною."
            : `${without.length} ${recW(without.length)} без стратегії — вони не рахуються в жодній. Прив’яжіть їх до стратегій.`}
        </span>
      </span>
      <button
        type="button"
        className={`mq4p-btn ${phone ? "is-outline" : "is-green"}`}
        onClick={() => setBindOpen(true)}
      >
        Прив’язати
      </button>
    </div>
  );

  /* ── Empty ── */
  const how = (
    <section className="mq4t-card mq4s-how" aria-labelledby="mq4s-hw">
      <span className="mq4s-row">
        <span id="mq4s-hw" className="mq4s-lab">
          Як це працює
        </span>
        {phone && <span className="mq4s-cap">3 кроки · ~2 хвилини</span>}
      </span>
      <ol>
        <li>
          <span className="mq4s-how-h">
            <i className="is-on">1</i>
            <b>Задайте правила</b>
          </span>
          <span className="mq4s-how-c">
            <span className="mq4s-gk is-white">коеф. 1,30 – 1,80</span>
            <span className="mq4s-gk is-glass">лише BO3</span>
            <span className="mq4s-gk is-glass">до 4 на день</span>
            <span className="mq4s-gk is-glass">тільт-пауза</span>
          </span>
        </li>
        <li>
          <span className="mq4s-how-h">
            <i>2</i>
            <b>Оберіть стратегію в записі</b>
          </span>
          <span className="mq4s-how-bad">
            <i>⛔</i> Коеф. 2,15 поза 1,30–1,80 — запис збережеться поза
            стратегією
          </span>
        </li>
        <li>
          <span className="mq4s-how-h">
            <i>3</i>
            <b>Порівняйте з планом</b>
          </span>
          <span className="mq4s-how-ex">
            <span>
              <span className="mq4s-mut">ROI · план 8%</span>
              <b className="is-g">+11,4%</b>
            </span>
            <span className="mq4s-how-bar">
              <span />
              <i />
            </span>
          </span>
        </li>
      </ol>
    </section>
  );
  const art = (
    <div className="mq4s-art" aria-hidden="true">
      <div className="mq4s-art-card">
        <span className="mq4s-art-clip" />
        <span className="mq4s-art-h">
          <b>Консервативна BO3</b>
          <em>приклад</em>
        </span>
        {[
          ["ok", "Коефіцієнт 1,30–1,80", "виконано"],
          ["ok", "Лише BO3, ординари", "виконано"],
          ["bad", "Коеф. 2,15 — поза правилом", "запис поза стратегією"],
          ["ok", "До 4 ставок на день", "2 з 4 сьогодні"],
        ].map(([k, t, s], i) => (
          <span
            key={i}
            className={`mq4s-art-row is-${k}`}
            style={{ animationDelay: `${0.5 + i * 0.12}s` }}
          >
            <i>{k === "ok" ? "✓" : "✕"}</i>
            <span>
              <b>{t}</b>
              <span>{s}</span>
            </span>
          </span>
        ))}
      </div>
      <span className="mq4s-art-shield">
        <svg
          viewBox="0 0 100 120"
          aria-hidden="true"
          preserveAspectRatio="none"
        >
          <defs>
            <clipPath id="mq4s-shr">
              <rect x="50" y="0" width="50" height="120" />
            </clipPath>
          </defs>
          <path
            d="M50 2 C66 9 80 11 94 11 C96 11 97 12 97 14 V58 C97 86 76 106 50 118 C24 106 3 86 3 58 V14 C3 12 4 11 6 11 C20 11 34 9 50 2 Z"
            fill="#3ddc84"
          />
          <path
            d="M50 2 C66 9 80 11 94 11 C96 11 97 12 97 14 V58 C97 86 76 106 50 118 C24 106 3 86 3 58 V14 C3 12 4 11 6 11 C20 11 34 9 50 2 Z"
            fill="#27b863"
            opacity=".55"
            clipPath="url(#mq4s-shr)"
          />
        </svg>
        <b>+11,4%</b>
        <span>ROI за планом</span>
      </span>
    </div>
  );
  const emptyHero = (
    <section className="mq4t-card mq4s-ehero">
      <div className="mq4s-ehero-t">
        <span className="mq4s-lab">Ваші правила</span>
        <h2>
          Запишіть правила ставок — і MatchIQ перевірить, чи вони справді
          працюють
        </h2>
        <span className="mq4s-cap is-lh">
          Кожен запис перевіряється одразу: порушення правила зупиняється або
          позначається. Фактичний ROI порівнюється з тим, що ви запланували.
        </span>
        {!phone && (
          <span className="mq4s-ehero-b">
            <button
              type="button"
              className="mq4p-btn is-green"
              onClick={openCreate}
            >
              + Створити стратегію
            </button>
            <button
              type="button"
              className="mq4s-lnk is-u"
              onClick={() =>
                document
                  .getElementById("mq4s-tpls")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              або з шаблону ↓
            </button>
          </span>
        )}
      </div>
      {art}
      {phone && (
        <>
          <button
            type="button"
            className="mq4p-btn is-green mq4s-full"
            onClick={openCreate}
          >
            + Створити стратегію
          </button>
          <button
            type="button"
            className="mq4s-lnk is-u is-c"
            onClick={() =>
              document
                .getElementById("mq4s-tpls")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            або з шаблону ↓
          </button>
        </>
      )}
    </section>
  );
  const templates = (
    <div className="mq4s-tpls" id="mq4s-tpls">
      {TEMPLATES.map((t) => (
        <button
          key={t.title}
          type="button"
          className="mq4s-card mq4s-tpl"
          onClick={openCreate}
        >
          <span className="mq4s-card-h">
            <RiskChip r={t.risk} />
            <span className="mq4s-mut mq4s-xs mq4s-ml">
              план ROI <b>{t.plan}%</b>
            </span>
          </span>
          <b className="mq4s-card-n">{t.title}</b>
          <span className="mq4s-mut mq4s-xs">{t.desc}</span>
          <span className="mq4s-tchips">
            {t.chips.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </span>
          <span className="mq4s-tgo">Створити з шаблону →</span>
        </button>
      ))}
      <button
        type="button"
        className="mq4s-card mq4s-tpl is-zero"
        onClick={openCreate}
      >
        <span className="mq4s-zero-p">+</span>
        <span>
          <b className="mq4s-card-n">З нуля</b>
          <span className="mq4s-mut mq4s-xs">
            Власні правила й критерії — коли жоден шаблон не підходить
          </span>
        </span>
        {!phone && <span className="mq4s-tgo">Створити →</span>}
      </button>
    </div>
  );
  const tplInfo = (
    <div className="mq4s-info">
      <i>i</i>
      Уже є записи? Після створення стратегії MatchIQ запропонує прив’язати
      підходящі записи автоматично.
    </div>
  );

  const tabsCounts = [
    ["active", "Активні", active.length],
    ["arch", "Архів", arch.length],
  ] as const;

  const other = (tab === "active" ? arch : active).filter((v) =>
    v.s.name.toLowerCase().includes(ql),
  ).length;
  const listEmpty = (
    <div className="mq4s-state is-flat" role="status">
      <span className="mq4s-state-i is-q" aria-hidden="true">
        {tab === "arch" ? (
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="4" width="18" height="4" rx="1" />
            <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4" />
          </svg>
        ) : (
          "+"
        )}
      </span>
      <b>{tab === "arch" ? "В архіві порожньо" : "Активних стратегій немає"}</b>
      <span className="mq4s-cap is-lh">
        {tab === "arch"
          ? "Сюди переносяться стратегії, які ви більше не використовуєте. Статистика й записи зберігаються — стратегію можна повернути будь-коли."
          : "Усі стратегії в архіві. Поверніть одну звідти або створіть нову."}
      </span>
      <span className="mq4s-state-b">
        {tab === "arch" ? (
          <button
            type="button"
            className="mq4p-btn is-outline"
            onClick={() => setTab("active")}
          >
            До активних
          </button>
        ) : (
          <button
            type="button"
            className="mq4p-btn is-green"
            onClick={openCreate}
          >
            + Нова стратегія
          </button>
        )}
      </span>
    </div>
  );
  const notFound = (
    <div className="mq4s-state" role="status">
      <span className="mq4s-state-i is-q" aria-hidden="true">
        ?
      </span>
      <b>Стратегій «{q.trim()}» немає</b>
      <span className="mq4s-cap is-lh">
        {tab === "active"
          ? other
            ? `Серед активних такої немає, але в архіві знайдено ${other}.`
            : "Серед активних такої немає. Перевірте архів або створіть нову."
          : other
            ? `В архіві такої немає, але серед активних знайдено ${other}.`
            : "В архіві такої немає. Спробуйте іншу назву."}
      </span>
      <span className="mq4s-state-b">
        <button
          type="button"
          className="mq4p-btn is-outline"
          onClick={() => setTab(tab === "active" ? "arch" : "active")}
        >
          {tab === "active" ? "В архіві" : "Серед активних"}
        </button>
        <button
          type="button"
          className="mq4p-btn is-green"
          onClick={openCreate}
        >
          + Нова стратегія
        </button>
      </span>
    </div>
  );
  const loadingView = (
    <div
      className="mq4s-skel"
      aria-busy="true"
      aria-label="Завантажуємо стратегії"
    >
      {[0, 1, 2].map((i) => (
        <span key={i} className="mq4s-skel-c">
          <i style={{ width: "26%" }} />
          <i style={{ width: `${52 - i * 6}%`, height: 10 }} />
          <span>
            <i style={{ width: "22%", height: 22 }} />
            <i style={{ width: "18%", height: 22 }} />
          </span>
        </span>
      ))}
    </div>
  );
  const errorView = h.error && (
    <div className="mq4s-state is-err" role="alert">
      <span className="mq4s-state-i is-err" aria-hidden="true">
        !
      </span>
      <b>Не вдалося завантажити стратегії</b>
      <span className="mq4s-cap is-lh">
        Сервер не відповідає. Правила збережені — перевірка записів працює й
        офлайн.
      </span>
      <span className="mq4s-state-b">
        <button
          type="button"
          className="mq4p-btn is-green"
          onClick={() => void h.reload()}
        >
          Спробувати ще раз
        </button>
        <button
          type="button"
          className="mq4p-btn is-outline"
          onClick={() => openFeedback("problem")}
        >
          Проблема чи побажання
        </button>
      </span>
      <span className="mq4s-cap is-xs">
        Код помилки: {h.error.code} ·{" "}
        {h.error.at.toLocaleTimeString("uk-UA", {
          hour: "2-digit",
          minute: "2-digit",
        })}
      </span>
    </div>
  );
  if (noData && (h.loading || h.error))
    return (
      <div className={`mq4p mq4t mq4st${phone ? " mq4m" : ""}`}>
        {phone ? (
          <header className="mq4s-mtop">
            <span>
              <h1>Стратегії</h1>
              <p>{h.loading ? "Завантажуємо…" : "Немає зв’язку з сервером"}</p>
            </span>
          </header>
        ) : (
          <div className="mq4t-head">
            <span>
              <h1>Стратегії</h1>
            </span>
          </div>
        )}
        <section className="mq4s-stwrap">
          {h.loading ? loadingView : errorView}
        </section>
        {dialogs}
      </div>
    );

  /* ── Phone ── */
  if (phone)
    return (
      <div className="mq4p mq4m mq4t mq4st">
        <header className="mq4s-mtop">
          <span>
            <h1>Стратегії</h1>
            <p>
              {empty
                ? "Поки жодної стратегії"
                : `${active.length} ${active.length === 1 ? "активна" : "активні"}${primary ? " · 1 основна" : ""}`}
            </p>
          </span>
          <button
            type="button"
            className="mq4s-fab"
            aria-label="Нова стратегія"
            onClick={openCreate}
          >
            +
          </button>
        </header>
        {empty ? (
          <>
            {emptyHero}
            <section className="mq4s-list">
              <span className="mq4s-list-h is-big">
                Мої стратегії
                <span>Почніть із шаблону — правила можна змінити</span>
              </span>
              {templates}
              {tplInfo}
            </section>
            {how}
          </>
        ) : (
          <>
            {focus && focusCard(focus)}
            {focus && nextPanel(focus)}
            <section
              className="mq4t-card mq4s-mfilter"
              aria-label="Фільтри стратегій"
            >
              <div className="mq4s-seg" role="group" aria-label="Стратегії">
                {tabsCounts.map(([k, l, n]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={tab === k}
                    onClick={() => setTab(k)}
                  >
                    {l}
                    <span>{n}</span>
                  </button>
                ))}
              </div>
              <label className="mq4s-msearch">
                <span className="mq4t-sr">Пошук стратегії</span>
                <input
                  type="search"
                  placeholder="Назва стратегії"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
                {q && (
                  <button
                    type="button"
                    className="mq4s-sclear"
                    aria-label="Очистити пошук"
                    onClick={() => setQ("")}
                  >
                    ✕
                  </button>
                )}
              </label>
              <div className="mq4s-sorts">
                {SORTS.map((o) => (
                  <button
                    key={o.k}
                    type="button"
                    aria-pressed={sort === o.k}
                    onClick={() => setSort(o.k)}
                  >
                    {o.l}
                  </button>
                ))}
              </div>
            </section>
            <section className="mq4s-list">
              <span className="mq4s-list-h">
                {tab === "active"
                  ? "Мої стратегії · натисніть, щоб побачити дії"
                  : "Архів · статистика зберігається"}
              </span>
              {shown.map(card)}
              {!shown.length && (ql ? notFound : listEmpty)}
              {tab === "active" && (
                <button
                  type="button"
                  className="mq4s-mnew"
                  onClick={openCreate}
                >
                  <span className="p">+</span>Нова стратегія · з нуля або з
                  шаблону
                </button>
              )}
            </section>
            {sel && fired(sel)}
            {withoutCard}
          </>
        )}
        <p className="mq4t-foot">{FOOT}</p>
        {dialogs}
      </div>
    );

  /* ── Web ── */
  return (
    <div className="mq4p mq4t mq4st">
      <div className="mq4t-head">
        <span>
          <h1>Стратегії</h1>
          <span className="mq4t-cap mq4s-hcap">
            Ваші правила ставок: коефіцієнти, формати, ліміти й тільт-захист.
            MatchIQ перевіряє кожен запис і показує, чи правила справді
            працюють.
          </span>
        </span>
        {!empty && (
          <button
            type="button"
            className="mq4p-btn is-green mq4t-addbtn"
            onClick={openCreate}
          >
            + Нова стратегія
          </button>
        )}
      </div>
      <div className="mq4s-row1">
        {empty ? (
          <>
            {emptyHero}
            {how}
          </>
        ) : (
          focus && (
            <>
              {focusCard(focus)}
              {nextPanel(focus)}
            </>
          )
        )}
      </div>
      <section className="mq4s-board" aria-label="Мої стратегії">
        <div
          className="mq4t-notch mq4s-notch"
          role="group"
          aria-label="Стратегії"
        >
          {tabsCounts.map(([k, l, n]) => (
            <button
              key={k}
              type="button"
              aria-pressed={tab === k}
              onClick={() => setTab(k)}
            >
              {l}
              <i>{n}</i>
            </button>
          ))}
        </div>
        <div className="mq4t-wtop mq4s-wtop">
          <span>
            <h2>Мої стратегії</h2>
            <span className="mq4t-wcount">
              {empty
                ? "Почніть із шаблону — правила можна змінити"
                : "Натисніть на стратегію — праворуч відкриються її правила"}
            </span>
          </span>
          {!empty && (
            <span className="mq4t-tools">
              <label className="mq4t-search mq4s-search">
                <span className="mq4t-sr">Пошук стратегії</span>
                <input
                  type="search"
                  placeholder="Назва стратегії"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
                {q && (
                  <button
                    type="button"
                    className="mq4s-sclear"
                    aria-label="Очистити пошук"
                    onClick={() => setQ("")}
                  >
                    ✕
                  </button>
                )}
              </label>
              <label className="mq4s-sel">
                <span className="mq4t-sr">Сортувати</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                >
                  {SORTS.map((o) => (
                    <option key={o.k} value={o.k}>
                      {o.l}
                    </option>
                  ))}
                </select>
              </label>
            </span>
          )}
        </div>
        {empty ? (
          <>
            {templates}
            {tplInfo}
          </>
        ) : (
          <div className="mq4s-split">
            <div className="mq4s-col">
              {shown.map(card)}
              {!shown.length && (ql ? notFound : listEmpty)}
              {tab === "active" && (
                <button type="button" className="mq4s-new" onClick={openCreate}>
                  <span className="p">+</span>
                  <span>
                    <b>Нова стратегія</b>
                    <span className="mq4s-mut">з нуля або з шаблону</span>
                  </span>
                </button>
              )}
              {sel && fired(sel)}
              {withoutCard}
            </div>
            {sel && detail(sel)}
          </div>
        )}
      </section>
      <p className="mq4t-foot">{FOOT}</p>
      {dialogs}
    </div>
  );
}
