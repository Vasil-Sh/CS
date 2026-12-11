// Шторки й вікна Telegram v4 (TgAdd / TgEdit / TgDelete / TgMobileHowLink / TgMobileStats).
import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import type { Bet } from "@/types/betting";
import { apiUrl } from "@/lib/apiClient";
import {
  gamesOf,
  handleOf,
  isInvite,
  plainUah,
  recWord,
  uah,
  words,
  GAME_LABEL,
  TRUST_LABEL,
  type GameKey,
  type TgGroup,
  type Trust,
} from "./tgModel";
import type { CatalogChannel, GroupForm, GroupView } from "./useTelegramV4";
import { ticketsLabel } from "./TelegramV4Feed";
import {
  C,
  ChannelMoneyCard,
  GroupAvatar,
  Ico,
  roiColor,
  roiText,
} from "./TelegramV4Parts";

export interface FormState {
  editing: TgGroup | null;
  prefill?: Partial<GroupForm>;
}

const TRUST_NOTE: Record<Trust | "none", string> = {
  trust: "Прогнози групи в «Додати запис» — без попереджень.",
  careful: "У «Додати запис» з’явиться жовта перевірка «Джерело — Обережно».",
  skip: "Запис із цієї групи отримає червону перевірку в «Додати запис».",
  none: "Без позначки. Оберіть, коли буде достатньо даних.",
};

function Trusts({
  value,
  onChange,
}: {
  value: Trust | null;
  onChange: (t: Trust | null) => void;
}) {
  return (
    <>
      <div className="mq4t-tseg" role="group" aria-label="Ваша довіра">
        {(["trust", "careful", "skip"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={value === t}
            className={value === t ? `is-${t}` : ""}
            onClick={() => onChange(value === t ? null : t)}
          >
            {TRUST_LABEL[t]}
          </button>
        ))}
      </div>
      <span className={`mq4t-tnote is-${value || "none"}`}>
        <i />
        {TRUST_NOTE[value || "none"]}
      </span>
    </>
  );
}

const linkError = (link: string) =>
  link.trim() &&
  !/^(https?:\/\/)?(t\.me|telegram\.me)\/[\w+/-]+/i.test(link.trim()) &&
  !/^@[a-z][\w]{3,}$/i.test(link.trim())
    ? "Це не схоже на посилання Telegram. Потрібно t.me/назва або @нікнейм."
    : "";
const normLink = (link: string) => {
  const v = link.trim();
  if (/^@/.test(v)) return `https://t.me/${v.slice(1)}`;
  if (/^(t\.me|telegram\.me)\//i.test(v)) return `https://${v}`;
  return v;
};

export function GroupFormDialog({
  state,
  trust,
  onClose,
  onSave,
  onDelete,
  onHow,
  catalogCount = 0,
  onCatalog,
}: {
  state: FormState | null;
  trust: Trust | null;
  onClose: () => void;
  onSave: (f: GroupForm, trust: Trust | null) => void;
  onDelete?: () => void;
  onHow: () => void;
  catalogCount?: number;
  onCatalog?: () => void;
}) {
  const editing = state?.editing || null;
  const [f, setF] = useState<GroupForm>({
    name: "",
    link: "",
    games: [],
    comment: "",
    privateGroup: false,
  });
  const [t, setT] = useState<Trust | null>(null);
  const [tried, setTried] = useState(false);
  const [found, setFound] = useState<"wait" | "ok" | "no">("wait");
  useEffect(() => {
    if (!state) return;
    const g = state.editing;
    setF({
      name: g?.name || state.prefill?.name || "",
      link: g?.link || state.prefill?.link || "",
      games: g ? gamesOf(g) : state.prefill?.games || [],
      comment: g?.comment || "",
      privateGroup: g ? g.hasChannel === false : false,
    });
    setT(trust);
    setTried(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const handle = handleOf(normLink(f.link));
  useEffect(() => setFound("wait"), [handle]);
  const invite = isInvite(f.link);
  const errLink = linkError(f.link);
  const errName = tried && !f.name.trim() ? "Вкажіть назву групи" : "";
  const errGame = tried && !f.games.length ? "Оберіть гру" : "";
  const errNoLink =
    tried && !f.link.trim() ? "Вкажіть посилання на групу або канал" : "";
  const toggleGame = (g: GameKey) =>
    setF((p) => ({
      ...p,
      games: p.games.includes(g)
        ? p.games.filter((x) => x !== g)
        : [...p.games, g],
    }));
  const submit = () => {
    setTried(true);
    if (!f.name.trim() || !f.link.trim() || !f.games.length || errLink) return;
    onSave(
      { ...f, link: normLink(f.link), privateGroup: f.privateGroup || invite },
      t,
    );
  };

  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head">
            <span className="mq4t-dlg-ico">
              <Ico n={editing ? "pen" : "plane"} s={20} />
            </span>
            <span>
              <span className="mq4t-lab is-xs">Telegram-група</span>
              <DialogTitle>
                {editing ? "Редагувати групу" : "Додати групу"}
              </DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              <Ico n="close" />
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-cap is-soft">
            {editing
              ? "Статистика й прив’язані записи збережуться після змін."
              : "Підключіть джерело, щоб відстежувати його прогнози та результати."}
          </DialogDescription>
          {!editing && catalogCount > 0 && onCatalog && (
            <button type="button" className="mq4t-catbtn" onClick={onCatalog}>
              <span className="mq4t-catbtn-ico">
                <Ico n="search" s={16} />
              </span>
              <span>
                <b>Обрати з каталогу адмінки</b>
                <span>
                  {catalogCount}{" "}
                  {words(catalogCount, "канал", "канали", "каналів")} парсера ·
                  лише для адміна
                </span>
              </span>
              <Ico n="chev" s={16} />
            </button>
          )}
          <label className="mq4t-fl">
            <span className="mq4t-lab">
              Назва групи <b>*</b>
            </span>
            <input
              className={`mq4t-fin${errName ? " is-err" : ""}`}
              value={f.name}
              maxLength={100}
              placeholder="Наприклад, Кіберпрогноз UA"
              aria-invalid={!!errName}
              onChange={(e) => setF({ ...f, name: e.target.value })}
            />
            {errName && <span className="mq4t-err">{errName}</span>}
          </label>
          <label className="mq4t-fl">
            <span className="mq4t-lab">
              Посилання на групу або канал <b>*</b>
            </span>
            <input
              className={`mq4t-fin${(errLink && tried) || errNoLink ? " is-err" : ""}`}
              value={f.link}
              inputMode="url"
              autoCapitalize="off"
              placeholder="https://t.me/назва_групи"
              aria-invalid={!!((errLink && tried) || errNoLink)}
              onChange={(e) => setF({ ...f, link: e.target.value })}
            />
            {(errLink && tried) || errNoLink ? (
              <span className="mq4t-err">{errNoLink || errLink}</span>
            ) : (
              <span className="mq4t-hint">
                {invite
                  ? "Запрошення в приватну групу — аватар не підтягнемо, і це нормально"
                  : "Аватар підтягуємо з публічної групи автоматично"}
              </span>
            )}
          </label>
          {handle && !errLink && (
            <div className="mq4t-found">
              <span className="mq4t-found-av">
                <GroupAvatar
                  name={f.name || handle}
                  handle={handle}
                  size={40}
                />
              </span>
              <span>
                <b>{f.name.trim() || handle}</b>
                <span className="mq4t-cap">
                  @{handle} · {f.privateGroup ? "приватна" : "публічний"}
                </span>
              </span>
              <FoundBadge handle={handle} state={found} onState={setFound} />
            </div>
          )}
          <div className="mq4t-fl">
            <span className="mq4t-lab">
              Гра <b>*</b>
            </span>
            <div className="mq4t-gpick" role="group" aria-label="Гра">
              {(["cs2", "dota2"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={f.games.includes(g)}
                  onClick={() => toggleGame(g)}
                >
                  {GAME_LABEL[g]}
                </button>
              ))}
            </div>
            {errGame ? (
              <span className="mq4t-err">{errGame}</span>
            ) : (
              <span className="mq4t-hint">Можна обрати обидві</span>
            )}
          </div>
          <label className="mq4t-fl">
            <span className="mq4t-lab">Коментар для себе</span>
            <textarea
              className="mq4t-fta"
              rows={2}
              maxLength={300}
              value={f.comment}
              placeholder="Наприклад: платна група, тільки CS2"
              onChange={(e) => setF({ ...f, comment: e.target.value })}
            />
          </label>
          <div className="mq4t-fl">
            <span className="mq4t-lab">Як збирати прогнози</span>
            <div className="mq4t-how" role="radiogroup">
              <button
                type="button"
                role="radio"
                aria-checked={!f.privateGroup && !invite}
                disabled={invite}
                onClick={() => setF({ ...f, privateGroup: false })}
              >
                <b>Публічний канал</b>
                <span>збираємо автоматично, нічого робити не треба</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={f.privateGroup || invite}
                onClick={() => setF({ ...f, privateGroup: true })}
              >
                <b>Приватна або платна</b>
                <span>через нашого бота @matchiq_bot</span>
              </button>
            </div>
            <span className="mq4t-info">
              <i>●</i>
              <span>
                Автоматичний збір прогнозів з’явиться з парсером. Для приватної
                групи тоді треба буде додати <b>@matchiq_bot</b> учасником — він
                лише читає. А поки вказуйте групу в полі «Джерело», коли додаєте
                запис.{" "}
                <button type="button" className="mq4t-inl" onClick={onHow}>
                  Як знайти посилання
                </button>
              </span>
            </span>
          </div>
          {editing && (
            <div className="mq4t-fl">
              <span className="mq4t-lab">Ваша довіра</span>
              <Trusts value={t} onChange={setT} />
            </div>
          )}
        </div>
        <div className="mq4t-dlg-foot">
          {editing && onDelete ? (
            <button type="button" className="mq4t-redlink" onClick={onDelete}>
              Видалити групу
            </button>
          ) : (
            <span className="mq4t-cap">
              <b style={{ color: C.red }}>*</b> обов’язкові поля
            </span>
          )}
          <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          <button type="button" className="mq4p-btn is-green" onClick={submit}>
            {editing ? "Зберегти зміни" : "Додати групу"}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

/** «Знайдено» once the channel photo loads from the public page. */
function FoundBadge({
  handle,
  state,
  onState,
}: {
  handle: string;
  state: "wait" | "ok" | "no";
  onState: (s: "wait" | "ok" | "no") => void;
}) {
  return (
    <>
      <img
        hidden
        alt=""
        key={handle}
        src={apiUrl(`/telegram-avatar/${handle}`)}
        onLoad={() => onState("ok")}
        onError={() => onState("no")}
      />
      {state === "ok" ? (
        <span className="mq4t-badge is-ok">Знайдено</span>
      ) : state === "no" ? (
        <span className="mq4t-badge">перевіримо пізніше</span>
      ) : (
        <span className="mq4t-badge">шукаємо…</span>
      )}
    </>
  );
}

export function DeleteGroupDialog({
  view,
  onClose,
  onConfirm,
}: {
  view: GroupView | null;
  onClose: () => void;
  onConfirm: (v: GroupView) => void;
}) {
  const [ok, setOk] = useState(false);
  useEffect(() => setOk(false), [view]);
  const n = view?.bets.length || 0;
  const profit = view?.stats.profit || 0;
  return (
    <Dialog open={!!view} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg is-narrow" onClose={onClose}>
        {view && (
          <>
            <div className="mq4t-dlg-body">
              <div className="mq4t-dlg-head">
                <span className="mq4t-dlg-ico is-red">
                  <Ico n="warn" s={18} />
                </span>
                <span />
                <DialogClose className="mq4p-round" aria-label="Закрити">
                  <Ico n="close" />
                </DialogClose>
              </div>
              <span className="mq4t-lab is-red">Видалення</span>
              <DialogTitle className="mq4t-del-h">
                Видалити «{view.group.name}»?
              </DialogTitle>
              <div className="mq4t-del-card">
                <GroupAvatar
                  name={view.group.name}
                  handle={view.handle}
                  size={36}
                />
                <span>
                  <b>{view.group.name}</b>
                  <span>
                    {view.handle ? `@${view.handle}` : "без посилання"}
                    {view.games.length
                      ? ` · ${view.games.map((g) => GAME_LABEL[g]).join(", ")}`
                      : ""}
                  </span>
                </span>
                <em>
                  {n} {words(n, "ставка", "ставки", "ставок")}
                </em>
                {view.stats.settled > 0 && (
                  <em className={profit >= 0 ? "is-g" : "is-r"}>
                    {uah(profit)}
                  </em>
                )}
              </div>
              <DialogDescription className="mq4t-cap is-soft is-lh">
                {n
                  ? `Разом із групою буде видалено всі ${n} ${words(n, "її ставку", "її ставки", "її ставок")} і статистику. ${
                      view.stats.settled
                        ? `Загальний прибуток у журналі ${profit >= 0 ? "зменшиться" : "збільшиться"} на ${plainUah(Math.abs(profit))}. `
                        : ""
                    }Дію неможливо скасувати.`
                  : "Записів з цієї групи немає — зникне лише сама група і позначка довіри."}
              </DialogDescription>
              {n > 0 && (
                <label className="mq4t-check">
                  <input
                    type="checkbox"
                    checked={ok}
                    onChange={(e) => setOk(e.target.checked)}
                  />
                  <span>
                    Розумію, що {n} {words(n, "ставку", "ставки", "ставок")}{" "}
                    буде видалено назавжди
                  </span>
                </label>
              )}
            </div>
            <div className="mq4t-dlg-foot">
              <DialogClose className="mq4p-btn is-outline">
                Скасувати
              </DialogClose>
              <button
                type="button"
                className="mq4p-btn mq4t-delgo"
                disabled={n > 0 && !ok}
                onClick={() => onConfirm(view)}
              >
                Видалити групу
              </button>
            </div>
          </>
        )}
      </SwipeSheet>
    </Dialog>
  );
}

export function HowLinkDialog({
  open,
  onClose,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: () => void;
}) {
  const steps = [
    [
      "Відкрийте групу в Telegram",
      "Знайдіть канал або групу з прогнозами у списку чатів.",
    ],
    [
      "Натисніть на назву вгорі",
      "Відкриється сторінка з інформацією про групу.",
    ],
    [
      "Скопіюйте посилання",
      "Рядок «Посилання» виду t.me/назва — натисніть і утримуйте, щоб скопіювати.",
    ],
  ];
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head is-plain">
            <span>
              <span className="mq4t-cap">Інструкція · 1 хвилина</span>
              <DialogTitle>Де взяти посилання</DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              <Ico n="close" />
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-sr">
            Три кроки, щоб скопіювати посилання на групу.
          </DialogDescription>
          {steps.map(([t, d], i) => (
            <div key={t} className="mq4t-hstep">
              <span className={`mq4t-hpic is-${i}`} aria-hidden="true">
                {i === 0 && (
                  <>
                    <i />
                    <i className="is-on" />
                    <i />
                  </>
                )}
                {i === 1 && (
                  <>
                    <i className="is-on" />
                    <i />
                    <i />
                  </>
                )}
                {i === 2 && (
                  <>
                    <em>КП</em>
                    <i className="is-on">t.me/kiberprogn…</i>
                  </>
                )}
              </span>
              <span>
                <b>
                  <i>{i + 1}</i>
                  {t}
                </b>
                <span>{d}</span>
              </span>
            </div>
          ))}
          <div className="mq4t-hnote">
            <b>Приватна група без публічного посилання?</b>
            <span>
              Підійде запрошення виду t.me/+AbC12… Назву введіть вручну. Коли
              підключимо збір прогнозів, у таку групу треба буде додати{" "}
              <b>@matchiq_bot</b> (лише читає).
            </span>
          </div>
        </div>
        <div className="mq4t-dlg-foot is-split">
          <DialogClose className="mq4p-btn is-outline">Закрити</DialogClose>
          <button type="button" className="mq4p-btn is-green" onClick={onAdd}>
            Додати групу
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

/** Pick the source for records that have none yet. */
export function AssignSourceSheet({
  open,
  onClose,
  bets,
  views,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  bets: Bet[];
  views: GroupView[];
  onSave: (patch: Record<string, string>) => void;
}) {
  const [pick, setPick] = useState<Record<string, string>>({});
  useEffect(() => setPick({}), [open]);
  const rows = useMemo(
    () =>
      [...bets]
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
        .slice(0, 40),
    [bets],
  );
  const n = Object.values(pick).filter(Boolean).length;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head is-plain">
            <span>
              <span className="mq4t-cap">
                {bets.length} {recWord(bets.length)} без джерела
              </span>
              <DialogTitle>Вкажіть джерело</DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              <Ico n="close" />
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-cap is-soft">
            Звідки був прогноз: з групи чи ваш власний аналіз. Так порівняння
            «Чи окуповуються підказки» стане точнішим.
          </DialogDescription>
          <div className="mq4t-assign">
            {rows.map((b) => {
              const id = String(b.id);
              return (
                <label key={id} className="mq4t-arow">
                  <span>
                    <b>{b.match}</b>
                    <span className="mq4t-cap">
                      {(b.date || "")
                        .slice(0, 10)
                        .split("-")
                        .reverse()
                        .join(".")}{" "}
                      · {b.betType} · {plainUah(Number(b.amount) || 0)}
                    </span>
                  </span>
                  <select
                    value={pick[id] || ""}
                    onChange={(e) => setPick({ ...pick, [id]: e.target.value })}
                    aria-label={`Джерело: ${b.match}`}
                  >
                    <option value="">—</option>
                    <option value="own">Власний аналіз</option>
                    {views.map((v) => (
                      <option key={v.key} value={v.key}>
                        {v.group.name}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
            {bets.length > rows.length && (
              <span className="mq4t-cap">
                Показано останні {rows.length}. Старіші можна залишити без
                джерела.
              </span>
            )}
          </div>
        </div>
        <div className="mq4t-dlg-foot is-split">
          <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          <button
            type="button"
            className="mq4p-btn is-green"
            disabled={!n}
            onClick={() =>
              onSave(
                Object.fromEntries(Object.entries(pick).filter(([, v]) => v)),
              )
            }
          >
            Зберегти{n ? ` · ${n}` : ""}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

/** Phone: group stats sheet (TgMobileStats). */
export function GroupStatsSheet({
  view,
  onClose,
  onTrust,
  onEdit,
  onDelete,
  onTickets,
}: {
  view: GroupView | null;
  onClose: () => void;
  onTrust: (t: Trust | null) => void;
  onEdit: () => void;
  onDelete: () => void;
  onTickets?: () => void;
}) {
  const v = view;
  const s = v?.stats;
  const link = v
    ? v.group.link?.startsWith("http")
      ? v.group.link
      : v.handle
        ? `https://t.me/${v.handle}`
        : ""
    : "";
  return (
    <Dialog open={!!v} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg mq4t-stats" onClose={onClose}>
        {v && s && (
          <>
            <span className="mq4t-shead">
              <GroupAvatar name={v.group.name} handle={v.handle} size={44} />
              <span>
                <span className="mq4t-cap">
                  {v.handle ? `@${v.handle}` : "без посилання"} ·{" "}
                  {v.group.hasChannel === false ? "приватний" : "публічний"}
                  {v.games.length
                    ? ` · ${v.games.map((g) => GAME_LABEL[g]).join(", ")}`
                    : ""}
                </span>
                <DialogTitle>{v.group.name}</DialogTitle>
              </span>
              <DialogClose className="mq4p-round" aria-label="Закрити">
                <Ico n="close" />
              </DialogClose>
            </span>
            <DialogDescription className="mq4t-sr">
              Статистика групи за вашими записами
            </DialogDescription>
            <span className="mq4t-cap">
              Ваша довіра · впливає на перевірки в «Додати запис»
            </span>
            <Trusts value={v.trust} onChange={onTrust} />
            <div className="mq4t-stwo">
              <span>
                <span className="mq4t-cap">
                  Канал загалом{v.channel ? ` · ${v.channel.settled}` : ""}
                </span>
                <b
                  style={{
                    color: v.channel ? roiColor(v.channel.roi) : C.soft,
                  }}
                >
                  {v.channel?.roi != null
                    ? `${v.channel.roi > 0 ? "+" : v.channel.roi < 0 ? "−" : ""}${Math.abs(v.channel.roi)}%`
                    : "—"}
                </b>
                {v.channel && (
                  <span className="mq4t-cap">
                    {chWL(v)}
                    {v.channel.winrate != null
                      ? ` · вінрейт ${v.channel.winrate}%`
                      : ""}
                  </span>
                )}
              </span>
              <span className="is-mine">
                <span className="mq4t-cap">Ваш вибір · {s.settled}</span>
                <b style={{ color: s.settled ? roiColor(s.roi) : C.soft }}>
                  {roiText(s)}
                </b>
              </span>
            </div>
            <span className="mq4t-cap">{statsNote(v)}</span>
            {v.channel?.money && (
              <ChannelMoneyCard
                m={v.channel.money}
                tips={v.channel.settled}
                compact
              />
            )}
            {s.records > 0 && (
              <div className="mq4t-sthree">
                <span>
                  <b>{s.settled ? `${Math.round(s.winrate ?? 0)}%` : "—"}</b>
                  <span className="mq4t-cap">
                    вінрейт · беззб.{" "}
                    {s.breakeven != null ? `${Math.round(s.breakeven)}%` : "—"}
                  </span>
                </span>
                <span>
                  <b style={{ color: s.drawdown < 0 ? C.red : undefined }}>
                    {s.drawdown < 0 ? uah(s.drawdown) : "—"}
                  </b>
                  <span className="mq4t-cap">просідання</span>
                </span>
                <span>
                  <b>{s.pending}</b>
                  <span className="mq4t-cap">
                    {words(s.pending, "очікує", "очікують", "очікують")}
                  </span>
                </span>
              </div>
            )}
            <span className="mq4t-slive">
              <i style={{ background: v.channel ? C.green : "#8f95a3" }} />
              <b>
                {v.channel
                  ? `Збирається · ${chWL(v)}${v.channel.pending ? ` · ${v.channel.pending} в грі` : ""}`
                  : "Збір прогнозів · скоро"}
              </b>
            </span>
            {onTickets && v.parserHandle && (
              <button
                type="button"
                className="mq4p-btn mq4t-tickets"
                onClick={onTickets}
              >
                <Ico n="ticket" s={16} />
                {ticketsLabel(v)}
              </button>
            )}
            <div className="mq4t-sbtns">
              <button
                type="button"
                className="mq4p-btn is-outline"
                onClick={() => {
                  onClose();
                  onEdit();
                }}
              >
                Змінити
              </button>
              <button
                type="button"
                className="mq4p-btn is-outline is-redtext"
                onClick={() => {
                  onClose();
                  onDelete();
                }}
              >
                Видалити
              </button>
              {link ? (
                <a
                  className="mq4p-btn is-green"
                  href={link}
                  target="_blank"
                  rel="noreferrer"
                >
                  Відкрити <Ico n="ext" s={14} />
                </a>
              ) : (
                <span />
              )}
            </div>
          </>
        )}
      </SwipeSheet>
    </Dialog>
  );
}

const chWL = (v: GroupView) =>
  v.channel?.won != null && v.channel.lost != null
    ? `${v.channel.won}–${v.channel.lost}`
    : `${v.channel?.settled || 0} прогн.`;

function statsNote(v: GroupView) {
  const s = v.stats;
  if (!s.settled && v.channel?.settled)
    return `Канал за нашою перевіркою: ${v.channel.settled} розрахованих прогнозів. Ваших записів з групи ще немає — вкажіть її в полі «Джерело», щоб порівняти свій вибір.`;
  if (!s.settled)
    return "Записів з цієї групи ще немає — вкажіть її в полі «Джерело», коли додаєте запис.";
  const base =
    v.channel && v.channel.roi != null
      ? (s.roi ?? 0) >= v.channel.roi
        ? "Ви обираєте краще за канал"
        : "Канал загалом поки кращий за ваш вибір"
      : (s.roi ?? 0) >= 0
        ? "Ваш вибір з цієї групи в плюсі"
        : "Ваш вибір з цієї групи поки в мінусі";
  return s.settled < 20
    ? `${base} — але на ${s.settled} ${recWord(s.settled)} це ще може бути випадковість.`
    : `${base}.`;
}

/** Admin only: parser sources from the admin panel to add in one tap. */
export function CatalogSheet({
  open,
  onClose,
  channels,
  views,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  channels: CatalogChannel[];
  views: GroupView[];
  onAdd: (list: CatalogChannel[]) => void;
}) {
  const [q, setQ] = useState("");
  const [tests, setTests] = useState(false);
  useEffect(() => setQ(""), [open]);
  const added = useMemo(
    () =>
      new Set(
        views.flatMap((v) =>
          [v.handle.toLowerCase(), (v.group.link || "").toLowerCase()].filter(
            Boolean,
          ),
        ),
      ),
    [views],
  );
  const isAdded = (c: CatalogChannel) =>
    added.has(c.handle.toLowerCase()) || added.has(c.link.toLowerCase());
  const needle = q.trim().toLowerCase().replace(/^@/, "");
  const list = channels
    .filter((c) => tests || !c.isTest)
    .filter(
      (c) =>
        !needle ||
        c.title.toLowerCase().includes(needle) ||
        c.handle.toLowerCase().includes(needle),
    )
    .sort((a, b) => b.settled - a.settled);
  const fresh = list.filter((c) => !isAdded(c));
  const testN = channels.filter((c) => c.isTest).length;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head is-plain">
            <span>
              <span className="mq4t-cap">Адмінка · Telegram-джерела</span>
              <DialogTitle>Каталог каналів</DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              <Ico n="close" />
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-cap is-soft">
            Канали, які читає парсер. Додані сюди одразу показують «Канал
            загалом» за нашою перевіркою. Каталог бачить лише адмін.
          </DialogDescription>
          <label className="mq4t-catsearch">
            <Ico n="search" s={14} />
            <input
              type="search"
              placeholder="Назва або @нікнейм"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          {testN > 0 && (
            <label className="mq4t-check is-sm">
              <input
                type="checkbox"
                checked={tests}
                onChange={(e) => setTests(e.target.checked)}
              />
              <span>Показати тестові ({testN})</span>
            </label>
          )}
          <div className="mq4t-catlist">
            {list.map((c) => {
              const on = isAdded(c);
              return (
                <div key={c.handle} className="mq4t-catrow">
                  <GroupAvatar
                    name={c.title}
                    handle={c.isPrivate ? undefined : c.handle}
                    size={36}
                  />
                  <span>
                    <span className="mq4t-nm">
                      <b>{c.title}</b>
                      {c.isTest && <em className="is-test">тест</em>}
                    </span>
                    <span className="mq4t-cap">
                      {c.isPrivate ? "приватний" : `@${c.handle}`} ·{" "}
                      {c.games.map((g) => GAME_LABEL[g]).join(", ")} ·{" "}
                      {c.settled
                        ? `${c.settled} розрах. · ROI ${
                            c.roi == null
                              ? "—"
                              : `${c.roi > 0 ? "+" : c.roi < 0 ? "−" : ""}${Math.abs(c.roi)}%`
                          }`
                        : "ще немає розрахованих"}
                    </span>
                  </span>
                  {on ? (
                    <span className="mq4t-badge is-ok">додано</span>
                  ) : (
                    <button
                      type="button"
                      className="mq4t-catadd"
                      onClick={() => onAdd([c])}
                    >
                      Додати
                    </button>
                  )}
                </div>
              );
            })}
            {!list.length && (
              <span className="mq4t-cap">Нічого не знайдено.</span>
            )}
          </div>
        </div>
        <div className="mq4t-dlg-foot is-split">
          <DialogClose className="mq4p-btn is-outline">Закрити</DialogClose>
          <button
            type="button"
            className="mq4p-btn is-green"
            disabled={!fresh.length}
            onClick={() => onAdd(fresh)}
          >
            {fresh.length ? `Додати всі · ${fresh.length}` : "Усі вже додано"}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}
