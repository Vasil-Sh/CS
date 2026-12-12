import { useEffect, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import {
  defaultStake,
  formatNumber,
  money,
  signedMoney,
  signedMovement,
  type BankMovement,
  type BankPoint,
  type DayDetails,
  type ProfilePrefs,
} from "./profileV4Model";

interface MoveProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bank: number;
  inPlay: number;
  profit: number;
  maxStakePercent: number;
  prefs: ProfilePrefs;
  today: string;
  onSave: (m: Omit<BankMovement, "id">) => void;
}

/** «Відмітити рух коштів»: shows the effect on the bank before saving. */
export function MoneyMoveDialog(p: MoveProps) {
  const [kind, setKind] = useState<"in" | "out">("in");
  const [raw, setRaw] = useState("");
  const [date, setDate] = useState(p.today);
  const [note, setNote] = useState("");
  const [shake, setShake] = useState(0);

  useEffect(() => {
    if (p.open) {
      setKind("in");
      setRaw("");
      setDate(p.today);
      setNote("");
    }
  }, [p.open, p.today]);

  const amount = Math.round(
    Number(raw.replace(/\s/g, "").replace(",", ".")) || 0,
  );
  const free = Math.max(0, p.bank - p.inPlay);
  const tooMuch = kind === "out" && amount > free;
  const after = p.bank + (kind === "in" ? amount : -amount);
  const stakeBefore = Math.round((p.bank * p.maxStakePercent) / 100);
  const stakeAfter = Math.round((Math.max(0, after) * p.maxStakePercent) / 100);
  const defBefore = defaultStake(p.prefs, p.bank, p.maxStakePercent);
  const defAfter = defaultStake(p.prefs, Math.max(0, after), p.maxStakePercent);
  const chips: [string, number][] =
    kind === "in"
      ? [
          ["+500", 500],
          ["+1 000", 1000],
          ["+2 000", 2000],
          ["+5 000", 5000],
        ]
      : [
          ["−1 000", 1000],
          ["−3 000", 3000],
          ["Половину", Math.floor(free / 2)],
          ["Усе вільне", free],
        ];
  const invalid = amount <= 0 || tooMuch || !date || date > p.today;

  const save = () => {
    if (invalid) {
      setShake((n) => n + 1);
      return;
    }
    p.onSave({ kind, amount, date, note: note.trim() || undefined });
    p.onOpenChange(false);
  };

  return (
    <Dialog open={p.open} onOpenChange={p.onOpenChange}>
      <SwipeSheet className="mq4p-dialog" onClose={() => p.onOpenChange(false)}>
        <div className="mq4p-dlg-head">
          <span
            className={`mq4p-dlg-ico ${kind === "in" ? "is-green" : "is-grey"}`}
            aria-hidden="true"
          >
            {kind === "in" ? "+" : "−"}
          </span>
          <span>
            <DialogTitle>
              {kind === "in"
                ? "Відмітити: поклали гроші"
                : "Відмітити: зняли гроші"}
            </DialogTitle>
            <DialogDescription>
              {kind === "in"
                ? "Ви поповнили рахунок у своєму букмекері. Гроші не проходять через MatchIQ — ми лише оновимо банк."
                : "Ви вивели кошти з рахунку в букмекера. Програшем це не вважається."}
            </DialogDescription>
          </span>
          <DialogClose className="mq4p-round" aria-label="Закрити">
            ✕
          </DialogClose>
        </div>

        <div
          className="mq4p-seg is-wide"
          role="radiogroup"
          aria-label="Що сталося"
        >
          {(
            [
              ["Поклали", "in"],
              ["Зняли", "out"],
            ] as const
          ).map(([l, v]) => (
            <button
              type="button"
              role="radio"
              aria-checked={kind === v}
              key={v}
              className={kind === v ? "is-on" : ""}
              onClick={() => setKind(v)}
            >
              {l}
            </button>
          ))}
        </div>

        <label className="mq4p-field">
          <span>Сума, ₴</span>
          <input
            key={shake}
            className={`mq4p-amount${shake && invalid ? " is-error" : ""}`}
            inputMode="numeric"
            placeholder="0"
            value={raw}
            onChange={(e) => setRaw(e.target.value.replace(/[^\d\s,.]/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && save()}
          />
        </label>
        <div className="mq4p-chips">
          {chips.map(([l, v]) => (
            <button
              type="button"
              key={l}
              className={amount === v && v > 0 ? "is-on" : ""}
              onClick={() => setRaw(String(v))}
              disabled={v <= 0}
            >
              {l}
            </button>
          ))}
        </div>
        {tooMuch && (
          <p className="mq4p-err" role="alert">
            Вільно лише {money(free)}: ще {money(p.inPlay)} у грі.
          </p>
        )}

        <div className="mq4p-two">
          <label className="mq4p-field">
            <span>Дата</span>
            <input
              type="date"
              value={date}
              max={p.today}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className="mq4p-field">
            <span>Примітка</span>
            <input
              placeholder="необов’язково"
              maxLength={80}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        </div>

        <div className="mq4p-preview">
          <span>
            Банк
            <b className={amount > 0 ? (kind === "in" ? "is-green" : "") : ""}>
              {money(p.bank)} → {money(Math.max(0, after))}
            </b>
          </span>
          {kind === "in" ? (
            <span>
              Прибуток за весь час <b>{money(p.profit)} без змін</b>
            </span>
          ) : (
            <span>
              У грі зараз{" "}
              <b>
                {money(p.inPlay)}
                {amount > 0 && !tooMuch ? " · залишиться покрито" : ""}
              </b>
            </span>
          )}
          <span>
            Макс. ставка {p.maxStakePercent}%
            <b className={kind === "out" && amount > 0 ? "is-yellow" : ""}>
              {money(stakeBefore)} → {money(stakeAfter)}
            </b>
          </span>
        </div>
        {kind === "out" &&
          amount > 0 &&
          p.prefs.stakeMode !== "fixed" &&
          defAfter < defBefore && (
            <p className="mq4p-warn">
              <b>!</b> Сума за замовчуванням зменшиться з{" "}
              {formatNumber(defBefore)} до {formatNumber(defAfter)} ₴.
            </p>
          )}

        <div className="mq4p-dlg-foot">
          <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          <button
            type="button"
            className="mq4p-btn is-green"
            onClick={save}
            aria-disabled={invalid}
          >
            Записати{" "}
            {amount > 0 ? `${kind === "in" ? "+" : "−"}${money(amount)}` : ""}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

interface DeleteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  records: number;
  publicUrl: string;
  onExportCsv: () => void;
}

/**
 * Accounts are issued by the admin, so deleting one goes through the
 * manager as well — the dialog explains what goes and offers the export.
 */
export function DeleteAccountDialog(p: DeleteProps) {
  return (
    <Dialog open={p.open} onOpenChange={p.onOpenChange}>
      <SwipeSheet className="mq4p-dialog" onClose={() => p.onOpenChange(false)}>
        <div className="mq4p-dlg-head">
          <span className="mq4p-dlg-ico is-red" aria-hidden="true">
            !
          </span>
          <span>
            <DialogTitle>Видалити акаунт</DialogTitle>
            <DialogDescription>
              Це назавжди: відновити не вийде навіть з бекапу на нашому боці.
              Акаунти видає адміністратор, тож видаляє їх теж він — напишіть
              менеджеру в Telegram.
            </DialogDescription>
          </span>
          <DialogClose className="mq4p-round" aria-label="Закрити">
            ✕
          </DialogClose>
        </div>
        <div className="mq4p-tile">
          <span className="mq4p-k">Буде видалено</span>
          <ul className="mq4p-list">
            <li>{p.records} записів журналу й усі нотатки</li>
            <li>банки, рух коштів, ліміти, стратегії й цілі</li>
            <li>реєстр команд і Telegram-групи</li>
            <li>публічну сторінку {p.publicUrl}</li>
          </ul>
        </div>
        <div className="mq4p-tile mq4p-backup">
          <span>
            <b>Спершу збережіть дані</b>
            <span className="mq4p-k">
              CSV відкривається в Excel і Google Sheets
            </span>
          </span>
          <button
            type="button"
            className="mq4p-btn is-outline"
            onClick={p.onExportCsv}
            disabled={!p.records}
          >
            Експорт CSV
          </button>
        </div>
        <div className="mq4p-dlg-foot mq4p-del-foot">
          <DialogClose className="mq4p-btn is-outline">Закрити</DialogClose>
          <a
            className="mq4p-btn mq4p-del-go"
            href="https://t.me/cs2beet"
            target="_blank"
            rel="noreferrer"
          >
            Написати менеджеру
          </a>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

/** Банк ₴ / $ — олівець на плитці банку: стартовий банк у гривнях або доларовий рахунок. */
export function BankDialog(p: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currency: "UAH" | "USD";
  current: number | null;
  onSave: (amount: number) => void;
}) {
  const usd = p.currency === "USD";
  const [raw, setRaw] = useState("");
  const [bad, setBad] = useState(false);
  useEffect(() => {
    if (p.open) {
      setRaw(p.current ? String(p.current) : "");
      setBad(false);
    }
  }, [p.open, p.current]);
  const save = () => {
    const v = Number(raw.replace(/\s/g, "").replace(",", "."));
    if (!Number.isFinite(v) || v < 0 || (!usd && v <= 0)) {
      setBad(true);
      return;
    }
    p.onSave(Math.round(v * 100) / 100);
    p.onOpenChange(false);
  };
  return (
    <Dialog open={p.open} onOpenChange={p.onOpenChange}>
      <SwipeSheet className="mq4p-dialog" onClose={() => p.onOpenChange(false)}>
        <div className="mq4p-dlg-head">
          <span className="mq4p-dlg-ico is-green" aria-hidden="true">
            {usd ? "$" : "₴"}
          </span>
          <span>
            <DialogTitle>
              {usd ? "Банк у доларах" : "Стартовий банк"}
            </DialogTitle>
            <DialogDescription>
              {usd
                ? "Скільки на доларовому рахунку в букмекера. Курс фіксується на дату кожного запису."
                : "Від нього рахується ROI. Поклали чи зняли гроші — краще «Відмітити рух коштів»."}
            </DialogDescription>
          </span>
          <DialogClose className="mq4p-round" aria-label="Закрити">
            ✕
          </DialogClose>
        </div>
        <label className="mq4p-field">
          <span>Сума, {usd ? "$" : "₴"}</span>
          <input
            className={`mq4p-amount${bad ? " is-error" : ""}`}
            inputMode="decimal"
            placeholder="0"
            value={raw}
            onChange={(e) => setRaw(e.target.value.replace(/[^\d\s,.]/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && save()}
          />
        </label>
        <div className="mq4p-dlg-foot">
          <button
            type="button"
            className="mq4p-btn is-outline"
            onClick={() => p.onOpenChange(false)}
          >
            Скасувати
          </button>
          <button type="button" className="mq4p-btn is-green" onClick={save}>
            Зберегти
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

/** Телефон: «Відмітити рух коштів» (макет «Мобільна · профіль» — шторка). */
export function MoneyMoveSheet(p: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bankUah: number;
  bankUsd: number | null;
  inPlay: number;
  today: string;
  onSave: (m: Omit<BankMovement, "id">) => void;
}) {
  const [kind, setKind] = useState<"in" | "out">("in");
  const [cur, setCur] = useState<"UAH" | "USD">("UAH");
  const [raw, setRaw] = useState("");
  const [shake, setShake] = useState(0);
  useEffect(() => {
    if (p.open) {
      setKind("in");
      setCur("UAH");
      setRaw("");
    }
  }, [p.open]);
  const usd = cur === "USD";
  const sign = usd ? "$" : "₴";
  const amount = Math.round(
    Number(raw.replace(/\s/g, "").replace(",", ".")) || 0,
  );
  const bank = usd ? p.bankUsd || 0 : p.bankUah;
  const free = usd ? bank : Math.max(0, bank - p.inPlay);
  const tooMuch = kind === "out" && amount > free;
  const after = bank + (kind === "in" ? amount : -amount);
  const invalid = amount <= 0 || tooMuch;
  const save = () => {
    if (invalid) {
      setShake((n) => n + 1);
      return;
    }
    p.onSave({ kind, amount, date: p.today, currency: cur });
    p.onOpenChange(false);
  };
  return (
    <Dialog open={p.open} onOpenChange={p.onOpenChange}>
      <SwipeSheet
        className="mq4p-dialog mq4mm"
        onClose={() => p.onOpenChange(false)}
      >
        <div className="mq4mm-head">
          <span>
            <DialogTitle>Відмітити рух коштів</DialogTitle>
            <DialogDescription>
              Гроші не проходять через MatchIQ. Ви лише відмічаєте, що поклали
              чи зняли кошти у своєму букмекері.
            </DialogDescription>
          </span>
          <DialogClose className="mq4p-round" aria-label="Закрити">
            ✕
          </DialogClose>
        </div>
        <div className="mq4mm-seg" role="radiogroup" aria-label="Що сталося">
          {(
            [
              ["+ Поклав", "in"],
              ["− Зняв", "out"],
            ] as const
          ).map(([l, v]) => (
            <button
              type="button"
              role="radio"
              aria-checked={kind === v}
              key={v}
              className={kind === v ? "is-on" : ""}
              onClick={() => setKind(v)}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="mq4mm-banks" role="radiogroup" aria-label="Рахунок">
          {(
            [
              ["UAH", "Банк · ₴", money(p.bankUah)],
              [
                "USD",
                "Банк · $",
                p.bankUsd != null ? money(p.bankUsd, "USD") : "—",
              ],
            ] as const
          ).map(([v, l, b]) => (
            <button
              type="button"
              role="radio"
              aria-checked={cur === v}
              key={v}
              className={cur === v ? "is-on" : ""}
              onClick={() => setCur(v)}
            >
              <span className="mq4p-k">{l}</span>
              <b>{b}</b>
            </button>
          ))}
        </div>
        <span className="mq4mm-amount">
          <input
            key={shake}
            className={shake && invalid ? "is-error" : ""}
            inputMode="decimal"
            placeholder={`0 ${sign}`}
            aria-label={`Сума, ${sign}`}
            value={raw}
            onChange={(e) => setRaw(e.target.value.replace(/[^\d\s,.]/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && save()}
          />
          {raw && <i aria-hidden="true">{sign}</i>}
        </span>
        <div className="mq4mm-prev">
          <span>
            <span>Банк</span>
            <b
              className={amount ? (kind === "in" ? "is-green" : "is-red") : ""}
            >
              {usd
                ? `${formatNumber(bank)} → ${formatNumber(Math.max(0, after))} $`
                : `${formatNumber(bank)} → ${formatNumber(Math.max(0, after))} ₴`}
            </b>
          </span>
          <span>
            <span>Прибуток</span>
            <b>без змін</b>
          </span>
          {tooMuch && (
            <span className="is-red">
              Вільних {money(free, cur)} — решта в незавершених записах
            </span>
          )}
        </div>
        <button
          type="button"
          className="mq4p-btn is-green mq4mm-go"
          onClick={save}
          aria-disabled={invalid}
        >
          Записати{" "}
          {amount > 0
            ? `${kind === "in" ? "+" : "−"}${money(amount, cur)}`
            : ""}
        </button>
      </SwipeSheet>
    </Dialog>
  );
}

/** Стовпчик «Банк у часі»: що було в цей день (як деталі місяця в адмінці). */
export function BankDaySheet(p: {
  point: BankPoint | null;
  /** Банк у доларах зараз — показуємо у «зараз» і на старті */
  usd?: number | null;
  prevBank: number | null;
  details: DayDetails | null;
  onOpenChange: (open: boolean) => void;
  onJournal: () => void;
}) {
  const pt = p.point;
  const d = p.details;
  const change = pt && p.prevBank != null ? pt.bank - p.prevBank : null;
  const moved = d ? d.moves.reduce((s, m) => s + signedMovement(m), 0) : 0;
  const title = pt
    ? new Date(`${pt.day}T12:00:00`).toLocaleDateString("uk-UA", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";
  const tone = (v: number) => (v > 0 ? "is-green" : v < 0 ? "is-red" : "");
  return (
    <Dialog open={!!pt} onOpenChange={p.onOpenChange}>
      <SwipeSheet
        className="mq4p-dialog mq4day"
        onClose={() => p.onOpenChange(false)}
      >
        <div className="mq4day-head">
          <span>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {pt?.kind === "start"
                ? "Стартовий банк — від нього рахується ROI"
                : pt?.kind === "now"
                  ? "Банк зараз"
                  : "Банк на кінець дня"}
            </DialogDescription>
          </span>
          <DialogClose className="mq4p-round" aria-label="Закрити">
            ✕
          </DialogClose>
        </div>
        {pt && (
          <dl className="mq4day-rows">
            <div>
              <dt>Банк · ₴</dt>
              <dd>{money(pt.bank)}</dd>
            </div>
            {p.usd != null && pt.kind !== "bet" && pt.kind !== "move" && (
              <div>
                <dt>Банк · $</dt>
                <dd>{money(p.usd, "USD")}</dd>
              </div>
            )}
            {change != null && (
              <div>
                <dt>Зміна за день</dt>
                <dd className={tone(change)}>
                  {change === 0 ? "без змін" : signedMoney(change)}
                </dd>
              </div>
            )}
            <div>
              <dt>Записи</dt>
              <dd>
                {d && d.records ? (
                  <>
                    <span className={tone(d.profit)}>
                      {signedMoney(d.profit)}
                    </span>
                    <small>
                      {" "}
                      · {d.records}{" "}
                      {d.records === 1
                        ? "запис"
                        : d.records < 5
                          ? "записи"
                          : "записів"}
                      {d.wins || d.losses ? ` · ${d.wins}В ${d.losses}П` : ""}
                      {d.pending ? ` · ${d.pending} очікує` : ""}
                    </small>
                  </>
                ) : (
                  <small>немає</small>
                )}
              </dd>
            </div>
            <div>
              <dt>Рух коштів</dt>
              <dd className={tone(moved)}>
                {moved ? signedMoney(moved) : <small>не було</small>}
              </dd>
            </div>
          </dl>
        )}
        <button
          type="button"
          className="mq4p-btn mq4day-go"
          onClick={p.onJournal}
        >
          Відкрити журнал
        </button>
      </SwipeSheet>
    </Dialog>
  );
}

/** Підтвердження перед тим, як прибрати рух коштів (хрестик у списку). */
export function RemoveMoveDialog(p: {
  move: {
    kind: "in" | "out";
    amount: number;
    date: string;
    note?: string;
    currency?: "UAH" | "USD";
  } | null;
  label: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const m = p.move;
  return (
    <Dialog open={!!m} onOpenChange={(o) => !o && p.onClose()}>
      <SwipeSheet className="mq4p-dialog" onClose={p.onClose}>
        <div className="mq4p-dlg-head">
          <span className="mq4p-dlg-ico is-red" aria-hidden="true">
            ✕
          </span>
          <span>
            <DialogTitle>Прибрати рух коштів?</DialogTitle>
            <DialogDescription>
              Банк і графік «Банк у часі» перерахуються без цієї відмітки.
              Записи в журналі не зміняться.
            </DialogDescription>
          </span>
          <DialogClose className="mq4p-round" aria-label="Закрити">
            ✕
          </DialogClose>
        </div>
        {m && (
          <div className="mq4p-tile mq4p-rmmove">
            <span>
              <b>
                {m.kind === "in" ? "Поклали у букмекера" : "Зняли з букмекера"}
              </b>
              <span className="mq4p-k">
                {m.date.slice(8, 10)}.{m.date.slice(5, 7)}
                {m.note ? ` · ${m.note}` : ""}
              </span>
            </span>
            <b className={m.kind === "in" ? "is-green" : "is-red"}>{p.label}</b>
          </div>
        )}
        <div className="mq4p-dlg-foot mq4p-del-foot">
          <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          <button
            type="button"
            className="mq4p-btn is-danger"
            onClick={p.onConfirm}
          >
            Прибрати
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}
