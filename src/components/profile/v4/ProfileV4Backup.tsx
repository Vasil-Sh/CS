import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { enterSubscreen } from "./screenNav";
import { toast } from "sonner";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import { useData } from "@/contexts/DataContext";
import { UserDataService } from "@/lib/userDataService";
import { journalCsv, MOVEMENTS_KEY } from "./profileV4Model";
import "./ProfileV4.css";
import "./ProfileV4Backup.css";

/**
 * Екран «Бекап» — макети «Профіль v4 · екран «Бекап»», «Мобільна · бекап»,
 * «Мобільна · відновлення бекапу», «Мобільна · очистити дані».
 * Логіка збереження / відновлення / очищення — у pages/Profile.tsx.
 */
interface Props {
  username: string;
  storageSize: string;
  lastBackupDate: Date | null;
  isExporting: boolean;
  isImporting: boolean;
  isClearing: boolean;
  onExport: () => void;
  onImport: (file: File) => void;
  onClear: () => void;
  onBack: () => void;
}

interface Picked {
  file: File;
  date: Date | null;
  count: number | null;
}

const words = (n: number, one: string, few: string, many: string) =>
  n % 10 === 1 && n % 100 !== 11
    ? one
    : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)
      ? few
      : many;
const shortDate = (d: Date) =>
  d.toLocaleDateString("uk-UA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const kb = (bytes: number) =>
  `${(bytes / 1024).toLocaleString("uk-UA", { maximumFractionDigits: 1 })} КБ`;

function readCount(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    const v = raw ? JSON.parse(raw) : null;
    return Array.isArray(v) ? v.length : 0;
  } catch {
    return 0;
  }
}

export default function ProfileV4Backup(p: Props) {
  const { bets } = useData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [drag, setDrag] = useState(false);
  useLayoutEffect(enterSubscreen, []);

  const chips = useDataChips(p.username);
  const counts = { bets: bets.length };

  const days = p.lastBackupDate
    ? Math.max(
        0,
        Math.floor((Date.now() - p.lastBackupDate.getTime()) / 86_400_000),
      )
    : null;
  const stale = days == null || days > 7;
  const after = p.lastBackupDate
    ? bets.filter(
        (b) =>
          Date.parse(b.createdAt || b.date || "") > p.lastBackupDate!.getTime(),
      ).length
    : bets.length;
  const today = new Date().toISOString().slice(0, 10);

  function pick(file: File | undefined) {
    if (!file) return;
    if (!/\.json$/i.test(file.name) && file.type !== "application/json") {
      toast.error("Потрібен JSON-файл бекапу MatchIQ");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed?._meta?.format !== "matchiq-full-backup") throw new Error();
        const stored = parsed[`user_${p.username}_mybets_data`];
        setPicked({
          file,
          date: parsed._meta.exportDate
            ? new Date(parsed._meta.exportDate)
            : null,
          count: Array.isArray(stored) ? stored.length : null,
        });
        setConfirmOpen(true);
      } catch {
        toast.error("Файл не схожий на бекап MatchIQ", {
          description: "Оберіть файл, збережений через «Повний бекап».",
        });
      }
    };
    reader.onerror = () => toast.error("Не вдалося прочитати файл");
    reader.readAsText(file);
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    pick(e.dataTransfer.files?.[0]);
  };

  const exportCsv = () => {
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

  const lost =
    picked?.count != null ? Math.max(0, counts.bets - picked.count) : 0;

  return (
    <div className="mq4p mq4b">
      <header className="mq4b-head">
        <button
          type="button"
          className="mq4p-round"
          aria-label="Назад до профілю"
          onClick={p.onBack}
        >
          ←
        </button>
        <h1>Бекап</h1>
      </header>

      {/* ── Підсумок ── */}
      <section className="mq4p-card mq4b-sum" aria-label="Стан даних">
        <div>
          <span className="mq4b-lab">Локальні дані</span>
          <b className="mq4b-big">
            {p.storageSize.replace(".", ",")} <small>КБ</small>
          </b>
          <span className="mq4p-k">У цьому браузері</span>
        </div>
        <div>
          <span className="mq4b-lab">
            Останній бекап
            {stale && <i className="mq4b-chip is-yellow">Час оновити</i>}
          </span>
          <b className="mq4b-big">
            {days == null
              ? "ще не було"
              : days === 0
                ? "сьогодні"
                : `${days} ${words(days, "день", "дні", "днів")} тому`}
          </b>
          <span className="mq4p-k">
            {p.lastBackupDate
              ? shortDate(p.lastBackupDate)
              : "Збережіть першу копію"}
          </span>
        </div>
        <div>
          <span className="mq4b-lab">Змінилось після бекапу</span>
          <b className={`mq4b-big${after ? " is-yellow" : ""}`}>
            {after
              ? `+${after} ${words(after, "запис", "записи", "записів")}`
              : "нічого"}
          </b>
          <span className="mq4p-k">
            {after ? "Їх немає в останньому бекапі" : "Копія актуальна"}
          </span>
        </div>
        <p className="mq4b-note">
          <i aria-hidden="true" /> Це дані цього браузера, не копія серверної
          бази.
        </p>
      </section>

      <div className="mq4b-grid">
        {/* ── 01 · Експорт ── */}
        <section
          className="mq4p-card mq4b-export"
          aria-label="Завантажити бекап"
        >
          <span className="mq4b-step">01 · Експорт</span>
          <h2>Завантажити бекап</h2>
          <p className="mq4b-text">
            Усі локальні дані в одному JSON-файлі. Зберігайте його перед
            відновленням, очищенням або зміною браузера.
          </p>
          <ul className="mq4b-chips is-phone" aria-label="Що потрапить у файл">
            {chips.map(([l, v]) => (
              <li key={l}>
                {l}
                <i>{v === true ? "✓" : v}</i>
              </li>
            ))}
          </ul>
          <div className="mq4b-actions">
            <button
              type="button"
              className="mq4p-btn is-green"
              onClick={p.onExport}
              disabled={p.isExporting}
            >
              {p.isExporting ? "Зберігаємо…" : "Завантажити повний бекап"}
            </button>
            <span className="mq4p-k mq4b-file">
              matchiq-backup-{today}.json · ≈ {p.storageSize.replace(".", ",")}{" "}
              КБ
            </span>
            <button
              type="button"
              className="mq4p-btn is-outline"
              onClick={exportCsv}
            >
              Експорт CSV для Excel
            </button>
          </div>
        </section>

        <section
          className="mq4p-card mq4b-what"
          aria-label="Що потрапить у файл"
        >
          <span className="mq4b-lab">Що потрапить у файл</span>
          <ul className="mq4b-chips">
            {chips.map(([l, v]) => (
              <li key={l}>
                {l}
                <i>{v === true ? "✓" : v}</i>
              </li>
            ))}
          </ul>
          <hr />
          <span className="mq4b-lab is-sm">Не входить у файл</span>
          <span className="mq4p-k">
            Обліковий запис і пароль · серверні дані · дані інших браузерів
          </span>
        </section>
      </div>

      {/* ── 02 · Відновлення ── */}
      <section className="mq4b-restore" aria-label="Відновити з бекапу">
        <div className="mq4b-restore-t">
          <span className="mq4b-step is-dark">02 · Відновлення</span>
          <h2>Відновити з бекапу</h2>
          <p className="mq4b-text is-dark">
            Оберіть файл, збережений через «Повний бекап».
          </p>
          <p className="mq4b-warn">
            <b aria-hidden="true">!</b>
            Відновлення замінить відповідні локальні дані. Спочатку збережіть
            поточну копію.
          </p>
        </div>
        <div className="mq4b-restore-r">
          <button
            type="button"
            className={`mq4b-drop${drag ? " is-drag" : ""}`}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
          >
            <span className="mq4b-drop-i" aria-hidden="true">
              ⤒
            </span>
            <span className="mq4b-drop-t">
              <b className="is-web">Перетягніть JSON-файл сюди</b>
              <b className="is-phone">Обрати файл на телефоні</b>
              <span>
                <span className="is-web">або оберіть його на пристрої · </span>
                <span className="is-phone">
                  «Файли», iCloud або Google Drive ·{" "}
                </span>
                лише .json
              </span>
            </span>
            <span className="mq4p-btn is-white is-web">Обрати файл</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            hidden
            aria-label="Файл бекапу"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div className="mq4b-restore-f">
            <span className="mq4p-k">
              {picked ? picked.file.name : "Спершу оберіть файл бекапу"}
            </span>
            <button
              type="button"
              className="mq4p-btn is-green"
              disabled={!picked || p.isImporting}
              onClick={() => setConfirmOpen(true)}
            >
              {p.isImporting ? "Відновлюємо…" : "Відновити дані"}
            </button>
          </div>
        </div>
      </section>

      {/* ── 03 · Небезпечна зона ── */}
      <section className="mq4p-card mq4b-danger" aria-label="Очистити дані">
        <span className="mq4b-danger-i" aria-hidden="true">
          ⌫
        </span>
        <span className="mq4b-danger-t">
          <span className="mq4b-step is-red">03 · Небезпечна зона</span>
          <h2>Очистити дані</h2>
          <p className="mq4b-text">
            Буде видалено записи, банки й рух коштів, ліміти, команди,
            стратегії, цілі та Telegram-групи. Обліковий запис, тема й мова
            залишаться.
          </p>
        </span>
        <span className="mq4b-danger-a">
          <button
            type="button"
            className="mq4p-btn is-danger"
            onClick={() => {
              setClearOpen(true);
            }}
            disabled={p.isClearing}
          >
            Очистити всі дані
          </button>
          <span className="mq4p-k">Потрібне підтвердження</span>
        </span>
      </section>

      <p className="mq4b-foot">
        MatchIQ — інструмент обліку, не букмекер: не приймає ставки й не
        зберігає кошти. 21+ · Відповідальна гра: ліміти в Профілі.
      </p>

      {/* ── Шторка: відновити ── */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <SwipeSheet
          className="mq4p-dialog mq4b-dlg"
          onClose={() => setConfirmOpen(false)}
        >
          <div className="mq4b-dlg-head">
            <span className="mq4b-dlg-ico is-green" aria-hidden="true">
              ↺
            </span>
            <button
              type="button"
              className="mq4p-round"
              aria-label="Закрити"
              onClick={() => setConfirmOpen(false)}
            >
              ✕
            </button>
          </div>
          <span className="mq4b-step">Відновлення бекапу</span>
          <DialogTitle>Відновити локальні дані?</DialogTitle>
          <DialogDescription className="mq4b-sr">
            Перевірте файл і різницю в записах перед відновленням.
          </DialogDescription>
          {picked && (
            <>
              <div className="mq4b-filecard">
                <span>
                  <b>{picked.file.name}</b>
                  <small>
                    {kb(picked.file.size)}
                    {picked.date ? ` · ${shortDate(picked.date)}` : ""}
                  </small>
                </span>
                <i>Перевірено</i>
              </div>
              {picked.count != null && (
                <div className="mq4b-diff">
                  <span>
                    <small>Зараз</small>
                    <b>
                      {counts.bets}{" "}
                      {words(counts.bets, "запис", "записи", "записів")}
                    </b>
                  </span>
                  <span aria-hidden="true">→</span>
                  <span>
                    <small>Після</small>
                    <b>
                      {picked.count}
                      {picked.count !== counts.bets && (
                        <i
                          className={
                            picked.count < counts.bets ? "is-red" : "is-green"
                          }
                        >
                          {picked.count < counts.bets ? " −" : " +"}
                          {Math.abs(picked.count - counts.bets)}
                        </i>
                      )}
                    </b>
                  </span>
                </div>
              )}
              {lost > 0 && (
                <p className="mq4b-lost">
                  {lost} {words(lost, "запис", "записи", "записів")}, додані
                  {picked.date
                    ? ` після ${shortDate(picked.date)}`
                    : " пізніше"}
                  , буде втрачено.{" "}
                  <button type="button" onClick={p.onExport}>
                    Спершу зберегти бекап
                  </button>
                </p>
              )}
            </>
          )}
          <button
            type="button"
            className="mq4p-btn is-green mq4b-wide"
            disabled={!picked || p.isImporting}
            onClick={() => {
              if (picked) p.onImport(picked.file);
              setConfirmOpen(false);
            }}
          >
            Підтвердити відновлення
          </button>
          <button
            type="button"
            className="mq4p-btn is-outline mq4b-wide"
            onClick={() => setConfirmOpen(false)}
          >
            Скасувати
          </button>
        </SwipeSheet>
      </Dialog>

      <ClearDataSheet
        open={clearOpen}
        onOpenChange={setClearOpen}
        username={p.username}
        isClearing={p.isClearing}
        onClear={p.onClear}
        onExport={p.onExport}
      />
    </div>
  );
}

/** Що є в даних цього браузера — для «Що потрапить у файл» і «Очистити всі дані?». */
export function useDataChips(username: string): [string, number | true][] {
  const { bets } = useData();
  return useMemo(() => {
    const list = <T,>(key: string) =>
      UserDataService.getUserData<T[]>(username, key, []) || [];
    return [
      ["Записи", bets.length],
      ["Банк і рух коштів", list(MOVEMENTS_KEY).length],
      ["Ліміти", true],
      ["Стратегії", list("strategies_data").length],
      ["Цілі", list("goals").length],
      ["Ризиковані команди", readCount("admin_risky_teams")],
      ["Налаштування", true],
    ];
  }, [username, bets.length]);
}

/** «Очистити всі дані?» — макет «Мобільна · очистити дані»: ввести ВИДАЛИТИ. */
export function ClearDataSheet(p: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  username: string;
  isClearing: boolean;
  onClear: () => void;
  onExport: () => void;
}) {
  const chips = useDataChips(p.username);
  const [typed, setTyped] = useState("");
  useEffect(() => {
    if (p.open) setTyped("");
  }, [p.open]);
  return (
    <Dialog open={p.open} onOpenChange={p.onOpenChange}>
      <SwipeSheet
        className="mq4p-dialog mq4b-dlg"
        onClose={() => p.onOpenChange(false)}
      >
        <div className="mq4b-dlg-head">
          <span className="mq4b-dlg-ico is-red" aria-hidden="true">
            ⌫
          </span>
          <button
            type="button"
            className="mq4p-round"
            aria-label="Закрити"
            onClick={() => p.onOpenChange(false)}
          >
            ✕
          </button>
        </div>
        <span className="mq4b-step is-red">Небезпечна дія</span>
        <DialogTitle>Очистити всі дані?</DialogTitle>
        <DialogDescription>
          Цю дію неможливо скасувати. Акаунт і налаштування залишаться.
        </DialogDescription>
        <ul className="mq4b-chips is-red">
          {chips
            .filter(([l]) => l !== "Налаштування")
            .map(([l, v]) => (
              <li key={l}>
                {l}
                {v !== true && ` · ${v}`}
              </li>
            ))}
        </ul>
        <label className="mq4b-type">
          <span>
            Введіть <b>ВИДАЛИТИ</b>
          </span>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="ВИДАЛИТИ"
            autoComplete="off"
            autoCapitalize="characters"
          />
        </label>
        <button type="button" className="mq4b-link" onClick={p.onExport}>
          Спершу зберегти бекап →
        </button>
        <div className="mq4b-row">
          <button
            type="button"
            className="mq4p-btn is-outline"
            onClick={() => p.onOpenChange(false)}
          >
            Скасувати
          </button>
          <button
            type="button"
            className="mq4p-btn mq4b-del"
            disabled={typed.trim().toUpperCase() !== "ВИДАЛИТИ" || p.isClearing}
            onClick={() => {
              p.onOpenChange(false);
              p.onClear();
            }}
          >
            Видалити все
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}
