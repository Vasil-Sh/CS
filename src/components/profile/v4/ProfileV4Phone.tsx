import { UserName } from "@/components/shell/UserName";
// Профіль v4 — телефон (макет «Мобільна · профіль v4», PdMobileFull)
import { useLayoutEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { Lang } from "@/lib/i18n";
import {
  formatNumber,
  money,
  shortDay,
  signedMoney,
  type BankMovement,
  type BankPoint,
  type DisciplineMark,
  type ProfilePrefs,
  type StakeMode,
} from "./profileV4Model";
import SubscriptionCard from "./SubscriptionCard";
import { LangSheet, TzSheet, TIMEZONES } from "./ProfileV4Sheets";
import { ShellIcon } from "@/components/shell/AppShellV4";
import { backFromSubscreen, enterSubscreen, openSubscreen } from "./screenNav";

/** Розділи для «Нижньої панелі» (макет «Мобільна · нижня панель»). */
const SECT = [
  ["mt", "Матчі"],
  ["an", "Аналітика"],
  ["pf", "Профіль"],
  ["jr", "Журнал"],
  ["st", "Стратегії"],
  ["gl", "Цілі"],
  ["rt", "Ризики"],
  ["tg", "Telegram"],
] as const;
type SectKey = (typeof SECT)[number][0];
const DEF_BAR: SectKey[] = ["mt", "jr", "an", "pf"];
const BAR_N = 4;
const sectLabel = (k: string) => SECT.find(([x]) => x === k)?.[1] || k;

function NavScreen(p: {
  value: string[] | null;
  onChange: (v: string[] | null) => void;
  onBack: () => void;
  nameShown: boolean;
  onNameShown: (v: boolean) => void;
}) {
  const [sel, setSel] = useState<string[]>(() => {
    const v = p.value;
    if (v?.length === BAR_N) return v;
    if (v?.length === 3) {
      const extra = DEF_BAR.find((k) => !v.includes(k))!;
      return [v[0], extra, ...v.slice(1)];
    }
    return DEF_BAR;
  });
  useLayoutEffect(enterSubscreen, []);
  const full = sel.length === BAR_N;
  const pick = (k: string) => {
    const on = sel.includes(k);
    const next = on ? sel.filter((x) => x !== k) : full ? sel : [...sel, k];
    setSel(next);
    if (next.length === BAR_N) p.onChange(next);
  };
  return (
    <div className="mq4p mq4m mq4n">
      <div className="mq4n-head">
        <button
          type="button"
          className="mq4n-back"
          aria-label="Назад"
          onClick={p.onBack}
        >
          ‹
        </button>
        <span>
          <b>Нижня панель</b>
          <span className="mq4p-k">Профіль · Налаштування</span>
        </span>
      </div>
      <section className="mq4m-card mq4n-name" aria-label="Юзернейм">
        <span>
          <b>Показувати юзернейм</b>
          <span className="mq4p-k">
            {p.nameShown
              ? "у меню та в публічному профілі"
              : "заблюрено на цьому телефоні"}
          </span>
        </span>
        <Toggle
          label="Показувати юзернейм"
          on={p.nameShown}
          onChange={p.onNameShown}
        />
      </section>
      <section className="mq4m-card" aria-label="Навігація">
        <header className="mq4m-head">
          <h2>Навігація</h2>
          <b className={`mq4n-count ${full ? "is-green" : "is-yellow"}`}>
            {sel.length} з {BAR_N}
          </b>
        </header>
        <span className="mq4p-k mq4n-text">
          «+» завжди посередині, меню — вгорі праворуч. Оберіть 4 розділи для
          нижньої панелі на цьому телефоні.
        </span>
        <div className="mq4n-prev" aria-hidden="true">
          {[0, 1, -1, 2, 3].map((i) =>
            i < 0 ? (
              <span key="plus" className="mq4n-plus">
                <ShellIcon k="plus" size={16} />
              </span>
            ) : (
              <span key={i} className={sel[i] ? "" : "is-empty"}>
                <ShellIcon k={(sel[i] || "plus") as SectKey} size={16} />
                {sel[i] ? sectLabel(sel[i]) : "—"}
              </span>
            ),
          )}
        </div>
        <span className="mq4p-k mq4n-hint">
          {full
            ? "Торкніться розділу, щоб прибрати його, і оберіть інший."
            : `Оберіть ще ${BAR_N - sel.length} — панель оновиться`}
        </span>
        <div className="mq4n-list">
          {SECT.map(([k, l]) => {
            const i = sel.indexOf(k);
            const on = i >= 0;
            return (
              <button
                type="button"
                key={k}
                aria-pressed={on}
                className={`${on ? "is-on" : ""}${!on && full ? " is-dim" : ""}`}
                onClick={() => pick(k)}
              >
                <ShellIcon k={k} size={18} />
                <span>{l}</span>
                <i>{on ? i + 1 : ""}</i>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="mq4p-btn is-outline mq4n-reset"
          onClick={() => {
            setSel(DEF_BAR);
            p.onChange(null);
          }}
        >
          Повернути стандартні
        </button>
      </section>
    </div>
  );
}

export interface PhoneVM {
  username: string;
  language: Lang;
  onLanguageChange: (l: Lang) => void;
  exchangeRate: number;
  onFetchRate: () => void;
  isFetchingRate: boolean;
  prefs: ProfilePrefs;
  setPrefs: (p: Partial<ProfilePrefs>) => void;
  bank: {
    current: number;
    usd: { currentBank: number; initialBank: number } | null;
    startUah: number;
    startDay: string;
    inPlay: number;
    series: BankPoint[];
    stats: { profit: number; roi: number; settled: number };
  };
  fromStart: number;
  movements: BankMovement[];
  onRemoveMovement: (m: BankMovement) => void;
  disc: {
    total: number;
    ok: number;
    broken: DisciplineMark[];
    shown: DisciplineMark[];
    profitWithoutBroken: number;
  };
  lost: { today: number; week: number };
  perDay: number | null;
  tilt: { blockAfterLosses?: number; blockDurationMinutes?: number } | null;
  maxStakePercent: number;
  maxStakeUah: number;
  onMaxStake: (v: number) => void;
  stakeNow: number;
  pauseActive: boolean;
  pauseChoice: number;
  pauses: [string, number][];
  supportUrl: string;
  publicUrl: string;
  copied: boolean;
  onCopy: () => void;
  backupDays: number | null;
  onBackup: () => void;
  isExporting: boolean;
  onOpenBackups: () => void;
  onExportCsv: () => void;
  hasBets: boolean;
  onMove: () => void;
  onUsd: () => void;
  onUah: () => void;
  onBar: (i: number) => void;
  barSel: number | null;
  onRate: (v: number) => void;
  onClear: () => void;
  onDelete: () => void;
}

function Card(p: {
  id?: string;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={p.id}
      className={`mq4m-card ${p.className || ""}`}
      aria-label={p.title}
    >
      <header className="mq4m-head">
        <h2>{p.title}</h2>
        {p.aside && <span className="mq4m-aside">{p.aside}</span>}
      </header>
      {p.children}
    </section>
  );
}

function Toggle(p: {
  on: boolean;
  label: string;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={p.on}
      aria-label={p.label}
      className={`mq4p-switch${p.on ? " is-on" : ""}`}
      onClick={() => p.onChange(!p.on)}
    >
      <i />
    </button>
  );
}

function Seg<T extends string | number>(p: {
  value: T;
  options: [ReactNode, T][];
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={`mq4p-seg ${p.className || ""}`}
      role="radiogroup"
      aria-label={p.label}
    >
      {p.options.map(([l, v]) => (
        <button
          type="button"
          role="radio"
          aria-checked={p.value === v}
          key={String(v)}
          className={p.value === v ? "is-on" : ""}
          onClick={() => p.onChange(v)}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function Bar({ used, limit }: { used: number; limit: number | null }) {
  const share = limit ? Math.min(1, used / limit) : 0;
  return (
    <span className="mq4p-track" aria-hidden="true">
      <span
        className={share >= 1 ? "is-red" : share > 0 ? "is-yellow" : ""}
        style={{ width: `${share * 100}%` }}
      />
    </span>
  );
}

/** Курс USD → UAH: торкніться числа, щоб ввести вручну. */
function RateEdit(p: { value: number; onSave: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = p.value.toFixed(2).replace(".", ",");
  if (draft == null)
    return (
      <button
        type="button"
        className="mq4p-edit"
        aria-label="Курс USD → UAH: ввести вручну"
        onClick={() => setDraft(shown)}
      >
        <b>{shown}</b>
      </button>
    );
  const commit = () => {
    const v = Number(draft.replace(/\s/g, "").replace(",", "."));
    setDraft(null);
    if (Number.isFinite(v) && v > 1 && v < 1000 && v !== p.value) {
      p.onSave(Math.round(v * 100) / 100);
      toast.success(`Курс ${v.toFixed(2).replace(".", ",")} ₴ збережено`);
    }
  };
  return (
    <span className="mq4p-edit-field">
      <input
        ref={(el) => el?.focus()}
        inputMode="decimal"
        aria-label="Курс USD → UAH"
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d,.]/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setDraft(null);
        }}
      />
      <span>₴</span>
    </span>
  );
}

/** Tap a value → small inline number field (Enter saves, Esc cancels). */
function Editable(p: {
  value: number | null;
  label: string;
  suffix: string;
  onSave: (v: number | null) => void;
  children: ReactNode;
  allowEmpty?: boolean;
  min?: number;
  max?: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft == null)
    return (
      <button
        type="button"
        className="mq4p-edit"
        aria-label={`${p.label}: змінити`}
        onClick={() => setDraft(p.value == null ? "" : String(p.value))}
      >
        {p.children}
      </button>
    );
  const commit = () => {
    const raw = draft.replace(/\s/g, "").replace(",", ".");
    setDraft(null);
    if (raw === "") return p.allowEmpty ? p.onSave(null) : undefined;
    const v = Number(raw);
    if (Number.isFinite(v))
      p.onSave(
        Math.min(p.max ?? Infinity, Math.max(p.min ?? 0, Math.round(v))),
      );
  };
  return (
    <span className="mq4p-edit-field">
      <input
        ref={(el) => el?.focus()}
        inputMode="numeric"
        aria-label={p.label}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setDraft(null);
        }}
      />
      <span>{p.suffix}</span>
    </span>
  );
}

export default function ProfileV4Phone({ vm }: { vm: PhoneVM }) {
  const { prefs, setPrefs, bank } = vm;
  const [sheet, setSheet] = useState<"lang" | "tz" | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const maxBar = Math.max(1, ...bank.series.map((s) => s.bank));
  const moveDay = [...vm.movements].reverse()[0];
  const tz =
    prefs.timezone === "auto"
      ? `Автоматично · ${Intl.DateTimeFormat().resolvedOptions().timeZone.split("/").pop()?.replace("_", " ")}`
      : TIMEZONES.find(([v]) => v === prefs.timezone)?.[1] || "Київ · UTC+2";

  if (navOpen)
    return (
      <NavScreen
        nameShown={prefs.showUsername}
        onNameShown={(v) => setPrefs({ showUsername: v })}
        value={prefs.navBar}
        onChange={(v) => setPrefs({ navBar: v })}
        onBack={() => {
          setNavOpen(false);
          backFromSubscreen();
        }}
      />
    );

  return (
    <div className="mq4p mq4m">
      <header className="mq4m-top">
        <span>
          <h1>Профіль</h1>
          <p>Банк, правила й налаштування</p>
        </span>
        <Link
          to={`/user/${encodeURIComponent(vm.username)}`}
          className="mq4m-pub"
          aria-label="Публічна сторінка"
          title="Публічна сторінка"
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

      <SubscriptionCard username={vm.username} isPhone />

      {/* ── Банк і рух коштів ── */}
      <Card
        id="bank"
        title="Банк і рух коштів"
        aside={
          bank.inPlay > 0 && (
            <span className="mq4p-pill is-yellow">
              у грі {money(bank.inPlay)}
            </span>
          )
        }
      >
        <div className="mq4m-banks">
          <button
            type="button"
            className="mq4m-tile mq4m-tile-btn"
            onClick={vm.onUah}
            aria-label="Банк ₴: змінити"
          >
            <span className="mq4p-k mq4m-tile-l">
              Банк · ₴
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z" />
              </svg>
            </span>
            <b>{money(bank.current)}</b>
          </button>
          <button
            type="button"
            className="mq4m-tile mq4m-tile-btn"
            onClick={vm.onUsd}
            aria-label="Банк $: змінити"
          >
            <span className="mq4p-k mq4m-tile-l">
              Банк · $
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z" />
              </svg>
            </span>
            <b className={bank.usd ? "" : "is-muted"}>
              {bank.usd ? money(bank.usd.currentBank, "USD") : "—"}
            </b>
          </button>
        </div>
        <div className="mq4m-tile mq4m-chart">
          <span className="mq4m-row">
            <span>Банк у часі</span>
            <span className="mq4p-k">
              від старту{" "}
              <b className={vm.fromStart < 0 ? "is-red" : "is-green"}>
                {signedMoney(vm.fromStart)}
              </b>
            </span>
          </span>
          <div
            className="mq4p-bars"
            role="img"
            aria-label={`Банк від ${money(bank.startUah)} до ${money(bank.current)}`}
          >
            {[
              ...bank.series,
              ...Array.from<null>({
                length: Math.max(0, 8 - bank.series.length),
              }).fill(null),
            ].map((pt: BankPoint | null, i) =>
              !pt ? (
                <span className="mq4p-bar-col is-empty" key={`e${i}`}>
                  <span
                    className="mq4p-bar is-empty"
                    style={{ height: "10px", animationDelay: `${i * 40}ms` }}
                  />
                  <span className="mq4p-bar-day">&nbsp;</span>
                </span>
              ) : (
                <span className="mq4p-bar-col" key={`${pt.day}-${i}`}>
                  <button
                    type="button"
                    aria-label={`${shortDay(pt.day)}: ${money(pt.bank)}`}
                    onClick={() => vm.onBar(i)}
                    className={`mq4p-bar is-${pt.kind}${vm.barSel === i ? " is-sel" : ""}`}
                    style={{
                      height: `${Math.max(4, (pt.bank / maxBar) * 48)}px`,
                      animationDelay: `${i * 40}ms`,
                    }}
                  />
                  <span className="mq4p-bar-day">{shortDay(pt.day)}</span>
                </span>
              ),
            )}
          </div>
          {!moveDay && (
            <span className="mq4p-k">
              Поклали чи зняли гроші в букмекера — відмітьте, і це з’явиться тут
            </span>
          )}
          {moveDay && (
            <span className="mq4p-k">
              <b className={moveDay.kind === "in" ? "is-green" : "is-red"}>
                {shortDay(moveDay.date)}
              </b>{" "}
              — {moveDay.kind === "in" ? "поклали" : "зняли"}{" "}
              {signedMoney(
                moveDay.kind === "in" ? moveDay.amount : -moveDay.amount,
                moveDay.currency,
              )}{" "}
              у букмекера
            </span>
          )}
        </div>
        <Link to="/app/my-bets?tab=records" className="mq4p-line">
          <span>
            Прибуток{" "}
            <b className={bank.stats.profit < 0 ? "is-red" : "is-green"}>
              {signedMoney(bank.stats.profit)}
            </b>{" "}
            · ROI{" "}
            <b
              className={
                bank.stats.settled < 20
                  ? "is-muted"
                  : bank.stats.roi < 0
                    ? "is-red"
                    : "is-green"
              }
            >
              {bank.stats.roi < 0 ? "−" : ""}
              {formatNumber(Math.abs(bank.stats.roi))}%
            </b>
          </span>
          <span className="mq4p-link">Журнал →</span>
        </Link>
        <div className="mq4m-list">
          {[...vm.movements].reverse().map((m) => (
            <div className="mq4m-kv" key={m.id}>
              <span>
                {shortDay(m.date)} ·{" "}
                {m.kind === "in" ? "поклали у букмекера" : "зняли з букмекера"}
              </span>
              <span className="mq4m-kv-end">
                <b className={m.kind === "in" ? "is-green" : "is-red"}>
                  {signedMoney(
                    m.kind === "in" ? m.amount : -m.amount,
                    m.currency,
                  )}
                </b>
                <button
                  type="button"
                  className="mq4m-x"
                  aria-label="Прибрати цей рух коштів"
                  onClick={() => vm.onRemoveMovement(m)}
                >
                  ✕
                </button>
              </span>
            </div>
          ))}
          {bank.usd && (
            <div className="mq4m-kv">
              <span>банк у доларах · окремий рахунок</span>
              <b className="is-green">{money(bank.usd.initialBank, "USD")}</b>
            </div>
          )}
          <div className="mq4m-kv">
            <span>{shortDay(bank.startDay)} · стартовий банк</span>
            <b>{money(bank.startUah)}</b>
          </div>
        </div>
        <button
          type="button"
          className="mq4p-btn is-green mq4m-big"
          onClick={vm.onMove}
        >
          Відмітити рух коштів
        </button>
        <p className="mq4p-k">
          MatchIQ не приймає гроші — лише відмітка, що ви поклали чи зняли кошти
          в букмекера.
        </p>
      </Card>

      {/* ── Ліміти ── */}
      <Card id="limits" title="Ліміти й відповідальна гра">
        <div className="mq4m-tile">
          <span className="mq4m-row">
            <span>Дисципліна · 30 днів</span>
            <b className={vm.disc.broken.length ? "is-yellow" : "is-green"}>
              {vm.disc.total ? `${vm.disc.ok} з ${vm.disc.total}` : "—"}
            </b>
          </span>
          {vm.disc.total > 0 ? (
            <>
              <div className="mq4p-disc" aria-hidden="true">
                {vm.disc.shown.map((m, i) => (
                  <span
                    key={m.key}
                    className={`is-${m.state}`}
                    style={{ animationDelay: `${i * 70}ms` }}
                  />
                ))}
              </div>
              {vm.disc.broken.length > 0 && (
                <span className="mq4p-k">
                  Без {vm.disc.broken.length}{" "}
                  {vm.disc.broken.length === 1 ? "порушення" : "порушень"}{" "}
                  прибуток був би{" "}
                  <b
                    className={
                      vm.disc.profitWithoutBroken < 0 ? "is-red" : "is-green"
                    }
                  >
                    {signedMoney(vm.disc.profitWithoutBroken)}
                  </b>
                </span>
              )}
            </>
          ) : (
            <span className="mq4p-k">записів за 30 днів ще немає</span>
          )}
        </div>
        <div className="mq4m-kv">
          <span>Макс. ставка</span>
          <Editable
            value={vm.maxStakePercent}
            label="Макс. ставка, % банку"
            suffix="%"
            min={1}
            max={100}
            onSave={(v) => v != null && vm.onMaxStake(v)}
          >
            <b>
              {vm.maxStakePercent}% · {money(vm.maxStakeUah)}
            </b>
          </Editable>
        </div>
        <div className="mq4m-kv">
          <span>Записів на день</span>
          {vm.perDay ? (
            <b>{vm.perDay}</b>
          ) : (
            <Link to="/app/strategy" className="mq4p-k">
              у стратегії ›
            </Link>
          )}
        </div>
        {(
          [
            ["Програш · сьогодні", "dailyLossLimit", vm.lost.today],
            ["Програш · тиждень", "weeklyLossLimit", vm.lost.week],
          ] as const
        ).map(([title, key, used]) => {
          const limit = prefs[key];
          return (
            <div className="mq4m-limit" key={key}>
              <div className="mq4m-kv is-bold">
                <span>{title}</span>
                <span>
                  <b
                    className={
                      limit && used >= limit
                        ? "is-red"
                        : used > 0
                          ? "is-yellow"
                          : "is-green"
                    }
                  >
                    {money(used)}
                  </b>{" "}
                  <Editable
                    value={limit}
                    label={title}
                    suffix="₴"
                    allowEmpty
                    onSave={(v) => setPrefs({ [key]: v && v > 0 ? v : null })}
                  >
                    <span className="mq4p-k">
                      {limit ? `з ${money(limit)}` : "задати"}
                    </span>
                  </Editable>
                </span>
              </div>
              <Bar used={used} limit={limit} />
            </div>
          );
        })}
        <div className="mq4m-kv">
          <span className="mq4m-stack">
            <b>Пауза після {vm.tilt?.blockAfterLosses ?? 3} програшів</b>
            <span className="mq4p-k">
              {vm.tilt
                ? `${Math.round((vm.tilt.blockDurationMinutes ?? 720) / 60)} год · увімкнено в основній стратегії, там і вимикається`
                : "12 год без нових записів після 3 програшів поспіль"}
            </span>
          </span>
          {vm.tilt ? (
            // the pause belongs to the main strategy: a link there, not a
            // switch that looks like it would turn off here
            <Link to="/app/strategy" className="mq4m-tiltlink">
              У стратегії →
            </Link>
          ) : (
            <Toggle
              label="Пауза після 3 програшів"
              on={prefs.tiltPause}
              onChange={(v) => {
                setPrefs({ tiltPause: v });
                toast.success(
                  v ? "Пауза після 3 програшів увімкнена" : "Паузу вимкнено",
                );
              }}
            />
          )}
        </div>
        <div className="mq4m-kv is-bold">
          <span>Сума за замовчуванням</span>
          <b>
            {prefs.stakeMode === "percent" ? `${prefs.stakePercent}% · ` : ""}
            {money(vm.stakeNow)}
          </b>
        </div>
        <Seg<StakeMode>
          label="Сума за замовчуванням"
          value={prefs.stakeMode}
          options={[
            ["Фікс.", "fixed"],
            ["% банку", "percent"],
            ["Келлі ½", "kelly"],
          ]}
          onChange={(v) => setPrefs({ stakeMode: v })}
        />
        <div className="mq4p-sep" />
        <span className="mq4m-stack">
          <b>Пауза від записів</b>
          <span className="mq4p-k">
            {vm.pauseActive
              ? `«Додати запис» вимкнено до ${new Date(prefs.recordPauseUntil!).toLocaleString("uk-UA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`
              : "«Додати запис» вимкнено, журнал доступний"}
          </span>
        </span>
        <Seg<number>
          label="Пауза від записів"
          className="is-dark"
          value={vm.pauseChoice}
          options={vm.pauses}
          onChange={(h) => {
            setPrefs({
              recordPauseUntil: h ? Date.now() + h * 3_600_000 : null,
              recordPauseHours: h || null,
            });
            toast.success(h ? "Пауза від записів увімкнена" : "Паузу знято");
          }}
        />
        <div className="mq4m-kv">
          <span className="mq4m-stack">
            <b>Нагадати про час</b>
            <span className="mq4p-k">якщо я тут довше 1 год поспіль</span>
          </span>
          <Toggle
            label="Нагадати про час"
            on={prefs.timeReminder}
            onChange={(v) => setPrefs({ timeReminder: v })}
          />
        </div>
        <a
          className="mq4m-support"
          href={vm.supportUrl}
          target="_blank"
          rel="noreferrer"
        >
          <span>Потрібна підтримка? Лінія «Грай відповідально»</span>
          <span className="mq4m-go" aria-hidden="true">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M7 17 17 7M8 7h9v9" />
            </svg>
          </span>
        </a>
      </Card>

      {/* ── Налаштування ── */}
      <Card title="Налаштування">
        <button
          type="button"
          className="mq4m-kv mq4m-tap"
          onClick={() => setSheet("lang")}
        >
          <span>Мова</span>
          <b>{vm.language === "en" ? "English" : "Українська"} ›</b>
        </button>
        <button
          type="button"
          className="mq4m-kv mq4m-tap"
          onClick={() => setSheet("tz")}
        >
          <span>Часовий пояс</span>
          <b>{tz} ›</b>
        </button>
        <div className="mq4m-kv">
          <span>Валюта</span>
          <Seg<"UAH" | "USD">
            label="Основна валюта"
            className="mq4m-mini"
            value={prefs.mainCurrency}
            options={[
              ["₴", "UAH"],
              ["$", "USD"],
            ]}
            onChange={(v) => setPrefs({ mainCurrency: v })}
          />
        </div>
        <div className="mq4m-kv">
          <span>Курс USD → UAH</span>
          <span className="mq4m-rate">
            <RateEdit value={vm.exchangeRate} onSave={vm.onRate} />
            <button
              type="button"
              className="mq4m-rate-btn"
              onClick={vm.onFetchRate}
              disabled={vm.isFetchingRate}
              aria-label="Оновити курс з відкритого джерела"
            >
              <span className={vm.isFetchingRate ? "mq4m-spin" : ""}>↻</span>
            </button>
          </span>
        </div>
        <button
          type="button"
          className="mq4m-kv mq4m-tap mq4m-sep"
          onClick={() => {
            openSubscreen();
            setNavOpen(true);
          }}
        >
          <span>Нижня панель</span>
          <b>{(prefs.navBar || DEF_BAR).map(sectLabel).join(", ")} ›</b>
        </button>
      </Card>

      {/* ── Публічний профіль ── */}
      <Card
        id="public"
        title="Публічний профіль"
        aside={
          <Toggle
            label="Публічний профіль"
            on={prefs.publicProfile}
            onChange={(v) => setPrefs({ publicProfile: v })}
          />
        }
      >
        <div className="mq4p-copy">
          <span className={`mq4p-url${vm.copied ? " is-copied" : ""}`}>
            {window.location.host}/user/
            <UserName username={vm.username} at={false} />
          </span>
          <button
            type="button"
            className="mq4p-btn is-white"
            onClick={vm.onCopy}
            disabled={!prefs.publicProfile}
          >
            {vm.copied ? "Скопійовано ✓" : "Копіювати"}
          </button>
        </div>
        <b className="mq4m-label">Показувати суми</b>
        <Seg<string>
          label="Показувати суми"
          value={prefs.publicShowAmounts ? "uah" : "pct"}
          options={[
            ["У гривнях", "uah"],
            ["Лише % і ROI", "pct"],
          ]}
          onChange={(v) => setPrefs({ publicShowAmounts: v === "uah" })}
        />
        <div className="mq4m-kv is-bold">
          <span>Очікувані — після завершення</span>
          <Toggle
            label="Очікувані — після завершення"
            on={prefs.publicPendingAfterFinish}
            onChange={(v) => setPrefs({ publicPendingAfterFinish: v })}
          />
        </div>
      </Card>

      {/* ── Дані й акаунт ── */}
      <Card
        title="Дані й акаунт"
        aside={
          <span className="mq4p-pill is-cream">
            {vm.backupDays == null
              ? "без бекапу"
              : vm.backupDays === 0
                ? "сьогодні"
                : `${vm.backupDays} дн.`}
          </span>
        }
      >
        <div className="mq4m-two">
          <button
            type="button"
            className="mq4p-btn is-white"
            onClick={vm.onBackup}
            disabled={vm.isExporting}
          >
            {vm.isExporting ? "Створюємо…" : "Бекап"}
          </button>
          <button
            type="button"
            className="mq4p-btn is-outline"
            onClick={vm.onOpenBackups}
          >
            Усі бекапи
          </button>
        </div>
        <button
          type="button"
          className="mq4m-kv mq4m-tap"
          onClick={vm.onExportCsv}
        >
          <span>Експорт CSV</span>
          <b>›</b>
        </button>
        {/* Небезпечна зона — варіант D: тихі червоні дії під лінією */}
        <div className="mq4m-dz" aria-label="Небезпечна зона">
          <button type="button" onClick={vm.onClear}>
            Очистити дані
            <span className="mq4p-k">акаунт лишається ›</span>
          </button>
          <button type="button" onClick={vm.onDelete}>
            Видалити акаунт
            <span className="mq4p-k">назавжди ›</span>
          </button>
        </div>
      </Card>

      <div className="mq4m-legal">
        <span className="mq4m-21">21+</span>
        <span>
          Інструмент обліку, не букмекер — не приймає ставки й не зберігає
          кошти.
        </span>
        <a
          href="#limits"
          onClick={(e) => {
            e.preventDefault();
            document
              .getElementById("limits")
              ?.scrollIntoView({ behavior: "smooth" });
          }}
        >
          Ліміти →
        </a>
      </div>

      <LangSheet
        open={sheet === "lang"}
        onOpenChange={(o) => !o && setSheet(null)}
        value={vm.language}
        onSave={(l) => {
          vm.onLanguageChange(l);
          setSheet(null);
        }}
      />
      <TzSheet
        open={sheet === "tz"}
        onOpenChange={(o) => !o && setSheet(null)}
        value={prefs.timezone}
        onSave={(z) => {
          setPrefs({ timezone: z });
          setSheet(null);
          toast.success("Часовий пояс збережено");
        }}
      />
    </div>
  );
}
