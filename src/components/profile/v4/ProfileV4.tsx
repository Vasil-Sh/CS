import { UserName } from "@/components/shell/UserName";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ProfileIcon } from "./profileIcons";
import SubscriptionCard from "./SubscriptionCard";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useData } from "@/contexts/DataContext";
import { BankrollService } from "@/lib/bankrollService";
import { UserDataService } from "@/lib/userDataService";
import type { Lang } from "@/lib/i18n";
import type { CS2Strategy } from "@/types/strategy";
import {
  dayDetails,
  bankAt,
  bankSeries,
  betDay,
  defaultStake,
  discipline,
  formatNumber,
  inPlay,
  isUah,
  journalCsv,
  losses,
  money,
  movementsTotal,
  percent,
  profitStats,
  shortDay,
  signedMoney,
  todayIso,
  type StakeMode,
} from "./profileV4Model";
import { useProfileV4 } from "./useProfileV4";
import {
  DeleteAccountDialog,
  RemoveMoveDialog,
  MoneyMoveDialog,
  BankDialog,
  BankDaySheet,
  MoneyMoveSheet,
} from "./ProfileV4Dialogs";
import { TIMEZONES } from "./ProfileV4Sheets";
import ProfileV4Phone from "./ProfileV4Phone";
import ProfileV4Start from "./ProfileV4Start";
import { useAppStore } from "@/stores/appStore";

const PHONE_QUERY = "(max-width: 640px)";
function useIsPhone() {
  const [phone, setPhone] = useState(
    () =>
      typeof window !== "undefined" &&
      !!window.matchMedia?.(PHONE_QUERY).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia?.(PHONE_QUERY);
    if (!mq) return;
    const on = () => setPhone(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return phone;
}
import "./ProfileV4.css";

export interface ProfileV4Props {
  username: string;
  language: Lang;
  onLanguageChange: (lang: Lang) => void;
  exchangeRate: number;
  onExchangeRateChange: (value: number) => void;
  onFetchRate: () => void;
  isFetchingRate: boolean;
  lastBackupDate: Date | null;
  storageSize: string;
  isExporting: boolean;
  isImporting: boolean;
  isClearing: boolean;
  onExport: () => void;
  onImport: (file: File) => void;
  onClear: () => void;
  onOpenBackups: () => void;
}

const PAUSES: [string, number][] = [
  ["Без паузи", 0],
  ["24 год", 24],
  ["7 днів", 24 * 7],
  ["30 днів", 24 * 30],
];

const SUPPORT_URL = "https://www.gamblingtherapy.org/";

function Card(p: {
  id?: string;
  title: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={p.id}
      className={`mq4p-card ${p.className || ""}`}
      aria-label={p.title}
    >
      <header className="mq4p-card-head">
        <h2>{p.title}</h2>
        {p.aside && <span className="mq4p-card-aside">{p.aside}</span>}
      </header>
      {p.children}
    </section>
  );
}

function Toggle(p: {
  on: boolean;
  onChange: (on: boolean) => void;
  label: string;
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
  options: [string, T][];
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
      {p.options.map(([label, v]) => (
        <button
          type="button"
          role="radio"
          aria-checked={p.value === v}
          key={String(v)}
          className={p.value === v ? "is-on" : ""}
          onClick={() => p.onChange(v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** A value that turns into a number field on click. */
function EditNumber(p: {
  value: number | null;
  display: ReactNode;
  label: string;
  suffix: string;
  min?: number;
  max?: number;
  onSave: (v: number | null) => void;
  allowEmpty?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);
  if (!editing)
    return (
      <button
        type="button"
        className="mq4p-edit"
        aria-label={`${p.label}: змінити`}
        onClick={() => {
          setDraft(p.value == null ? "" : String(p.value));
          setEditing(true);
        }}
      >
        {p.display}
      </button>
    );
  const commit = () => {
    setEditing(false);
    const raw = draft.replace(/\s/g, "").replace(",", ".");
    if (raw === "") {
      if (p.allowEmpty) p.onSave(null);
      return;
    }
    const v = Number(raw);
    if (!Number.isFinite(v)) return;
    p.onSave(Math.min(p.max ?? Infinity, Math.max(p.min ?? 0, Math.round(v))));
  };
  return (
    <span className="mq4p-edit-field">
      <input
        ref={inputRef}
        inputMode="numeric"
        aria-label={p.label}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setEditing(false);
        }}
      />
      <span>{p.suffix}</span>
    </span>
  );
}

function LimitBar(p: { used: number; limit: number | null }) {
  const share = p.limit ? Math.min(1, p.used / p.limit) : 0;
  const tone = share >= 1 ? "is-red" : share > 0 ? "is-yellow" : "";
  return (
    <span className="mq4p-track" aria-hidden="true">
      <span className={tone} style={{ width: `${share * 100}%` }} />
    </span>
  );
}

const daysAgo = (d: Date) =>
  Math.max(0, Math.floor((Date.now() - d.getTime()) / 86_400_000));
const daysWord = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? "день"
    : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)
      ? "дні"
      : "днів";

const BANK_START_KEY = "bank_start_day";

export default function ProfileV4(p: ProfileV4Props) {
  const { bets, isLoading } = useData();
  const v4 = useProfileV4(p.username);
  const isPhone = useIsPhone();
  const navigate = useNavigate();
  const bankrollVersion = useAppStore((s) => s.bankrollVersion);
  const bumpBankroll = useAppStore((s) => s.bumpBankroll);
  const { prefs, setPrefs, movements, maxStakePercent } = v4;
  const [moveOpen, setMoveOpen] = useState(false);
  const [bankEdit, setBankEdit] = useState<"UAH" | "USD" | null>(null);
  const [barSel, setBarSel] = useState<number | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [rateDraft, setRateDraft] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const today = todayIso();
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    // the cards render after the profile data arrives: wait a moment
    const t = window.setTimeout(
      () =>
        document
          .getElementById(hash.slice(1))
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      350,
    );
    return () => window.clearTimeout(t);
  }, [hash]);

  const strategy = useMemo(() => {
    const list =
      UserDataService.getUserData<CS2Strategy[]>(
        p.username,
        "strategies_data",
        [],
      ) || [];
    const id = UserDataService.getUserData<string>(
      p.username,
      "primary_strategy",
      "",
    );
    return list.find((s) => (s.id || s.name) === id) || null;
  }, [p.username]);

  const bank = useMemo(() => {
    const data = BankrollService.getBankrollData(p.username);
    const startUah = data?.initialBankUAH || 0;
    const uahBets = bets.filter(isUah);
    const stats = profitStats(uahBets);
    const moved = movementsTotal(movements);
    const current = Math.max(0, startUah + stats.profit + moved);
    const usd = BankrollService.getBankrollStatsDual(p.username, bets).usd;
    const days = [...uahBets.map(betDay), ...movements.map((m) => m.date)]
      .filter(Boolean)
      .sort();
    // the start day is kept: without it the first bar moved to «today»
    const kept = UserDataService.getUserData<string>(
      p.username,
      BANK_START_KEY,
      "",
    );
    const startDay = [kept, days[0]].filter(Boolean).sort()[0] || today;
    const series = bankSeries(startUah, startDay, uahBets, movements, today);
    return {
      startUah,
      startDay,
      current,
      moved,
      stats,
      usd: data && data.initialBankUSD > 0 ? usd : null,
      rateAtStart: data?.exchangeRate || 0,
      series,
      inPlay: inPlay(bets),
      at: bankAt(startUah, uahBets, movements),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bankrollVersion: re-read the stored bank after it changes
  }, [bets, movements, p.username, today, bankrollVersion]);
  useEffect(() => {
    if (!p.username || !bank.startUah) return;
    const kept = UserDataService.getUserData<string>(
      p.username,
      BANK_START_KEY,
      "",
    );
    if (kept !== bank.startDay)
      UserDataService.setUserDataSync(
        p.username,
        BANK_START_KEY,
        bank.startDay,
      );
  }, [p.username, bank.startUah, bank.startDay]);

  const disc = useMemo(
    () => discipline(bets, bank.at, maxStakePercent, strategy, today),
    [bets, bank.at, maxStakePercent, strategy, today],
  );
  const lost = useMemo(() => losses(bets, today), [bets, today]);
  const perDay =
    (strategy?.dailyLimit?.enabled && strategy.dailyLimit.maxBetsPerDay) ||
    (strategy?.activityLimits?.enabled &&
      strategy.activityLimits.maxBetsPerDay) ||
    null;
  const tilt =
    strategy?.activityLimits?.enabled &&
    strategy.activityLimits.blockAfterLosses
      ? strategy.activityLimits
      : null;
  const maxStakeUah = Math.round((bank.current * maxStakePercent) / 100);
  const stakeNow = defaultStake(prefs, bank.current, maxStakePercent);
  const pauseActive =
    prefs.recordPauseUntil && prefs.recordPauseUntil > Date.now();
  const pauseChoice = pauseActive ? prefs.recordPauseHours || 24 : 0;

  const maxBar = Math.max(1, ...bank.series.map((s) => s.bank));
  const fromStart = bank.current - bank.startUah - bank.moved;
  const usdInUah =
    bank.usd && p.exchangeRate > 0
      ? bank.current + bank.usd.currentBank * p.exchangeRate
      : null;

  const games = useMemo(() => {
    const cs = bets.filter((b) => /cs/i.test(b.game || "")).length;
    const dota = bets.filter((b) => /dota|дота/i.test(b.game || "")).length;
    return { all: bets.length, cs, dota };
  }, [bets]);

  const backupDays = p.lastBackupDate ? daysAgo(p.lastBackupDate) : null;
  const afterBackup = p.lastBackupDate
    ? bets.filter(
        (b) =>
          Date.parse(b.createdAt || b.date || "") > p.lastBackupDate!.getTime(),
      ).length
    : bets.length;
  const backupStale = backupDays == null || backupDays > 7;

  const publicUrl = `${window.location.origin}/user/${encodeURIComponent(p.username)}`;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      toast.success("Посилання скопійовано");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Не вдалося скопіювати — виділіть посилання вручну");
    }
  };

  const exportCsv = () => {
    if (!bets.length) {
      toast("Ще немає записів для експорту", {
        description:
          "Додайте перший запис — і CSV відкриється в Excel чи Google Sheets",
      });
      return;
    }
    const blob = new Blob([journalCsv(bets)], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `matchiq-journal-${today}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success("CSV збережено", { description: `${bets.length} записів` });
  };

  const commitRate = () => {
    if (rateDraft == null) return;
    const v = Number(rateDraft.replace(",", "."));
    setRateDraft(null);
    if (Number.isFinite(v) && v > 0 && v !== p.exchangeRate) {
      p.onExchangeRateChange(Math.round(v * 100) / 100);
      toast.success(`Курс ${formatNumber(v, 2)} ₴ збережено`);
    }
  };

  const brokenText = disc.broken.slice(0, 2).map((m) =>
    m.state === "stake"
      ? {
          day: `${shortDay(m.day)} · ${money(m.amount)}`,
          text: ` — ${formatNumber(m.share, 1)}% банку при ліміті ${maxStakePercent}%`,
        }
      : {
          day: shortDay(m.day),
          text: ` — коеф. ${formatNumber(m.odds, 2)} поза стратегією`,
        },
  );

  const selPoint = barSel != null ? bank.series[barSel] || null : null;
  /** $ moves live inside the stored $ bank: adding or removing one shifts it. */
  const shiftUsdBank = async (v: number) => {
    const d = BankrollService.getBankrollData(p.username);
    await BankrollService.setInitialBank(
      p.username,
      Math.max(0, (d?.initialBankUSD || 0) + v),
      "USD",
      p.exchangeRate,
    );
  };
  /** The × asks first; the removal itself happens in the dialog. */
  const [toRemove, setToRemove] = useState<(typeof movements)[number] | null>(
    null,
  );
  const dialogs = (
    <>
      <RemoveMoveDialog
        move={toRemove}
        label={
          toRemove
            ? signedMoney(
                toRemove.kind === "in" ? toRemove.amount : -toRemove.amount,
                toRemove.currency,
              )
            : ""
        }
        onClose={() => setToRemove(null)}
        onConfirm={() => {
          if (toRemove) doRemoveMovement(toRemove);
          setToRemove(null);
        }}
      />
      <BankDaySheet
        point={selPoint}
        usd={bank.usd ? bank.usd.currentBank : null}
        prevBank={
          barSel != null && barSel > 0 ? bank.series[barSel - 1].bank : null
        }
        details={selPoint ? dayDetails(bets, movements, selPoint.day) : null}
        onOpenChange={(o) => !o && setBarSel(null)}
        onJournal={() => {
          setBarSel(null);
          navigate("/app/my-bets?tab=records");
        }}
      />
      <BankDialog
        open={bankEdit != null}
        onOpenChange={(o) => !o && setBankEdit(null)}
        currency={bankEdit || "UAH"}
        current={
          bankEdit === "USD"
            ? BankrollService.getBankrollData(p.username)?.initialBankUSD ||
              null
            : BankrollService.getBankrollData(p.username)?.initialBankUAH ||
              null
        }
        onSave={async (amount) => {
          const cur = bankEdit || "UAH";
          await BankrollService.setInitialBank(
            p.username,
            amount,
            cur,
            p.exchangeRate,
          );
          bumpBankroll();
          toast.success(
            cur === "USD"
              ? "Банк у доларах збережено"
              : "Стартовий банк збережено",
            { description: money(amount, cur) },
          );
        }}
      />
      {isPhone && (
        <MoneyMoveSheet
          open={moveOpen}
          onOpenChange={setMoveOpen}
          bankUah={bank.current}
          bankUsd={bank.usd ? bank.usd.currentBank : null}
          inPlay={bank.inPlay}
          today={today}
          onSave={async (m) => {
            if (m.currency === "USD") {
              await shiftUsdBank(m.kind === "in" ? m.amount : -m.amount);
            }
            v4.addMovement(m);
            bumpBankroll();
            toast.success(
              m.kind === "in"
                ? `Відмічено: поклали ${money(m.amount, m.currency)}`
                : `Відмічено: зняли ${money(m.amount, m.currency)}`,
            );
          }}
        />
      )}
      <MoneyMoveDialog
        open={moveOpen && !isPhone}
        onOpenChange={setMoveOpen}
        bank={bank.current}
        inPlay={bank.inPlay}
        profit={bank.stats.profit}
        maxStakePercent={maxStakePercent}
        prefs={prefs}
        today={today}
        onSave={(m) => {
          v4.addMovement(m);
          toast.success(
            m.kind === "in"
              ? `Відмічено: поклали ${money(m.amount)}`
              : `Відмічено: зняли ${money(m.amount)}`,
            {
              description: `Банк тепер ${money(bank.current + (m.kind === "in" ? m.amount : -m.amount))}`,
            },
          );
        }}
      />
      <DeleteAccountDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        records={bets.length}
        publicUrl={publicUrl.replace(/^https?:\/\//, "")}
        onExportCsv={exportCsv}
      />
    </>
  );

  const removeMovement = (m: (typeof movements)[number]) => setToRemove(m);
  const doRemoveMovement = async (m: (typeof movements)[number]) => {
    const v = m.kind === "in" ? m.amount : -m.amount;
    const usd = m.currency === "USD";
    if (usd) await shiftUsdBank(-v);
    v4.removeMovement(m.id);
    toast("Рух коштів прибрано", {
      action: {
        label: "Скасувати",
        onClick: async () => {
          if (usd) await shiftUsdBank(v);
          v4.addMovement({
            kind: m.kind,
            amount: m.amount,
            date: m.date,
            note: m.note,
            currency: m.currency,
          });
        },
      },
    });
  };

  // A new account: «Перші кроки», доки не задано стартовий банк і ліміти.
  // Щойно обидва кроки готові — звичайний профіль, навіть без записів.
  const startData =
    !isLoading && bets.length === 0
      ? BankrollService.getBankrollData(p.username)
      : null;
  const setupDone =
    !!startData &&
    !!(startData.initialBankUAH || startData.initialBankUSD) &&
    !!prefs.dailyLossLimit;
  if (!isLoading && bets.length === 0 && !setupDone) {
    const data = startData;
    return (
      <>
        <ProfileV4Start
          isPhone={isPhone}
          onOpenBackups={p.onOpenBackups}
          username={p.username}
          bankSet={
            data && (data.initialBankUAH || data.initialBankUSD)
              ? data.initialBankUAH
              : null
          }
          prefs={prefs}
          setPrefs={setPrefs}
          maxStakePercent={maxStakePercent}
          onMaxStake={v4.setMaxStake}
          onSaveBank={async (amount, currency) => {
            await BankrollService.setInitialBank(
              p.username,
              amount,
              currency,
              p.exchangeRate,
            );
            bumpBankroll();
          }}
          publicUrl={publicUrl}
          language={p.language}
          onLanguageChange={p.onLanguageChange}
          exchangeRate={p.exchangeRate}
          onExchangeRateChange={p.onExchangeRateChange}
          onFetchRate={p.onFetchRate}
          isFetchingRate={p.isFetchingRate}
          onImport={p.onImport}
          onDelete={() => setDeleteOpen(true)}
        />
        {dialogs}
      </>
    );
  }

  if (isPhone)
    return (
      <>
        <ProfileV4Phone
          vm={{
            username: p.username,
            language: p.language,
            onLanguageChange: p.onLanguageChange,
            exchangeRate: p.exchangeRate,
            onFetchRate: p.onFetchRate,
            isFetchingRate: p.isFetchingRate,
            prefs,
            setPrefs,
            bank,
            fromStart,
            movements,
            onRemoveMovement: removeMovement,
            disc,
            lost,
            perDay: perDay || null,
            tilt,
            maxStakePercent,
            maxStakeUah,
            onMaxStake: v4.setMaxStake,
            stakeNow,
            pauseActive: !!pauseActive,
            pauseChoice,
            pauses: PAUSES,
            supportUrl: SUPPORT_URL,
            publicUrl,
            copied,
            onCopy: copyLink,
            backupDays,
            onBackup: p.onExport,
            isExporting: p.isExporting,
            onOpenBackups: p.onOpenBackups,
            onExportCsv: exportCsv,
            hasBets: bets.length > 0,
            onMove: () => setMoveOpen(true),
            onUsd: () => setBankEdit("USD"),
            onBar: (i: number) => setBarSel(i),
            barSel,
            onUah: () => setBankEdit("UAH"),
            onRate: p.onExchangeRateChange,
            onClear: p.onClear,
            onDelete: () => setDeleteOpen(true),
          }}
        />
        {dialogs}
      </>
    );

  return (
    <div className="mq4p">
      <header className="mq4p-head">
        <span className="mq4p-head-text">
          <h1>Профіль</h1>
          <p className="mq4p-short">Банк, правила й налаштування</p>
          <p className="mq4p-long">
            Ваш банк, ліміти й налаштування. Записи й вінрейт — у{" "}
            <Link to="/app/my-bets">Журналі</Link>, графіки — в{" "}
            <Link to="/app/analytics">Аналітиці</Link>.
          </p>
        </span>
        <Link
          to={`/user/${encodeURIComponent(p.username)}`}
          className="mq4p-head-pub"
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

      <SubscriptionCard username={p.username} isPhone={false} />

      <div className="mq4p-grid mq4p-grid-2">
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
          <div className="mq4p-banks">
            <div className="mq4p-tile mq4p-banktile">
              <span className="mq4p-banktile-t">
                <span className="mq4p-k">Банк · гривні</span>
                <b className="mq4p-big">{money(bank.current)}</b>
                <span className="mq4p-k">основний · ставки в ₴</span>
              </span>
              <button
                type="button"
                className="mq4p-pen"
                aria-label="Редагувати банк ₴"
                title="Стартовий банк"
                onClick={() => setBankEdit("UAH")}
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
                  <path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z" />
                </svg>
              </button>
            </div>
            <div className="mq4p-tile mq4p-banktile">
              <span className="mq4p-banktile-t">
                <span className="mq4p-k">Банк · долари</span>
                {bank.usd ? (
                  <>
                    <b className="mq4p-big">
                      {money(bank.usd.currentBank, "USD")}
                    </b>
                    <span className="mq4p-k">
                      курс фіксується на дату запису
                    </span>
                  </>
                ) : (
                  <>
                    <b className="mq4p-big is-muted">—</b>
                    <span className="mq4p-k">
                      з’явиться з першою ставкою в $
                    </span>
                  </>
                )}
              </span>
              <button
                type="button"
                className="mq4p-pen"
                aria-label="Редагувати банк $"
                title="Банк у доларах"
                onClick={() => setBankEdit("USD")}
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
                  <path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z" />
                </svg>
              </button>
            </div>
          </div>

          <div className="mq4p-tile mq4p-chart">
            <div className="mq4p-chart-head">
              <span>Банк у часі · ₴</span>
              <span className="mq4p-k">
                від старту{" "}
                <b className={fromStart < 0 ? "is-red" : "is-green"}>
                  {signedMoney(fromStart)} ·{" "}
                  {percent(
                    bank.startUah > 0 ? (fromStart / bank.startUah) * 100 : 0,
                  )}
                </b>
                {usdInUah != null && <> · разом з $ ≈ {money(usdInUah)}</>}
              </span>
            </div>
            <div
              className="mq4p-bars"
              role="img"
              aria-label={`Банк від ${money(bank.startUah)} до ${money(bank.current)}`}
            >
              {bank.series.map((pt, i) => (
                <span className="mq4p-bar-col" key={`${pt.day}-${i}`}>
                  <span className="mq4p-bar-tag">
                    {pt.kind === "start"
                      ? "старт"
                      : pt.kind === "now"
                        ? "зараз"
                        : pt.kind === "move"
                          ? pt.label
                          : ""}
                  </span>
                  <button
                    type="button"
                    aria-label={`${shortDay(pt.day)}: ${money(pt.bank)}`}
                    onClick={() => setBarSel(i)}
                    className={`mq4p-bar is-${pt.kind}${barSel === i ? " is-sel" : ""}`}
                    style={{
                      height: `${Math.max(4, (pt.bank / maxBar) * 64)}px`,
                      animationDelay: `${i * 40}ms`,
                    }}
                    title={`${shortDay(pt.day)} · ${money(pt.bank)}`}
                  />
                  <span className="mq4p-bar-day">{shortDay(pt.day)}</span>
                </span>
              ))}
            </div>
          </div>

          <Link to="/app/my-bets" className="mq4p-line">
            <span>
              Прибуток за весь час{" "}
              <b className={bank.stats.profit < 0 ? "is-red" : "is-green"}>
                {signedMoney(bank.stats.profit)}
              </b>{" "}
              · ROI від обігу{" "}
              <b className={bank.stats.roi < 0 ? "is-red" : "is-green"}>
                {bank.stats.settled < 20 ? (
                  <span
                    className="is-muted"
                    title="менше 20 записів — рано судити"
                  >
                    {percent(bank.stats.roi, 0)}
                  </span>
                ) : (
                  percent(bank.stats.roi, 0)
                )}
              </b>
            </span>
            <span className="mq4p-link">Журнал →</span>
          </Link>

          <div className="mq4p-note-box">
            <p>
              MatchIQ — інструмент обліку, не букмекер: не приймає й не зберігає
              гроші. Якщо ви поклали чи зняли кошти у <b>своєму букмекері</b> —
              відмітьте це тут, щоб банк збігався, а прибуток рахувався лише зі
              ставок.
            </p>
            <button
              type="button"
              className="mq4p-btn is-outline"
              onClick={() => setMoveOpen(true)}
            >
              ± Відмітити рух коштів
            </button>
          </div>

          <div className="mq4p-history">
            <span className="mq4p-sub">Історія руху</span>
            {[...movements].reverse().map((m) => (
              <div className="mq4p-hrow" key={m.id}>
                <span
                  className={`mq4p-hico ${m.kind === "in" ? "is-green" : "is-red"}`}
                  aria-hidden="true"
                >
                  {m.kind === "in" ? "+" : "−"}
                </span>
                <span className="mq4p-hmain">
                  <b>
                    {m.kind === "in"
                      ? "Поклали у букмекера"
                      : "Зняли з букмекера"}
                  </b>
                  <span>
                    {shortDay(m.date)} · {m.note || "відмічено вручну"}
                  </span>
                </span>
                <b className={m.kind === "in" ? "is-green" : "is-red"}>
                  {signedMoney(m.kind === "in" ? m.amount : -m.amount)}
                </b>
                <button
                  type="button"
                  className="mq4p-x"
                  aria-label="Прибрати цей рух коштів"
                  onClick={() => removeMovement(m)}
                >
                  ✕
                </button>
              </div>
            ))}
            {bank.usd && (
              <div className="mq4p-hrow">
                <span className="mq4p-hico is-green" aria-hidden="true">
                  +
                </span>
                <span className="mq4p-hmain">
                  <b>Банк у доларах</b>
                  <span>окремий рахунок у букмекера</span>
                </span>
                <b className="is-green">
                  +{money(bank.usd.initialBank, "USD")}
                </b>
                <span />
              </div>
            )}
            <div className="mq4p-hrow">
              <span className="mq4p-hico" aria-hidden="true">
                <ProfileIcon name="bank" />
              </span>
              <span className="mq4p-hmain">
                <b>Стартовий банк</b>
                <span>{shortDay(bank.startDay)} · від нього рахується ROI</span>
              </span>
              <b>{money(bank.startUah)}</b>
              <span />
            </div>
          </div>
          {bank.moved !== 0 && (
            <p className="mq4p-foot-note">
              <i className="mq4p-dot is-yellow" aria-hidden="true" />
              <span>
                Без цих {money(Math.abs(bank.moved))} банк був би{" "}
                <b>{money(bank.current - bank.moved)}</b> — тому прибуток і ROI
                рахуємо лише зі ставок.
              </span>
            </p>
          )}
        </Card>

        {/* ── Ліміти й відповідальна гра ── */}
        <Card
          title="Ліміти й відповідальна гра"
          aside={<span className="mq4p-k">діють у «Додати запис»</span>}
        >
          <div className="mq4p-tile">
            <div className="mq4p-row-head">
              <span>Дисципліна · за 30 днів</span>
              <b className={disc.broken.length ? "is-yellow" : "is-green"}>
                {disc.total ? (
                  <>
                    {disc.ok} з {disc.total}
                    <span className="mq4p-wide"> записів за правилами</span>
                  </>
                ) : (
                  "записів ще немає"
                )}
              </b>
            </div>
            {disc.total > 0 && (
              <div className="mq4p-disc" aria-hidden="true">
                {disc.shown.map((m, i) => (
                  <span
                    key={m.key}
                    className={`is-${m.state}`}
                    style={{ animationDelay: `${i * 70}ms` }}
                  />
                ))}
              </div>
            )}
            {brokenText.length > 0 && (
              <p className="mq4p-k">
                {brokenText.map((b, i) => (
                  <span key={i}>
                    <b
                      className={
                        i === 0 && disc.broken[0].state === "stake"
                          ? "is-red"
                          : "is-yellow"
                      }
                    >
                      {b.day}
                    </b>
                    {b.text}
                    {i < brokenText.length - 1 ? " · " : ". "}
                  </span>
                ))}
                Без{" "}
                {disc.broken.length === 1
                  ? "цього"
                  : `цих ${disc.broken.length}`}{" "}
                прибуток був би{" "}
                <b
                  className={
                    disc.profitWithoutBroken < 0 ? "is-red" : "is-green"
                  }
                >
                  {signedMoney(disc.profitWithoutBroken)}
                </b>
                .
              </p>
            )}
          </div>

          <div className="mq4p-banks">
            <div className="mq4p-tile">
              <span className="mq4p-k">Макс. ставка</span>
              <span className="mq4p-mid">
                <EditNumber
                  value={maxStakePercent}
                  label="Макс. ставка, % банку"
                  suffix="%"
                  min={1}
                  max={100}
                  onSave={(v) => v != null && v4.setMaxStake(v)}
                  display={<b>{maxStakePercent}%</b>}
                />
                <span className="mq4p-k"> банку · {money(maxStakeUah)}</span>
              </span>
            </div>
            <div className="mq4p-tile">
              <span className="mq4p-k">Записів на день</span>
              <span className="mq4p-mid">
                <b>{perDay ?? "—"}</b>
                <span className="mq4p-k">
                  &nbsp;
                  {perDay ? (
                    `за стратегією · сьогодні ${bets.filter((b) => betDay(b) === today).length}`
                  ) : (
                    <Link to="/app/strategy">задати в стратегії</Link>
                  )}
                </span>
              </span>
            </div>
          </div>

          {(
            [
              [
                "Ліміт програшу · сьогодні",
                "dailyLossLimit",
                lost.today,
                bank.inPlay > 0 &&
                prefs.dailyLossLimit != null &&
                lost.today + bank.inPlay > prefs.dailyLossLimit
                  ? `у грі ${money(bank.inPlay)} — якщо все програє, ліміт буде перевищено на ${money(lost.today + bank.inPlay - prefs.dailyLossLimit)}`
                  : "програш за сьогодні · виграші ліміт не поповнюють",
              ],
              [
                "Ліміт програшу · тиждень",
                "weeklyLossLimit",
                lost.week,
                "програно з понеділка · виграші ліміт не поповнюють",
              ],
            ] as const
          ).map(([title, key, used, hint]) => {
            const limit = prefs[key];
            return (
              <div className="mq4p-limit" key={key}>
                <div className="mq4p-row-head">
                  <b>{title}</b>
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
                    {limit ? (
                      <span className="mq4p-k">з </span>
                    ) : (
                      <span className="mq4p-k">· </span>
                    )}
                    <EditNumber
                      value={limit}
                      label={title}
                      suffix="₴"
                      allowEmpty
                      onSave={(v) => setPrefs({ [key]: v && v > 0 ? v : null })}
                      display={
                        <span className="mq4p-k">
                          {limit ? money(limit) : "ліміт не задано"}
                        </span>
                      }
                    />
                  </span>
                </div>
                <LimitBar used={used} limit={limit} />
                <span className="mq4p-k">{hint}</span>
              </div>
            );
          })}

          <div className="mq4p-setrow">
            <span>
              <b>Пауза після {tilt?.blockAfterLosses ?? 3} програшів поспіль</b>
              <span className="mq4p-k">
                {tilt
                  ? `на ${Math.round((tilt.blockDurationMinutes ?? 720) / 60)} год · з основної стратегії «${strategy?.name}»`
                  : "вмикається в основній стратегії"}
              </span>
            </span>
            <Link
              to="/app/strategy"
              className={`mq4p-chip${tilt ? " is-on" : ""}`}
            >
              {tilt ? "Увімкнено" : "Налаштувати"} →
            </Link>
          </div>

          <div className="mq4p-sep" />
          <div className="mq4p-row-head">
            <b>Сума за замовчуванням</b>
            <b>
              {prefs.stakeMode === "percent" ? `${prefs.stakePercent}% · ` : ""}
              {money(stakeNow)}
            </b>
          </div>
          <Seg<StakeMode>
            label="Сума за замовчуванням"
            value={prefs.stakeMode}
            options={[
              ["Фіксована", "fixed"],
              ["% банку", "percent"],
              ["Келлі ½", "kelly"],
            ]}
            onChange={(v) => setPrefs({ stakeMode: v })}
          />
          <span className="mq4p-k">
            {prefs.stakeMode === "fixed" ? (
              <>
                Завжди{" "}
                <EditNumber
                  value={prefs.fixedStake}
                  label="Фіксована сума"
                  suffix="₴"
                  min={1}
                  onSave={(v) => v && setPrefs({ fixedStake: v })}
                  display={<u>{money(prefs.fixedStake)}</u>}
                />{" "}
                — незалежно від банку.
              </>
            ) : prefs.stakeMode === "percent" ? (
              <>
                <EditNumber
                  value={prefs.stakePercent}
                  label="Відсоток банку"
                  suffix="%"
                  min={1}
                  max={maxStakePercent}
                  onSave={(v) => v && setPrefs({ stakePercent: v })}
                  display={<u>{prefs.stakePercent}%</u>}
                />{" "}
                від банку: банк росте — ставка росте.
              </>
            ) : (
              "Половина Келлі від вашої впевненості й коефіцієнта, але не більше макс. ставки."
            )}
          </span>

          <div className="mq4p-sep" />
          <span className="mq4p-stack">
            <b>Пауза від записів</b>
            <span className="mq4p-k mq4p-block">
              {pauseActive
                ? `«Додати запис» вимкнено до ${new Date(prefs.recordPauseUntil!).toLocaleString("uk-UA", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}; журнал і аналітика доступні`
                : "на цей час «Додати запис» вимкнено, журнал і аналітика доступні"}
            </span>
          </span>
          <Seg<number>
            label="Пауза від записів"
            className="is-dark"
            value={pauseChoice}
            options={PAUSES}
            onChange={(h) => {
              setPrefs({
                recordPauseUntil: h ? Date.now() + h * 3_600_000 : null,
                recordPauseHours: h || null,
              });
              toast.success(h ? "Пауза від записів увімкнена" : "Паузу знято");
            }}
          />
          <div className="mq4p-setrow">
            <span>
              <b>Нагадати про час</b>
              <span className="mq4p-k">
                якщо я в застосунку довше 1 год поспіль
              </span>
            </span>
            <Toggle
              label="Нагадати про час"
              on={prefs.timeReminder}
              onChange={(v) => setPrefs({ timeReminder: v })}
            />
          </div>
          <a
            className="mq4p-line"
            href={SUPPORT_URL}
            target="_blank"
            rel="noreferrer"
          >
            <span>
              Потрібна підтримка? Безкоштовна анонімна допомога Gambling Therapy
            </span>
            <span className="mq4p-link">↗</span>
          </a>
        </Card>
      </div>

      {/* ── Налаштування ── */}
      <Card
        id="settings"
        title="Налаштування"
        aside={
          <span className="mq4p-k">
            <i className="mq4p-dot is-green" />{" "}
            {v4.syncError
              ? "збережено на пристрої · синхронізуємо пізніше"
              : "зберігається автоматично"}
          </span>
        }
      >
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
              value={prefs.timezone}
              onChange={(e) => {
                setPrefs({ timezone: e.target.value });
                toast.success("Часовий пояс збережено");
              }}
            >
              <option value="auto">
                Автоматично · {Intl.DateTimeFormat().resolvedOptions().timeZone}
              </option>
              {TIMEZONES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <span className="mq4p-k">час матчів і «сьогодні»</span>
          </label>
          <div className="mq4p-field">
            <span>Основна валюта</span>
            <Seg<"UAH" | "USD">
              label="Основна валюта"
              className="is-wide"
              value={prefs.mainCurrency}
              options={[
                ["₴ гривня", "UAH"],
                ["$ долар", "USD"],
              ]}
              onChange={(v) => setPrefs({ mainCurrency: v })}
            />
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
                onBlur={commitRate}
                onKeyDown={(e) => e.key === "Enter" && commitRate()}
              />
              <button
                type="button"
                className={`mq4p-round${p.isFetchingRate ? " is-spin" : ""}`}
                aria-label="Оновити курс"
                onClick={p.onFetchRate}
                disabled={p.isFetchingRate}
              >
                ↻
              </button>
            </span>
            <span className="mq4p-k">
              {p.isFetchingRate
                ? "оновлюємо…"
                : "↻ — актуальний курс із відкритого джерела"}
            </span>
          </div>
        </div>
      </Card>

      <div className="mq4p-grid mq4p-grid-2b">
        {/* ── Публічний профіль ── */}
        <Card
          id="public"
          title="Публічний профіль"
          aside={
            <span className="mq4p-inline">
              <Toggle
                label="Публічний профіль"
                on={prefs.publicProfile}
                onChange={(v) => setPrefs({ publicProfile: v })}
              />
              <b className="mq4p-wide">
                {prefs.publicProfile ? "Публічний" : "Прихований"}
              </b>
            </span>
          }
        >
          <div className="mq4p-copy">
            <span className={`mq4p-url${copied ? " is-copied" : ""}`}>
              {window.location.host}/user/
              <UserName username={p.username} at={false} />
            </span>
            <button
              type="button"
              className="mq4p-btn is-white"
              onClick={copyLink}
              disabled={!prefs.publicProfile}
            >
              {copied ? "Скопійовано ✓" : "Копіювати"}
            </button>
          </div>
          <div className="mq4p-sep" />
          <div className="mq4p-setrow">
            <span>
              <b>Показувати суми</b>
              <span className="mq4p-k">
                {prefs.publicShowAmounts
                  ? "інші бачать суми у гривнях"
                  : "інші бачать ROI, вінрейт і % банку, без сум"}
              </span>
            </span>
            <Seg<string>
              label="Показувати суми"
              value={prefs.publicShowAmounts ? "uah" : "pct"}
              options={[
                ["У гривнях", "uah"],
                ["Лише % і ROI", "pct"],
              ]}
              onChange={(v) => setPrefs({ publicShowAmounts: v === "uah" })}
            />
          </div>
          <div className="mq4p-setrow">
            <span>
              <b>Очікувані — лише після завершення</b>
              <span className="mq4p-k">
                щоб ніхто не копіював прогноз до матчу
              </span>
            </span>
            <Toggle
              label="Очікувані — лише після завершення"
              on={prefs.publicPendingAfterFinish}
              onChange={(v) => setPrefs({ publicPendingAfterFinish: v })}
            />
          </div>
          <div className="mq4p-setrow">
            <span>
              <b>Показувати юзернейм</b>
              <span className="mq4p-k">
                якщо вимкнено — заблюрений на цьому пристрої
              </span>
            </span>
            <Toggle
              label="Показувати юзернейм"
              on={prefs.showUsername}
              onChange={(v) => setPrefs({ showUsername: v })}
            />
          </div>
          <div className="mq4p-setrow">
            <b>Гра за замовчуванням</b>
            <Seg<"all" | "CS2" | "Dota 2">
              label="Гра за замовчуванням"
              value={prefs.publicDefaultGame}
              options={[
                [`Усі · ${games.all}`, "all"],
                [`CS2 · ${games.cs}`, "CS2"],
                [`Dota 2 · ${games.dota}`, "Dota 2"],
              ]}
              onChange={(v) => setPrefs({ publicDefaultGame: v })}
            />
          </div>
          <Link
            to={`/user/${encodeURIComponent(p.username)}`}
            className="mq4p-more"
          >
            Подивитися як бачать інші →
          </Link>
        </Card>

        {/* ── Дані й акаунт ── */}
        <Card
          title="Дані й акаунт"
          aside={
            backupStale && (
              <span className="mq4p-pill is-cream">Час оновити бекап</span>
            )
          }
        >
          <div className="mq4p-tile mq4p-backup">
            <span>
              <b className="mq4p-big is-mid">
                {backupDays == null
                  ? "Бекапу ще немає"
                  : backupDays === 0
                    ? "Сьогодні"
                    : `${backupDays} ${daysWord(backupDays)} тому`}
              </b>
              <span className="mq4p-k">
                {p.lastBackupDate
                  ? `${shortDay(p.lastBackupDate.toISOString())} · `
                  : ""}
                {p.storageSize} КБ ·{" "}
                {p.lastBackupDate
                  ? `після нього +${afterBackup} ${afterBackup === 1 ? "запис" : "записи"}`
                  : `${afterBackup} записів без копії`}
              </span>
            </span>
            <button
              type="button"
              className="mq4p-btn is-white"
              onClick={p.onExport}
              disabled={p.isExporting}
            >
              {p.isExporting ? "Створюємо…" : "Створити бекап"}
            </button>
          </div>
          <div className="mq4p-actions">
            <button
              type="button"
              className="mq4p-btn is-outline"
              onClick={exportCsv}
              disabled={!bets.length}
            >
              Експорт CSV
            </button>
            <button
              type="button"
              className="mq4p-btn is-outline"
              onClick={() => fileRef.current?.click()}
              disabled={p.isImporting}
            >
              {p.isImporting ? "Відновлюємо…" : "Відновити з бекапу"}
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
            <button
              type="button"
              className="mq4p-more"
              onClick={p.onOpenBackups}
            >
              Усі бекапи
            </button>
          </div>
        </Card>
      </div>

      {/* ── Небезпечна зона ── */}
      <section className="mq4p-danger" aria-label="Небезпечна зона">
        <header>
          <h2>Небезпечна зона</h2>
          <span className="mq4p-k">
            ці дії не можна скасувати — спершу зробіть бекап
          </span>
        </header>
        <div className="mq4p-danger-grid">
          <div className="mq4p-setrow">
            <span>
              <b>Очистити дані</b>
              <span className="mq4p-k">записи й банк, акаунт лишається</span>
            </span>
            <button
              type="button"
              className="mq4p-btn is-danger"
              onClick={p.onClear}
              disabled={p.isClearing}
            >
              Очистити
            </button>
          </div>
          <div className="mq4p-setrow">
            <span>
              <b>Видалити акаунт</b>
              <span className="mq4p-k">
                назавжди, разом з публічною сторінкою
              </span>
            </span>
            <button
              type="button"
              className="mq4p-btn is-danger"
              onClick={() => setDeleteOpen(true)}
            >
              Видалити
            </button>
          </div>
        </div>
      </section>

      <p className="mq4p-legal">
        MatchIQ — інструмент обліку, не букмекер: не приймає ставки й не
        зберігає кошти. Ліміти — ваш інструмент самоконтролю. 21+ ·
        Відповідальна гра: ліміти в Профілі.
      </p>

      {dialogs}
    </div>
  );
}
