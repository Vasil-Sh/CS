import type { Bet } from "@/types/betting";
import { Sums } from "@/components/shell/Sums";
import { GameMark, GameTag } from "./GameTag";
// Шторки й вікна реєстру команд (RtAdd / RtEdit / RtMobileTeam / RtMobileMove / RtDelete /
// RtStatuses / RtStatusNew / RtStatusDelete / RtEffect / RtImport / RtExport).
import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import {
  SheetError,
  googleSheetsRiskyTeamsService,
} from "@/lib/googleSheetsRiskyTeams";
import type { TeamView } from "./useRiskV4";
import {
  COLORS,
  FALLBACK,
  LEVEL,
  LEVEL_HINT,
  WHEN_LABEL,
  addDays,
  betWord,
  condText,
  dayMonth,
  gameKey,
  gameLabel,
  migrateStatus,
  statusLine,
  teamKey,
  teamWord,
  uah,
  words,
  type Cond,
  type CondKind,
  type Level,
  type RiskStatus,
  type Team,
  type When,
  curSum,
} from "./riskModel";
import {
  ExpChip,
  Ico,
  LevelChip,
  StatusChip,
  TeamAv,
  profitCls,
} from "./RiskV4Parts";

export interface TeamFormState {
  editing: TeamView | null;
  status?: string;
  name?: string;
}

function Head({
  sup,
  title,
  ico,
  red,
}: {
  sup: string;
  title: string;
  ico?: boolean;
  red?: boolean;
}) {
  return (
    <div className="mq4t-dlg-head">
      {ico && (
        <span className={`mq4t-dlg-ico${red ? " is-red" : ""}`}>
          <Ico n={red ? "trash" : "plus"} s={20} />
        </span>
      )}
      <span className={ico ? "" : "mq4r-hgrow"}>
        <span className="mq4t-lab is-xs">{sup}</span>
        <DialogTitle>{title}</DialogTitle>
      </span>
      <DialogClose className="mq4p-round" aria-label="Закрити">
        <Ico n="close" />
      </DialogClose>
    </div>
  );
}

function StatusPick({
  statuses,
  value,
  onChange,
  onNew,
}: {
  statuses: RiskStatus[];
  value: string;
  onChange: (s: string) => void;
  onNew?: () => void;
}) {
  const cur = statuses.find((s) => s.name === value);
  return (
    <>
      <div className="mq4r-spick" role="radiogroup" aria-label="Статус">
        {statuses.map((s) => (
          <button
            key={s.name}
            type="button"
            role="radio"
            aria-checked={value === s.name}
            onClick={() => onChange(s.name)}
          >
            <i style={{ background: s.color }} />
            {s.name}
          </button>
        ))}
        {onNew && (
          <button type="button" className="is-new" onClick={onNew}>
            + Новий статус
          </button>
        )}
      </div>
      {cur && (
        <span className="mq4r-shint">
          <span>
            <i style={{ background: cur.color }} />
            <b>{cur.name}</b> —{" "}
            {cur.desc.charAt(0).toLowerCase() + cur.desc.slice(1)}.
          </span>
          <span className="mq4t-cap">
            {LEVEL[cur.level].icon} {LEVEL[cur.level].chip} —{" "}
            {LEVEL_HINT[cur.level].toLowerCase()}
            {cur.conds.length
              ? ` · умова: ${cur.conds.map(condText).join(", ")}`
              : ""}
          </span>
        </span>
      )}
    </>
  );
}

function TagsInput({
  tags,
  onChange,
}: {
  tags: string[];
  onChange: (t: string[]) => void;
}) {
  const [v, setV] = useState("");
  const add = () => {
    const t = v.trim().replace(/^#/, "").slice(0, 24);
    if (t && !tags.includes(t)) onChange([...tags, t]);
    setV("");
  };
  return (
    <div className="mq4r-tagsin">
      {tags.map((t) => (
        <span key={t} className="mq4r-tagx">
          #{t}
          <button
            type="button"
            aria-label={`Прибрати #${t}`}
            onClick={() => onChange(tags.filter((x) => x !== t))}
          >
            ×
          </button>
        </span>
      ))}
      <input
        value={v}
        placeholder={tags.length ? "+ тег" : "Додайте тег і натисніть Enter"}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          } else if (e.key === "Backspace" && !v && tags.length)
            onChange(tags.slice(0, -1));
        }}
        onBlur={add}
      />
    </div>
  );
}

type Term = "none" | "2w" | "month" | "date";

export function TeamFormDialog({
  state,
  statuses,
  views,
  onClose,
  onSave,
  onManage,
  onNewStatus,
  onDelete,
  onOpenExisting,
  onHistory,
}: {
  state: TeamFormState | null;
  statuses: RiskStatus[];
  views: TeamView[];
  onClose: () => void;
  onSave: (t: Team, editingKey: string | null) => void;
  onManage: () => void;
  onNewStatus: () => void;
  onDelete: (key: string) => void;
  onOpenExisting: (key: string) => void;
  onHistory: (key: string) => void;
}) {
  const ed = state?.editing || null;
  const [name, setName] = useState("");
  const [game, setGame] = useState<"CS" | "Дота">("CS");
  const [status, setStatus] = useState(FALLBACK);
  const [notes, setNotes] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [term, setTerm] = useState<Term>("none");
  const [date, setDate] = useState("");
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!state) return;
    const t = state.editing?.team;
    setName(t?.name || state.name || "");
    setGame(t && gameKey(t.game) === "dota2" ? "Дота" : "CS");
    setStatus(t?.status || state.status || FALLBACK);
    setNotes(t?.notes || "");
    setTags(t?.tags || []);
    setTerm(t?.until ? "date" : "none");
    setDate(t?.until || "");
    setTried(false);
  }, [state]);
  const until =
    term === "2w"
      ? addDays(14)
      : term === "month"
        ? addDays(30)
        : term === "date"
          ? date
          : "";
  const dup = useMemo(() => {
    const k = teamKey({ name, game });
    return name.trim()
      ? views.find((v) => v.key === k && v.key !== ed?.key) || null
      : null;
  }, [name, game, views, ed]);
  const errName =
    tried && !name.trim()
      ? "Вкажіть назву команди"
      : dup
        ? `Така команда вже є для ${gameLabel(game)}`
        : "";
  const submit = () => {
    setTried(true);
    if (!name.trim() || dup || (term === "date" && !date)) return;
    onSave(
      {
        ...(ed?.team || {}),
        name: name.trim(),
        game,
        status,
        notes: notes.trim(),
        tags,
        until: until || null,
        untilNext: until ? FALLBACK : null,
      },
      ed?.key || null,
    );
  };
  const st = ed?.stats;
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <Head
            sup="Реєстр команд"
            title={ed ? "Редагувати команду" : "Додати команду"}
            ico
          />
          <DialogDescription className="mq4t-cap is-soft">
            {ed
              ? "Зміни одразу з’являться в Матчах і у формі запису."
              : "Команда з’явиться в реєстрі й підсвічуватиметься в Матчах перед ставкою."}
          </DialogDescription>
          <div className="mq4r-row2">
            <label className="mq4t-fl">
              <span className="mq4t-lab">
                Назва команди <b>*</b>
              </span>
              <input
                className={`mq4t-fin${errName ? " is-err" : ""}`}
                value={name}
                maxLength={200}
                placeholder="Наприклад, Team Spirit"
                aria-invalid={!!errName}
                onChange={(e) => setName(e.target.value)}
              />
              {errName && <span className="mq4t-err">{errName}</span>}
            </label>
            <div className="mq4t-fl">
              <span className="mq4t-lab">
                Гра <b>*</b>
              </span>
              <div className="mq4t-gpick" role="group" aria-label="Гра">
                {(["CS", "Дота"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={game === g}
                    onClick={() => setGame(g)}
                  >
                    <GameMark game={g} />
                    {g === "CS" ? "CS2" : "Dota 2"}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {dup && (
            <div className="mq4r-dup">
              <TeamAv team={dup.team} size={32} />
              <span>
                <b>{dup.team.name} уже є в реєстрі</b>
                <span className="mq4t-cap">
                  {gameLabel(dup.team.game)} · {dup.status.name}
                  {dup.team.since
                    ? ` · змінено ${dayMonth(dup.team.since)}`
                    : ""}
                </span>
              </span>
              <button
                type="button"
                className="mq4r-wbtn is-dark"
                onClick={() => onOpenExisting(dup.key)}
              >
                Відкрити
              </button>
            </div>
          )}
          <div className="mq4t-fl">
            <span className="mq4r-lrow">
              <span className="mq4t-lab">
                Статус <b>*</b>
              </span>
              <button type="button" className="mq4t-inl" onClick={onManage}>
                Керувати статусами
              </button>
            </span>
            <StatusPick
              statuses={statuses}
              value={status}
              onChange={setStatus}
              onNew={onNewStatus}
            />
          </div>
          <label className="mq4t-fl">
            <span className="mq4t-lab">Нотатка для себе</span>
            <textarea
              className="mq4t-fta"
              rows={3}
              maxLength={500}
              value={notes}
              placeholder="Наприклад: тільки на +1.5, у фіналах часто вимикаються"
              onChange={(e) => setNotes(e.target.value)}
            />
            <span className="mq4t-hint">
              Нотатку буде видно поруч із командою в Матчах
            </span>
          </label>
          <div className="mq4r-row2">
            <div className="mq4t-fl">
              <span className="mq4t-lab">Теги</span>
              <TagsInput tags={tags} onChange={setTags} />
              <span className="mq4t-hint">Напр.: LAN, фінали, Nuke</span>
            </div>
            <div className="mq4t-fl">
              <span className="mq4t-lab">Термін дії статусу</span>
              <div
                className="mq4r-term"
                role="radiogroup"
                aria-label="Термін дії"
              >
                {(
                  [
                    ["none", "Без терміну"],
                    ["2w", "2 тижні"],
                    ["month", "Місяць"],
                    ["date", "До дати"],
                  ] as const
                ).map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={term === k}
                    onClick={() => setTerm(k)}
                  >
                    {l}
                  </button>
                ))}
              </div>
              {term === "date" && (
                <input
                  type="date"
                  className={`mq4t-fin${tried && !date ? " is-err" : ""}`}
                  min={addDays(1)}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              )}
              <span className="mq4t-hint">
                {until
                  ? `До ${dayMonth(until)} — потім повернеться в «${FALLBACK}»`
                  : `Тимчасовий статус сам повернеться в «${FALLBACK}»`}
              </span>
            </div>
          </div>
          {ed && st && (
            <div className="mq4r-hist">
              <span>
                <span className="mq4t-cap">Ваша історія з командою</span>
                <b>
                  {st.n} {betWord(st.n)} · {st.wins}{" "}
                  {words(st.wins, "виграш", "виграші", "виграшів")}
                  {st.settled ? (
                    <>
                      {" "}
                      ·{" "}
                      <span className={profitCls(curSum(st).sign)}>
                        {curSum(st).text}
                      </span>
                    </>
                  ) : null}
                </b>
              </span>
              <button
                type="button"
                className="mq4t-inl"
                onClick={() => onHistory(ed.key)}
              >
                Переглянути ↗
              </button>
            </div>
          )}
        </div>
        <div className="mq4t-dlg-foot">
          {ed ? (
            <button
              type="button"
              className="mq4t-redlink"
              onClick={() => onDelete(ed.key)}
            >
              Видалити з реєстру
            </button>
          ) : null}
          <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          <button
            type="button"
            className="mq4p-btn is-green"
            onClick={submit}
            disabled={!!dup}
          >
            {ed ? "Зберегти зміни" : "Додати команду"}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

/** Team details (RtMobileTeam + the web detail panel). */
export function TeamSheet({
  view,
  statuses,
  onClose,
  onMove,
  onEdit,
  onDelete,
  onExtend,
  onTags,
  onNote,
}: {
  view: TeamView | null;
  statuses: RiskStatus[];
  onClose: () => void;
  onMove: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onExtend: (until: string) => void;
  onTags: (t: string[]) => void;
  onNote: (n: string) => void;
}) {
  const v = view;
  const [addTag, setAddTag] = useState(false);
  const [note, setNote] = useState("");
  const [noteEdit, setNoteEdit] = useState(false);
  useEffect(() => {
    setAddTag(false);
    setNoteEdit(false);
    setNote(v?.team.notes || "");
  }, [v?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const s = v?.stats;
  const verdict = (() => {
    if (!v || !s) return "";
    if (!v.team.since || !s.after.length)
      return "ще немає ставок після позначки";
    const ok =
      v.status.level === "good"
        ? s.afterWins >= s.afterLosses
        : s.afterLosses >= s.afterWins;
    return `${s.afterWins} В · ${s.afterLosses} П — ${ok ? "підтверджується" : "не підтверджується"}`;
  })();
  const fallback = statuses.find(
    (x) => x.name === (v?.team.untilNext || FALLBACK),
  );
  return (
    <Dialog open={!!v} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg mq4r-team" onClose={onClose}>
        {v && s && (
          <>
            <div className="mq4t-dlg-body">
              <span className="mq4r-team-h">
                <TeamAv team={v.team} size={48} dark />
                <span>
                  <span className="mq4t-cap">
                    <GameMark game={v.team.game} />
                    {gameLabel(v.team.game)}
                    {v.team.since ? ` · змінено ${dayMonth(v.team.since)}` : ""}
                  </span>
                  <DialogTitle>{v.team.name}</DialogTitle>
                </span>
                <DialogClose className="mq4p-round" aria-label="Закрити">
                  <Ico n="close" />
                </DialogClose>
              </span>
              <DialogDescription className="mq4t-sr">
                Команда в реєстрі: статус, нотатка, історія
              </DialogDescription>
              <span className="mq4r-team-tags">
                <button
                  type="button"
                  className="mq4r-dl is-dark mq4r-chipbtn"
                  style={{
                    background: `${v.status.color}26`,
                    color: v.status.color,
                  }}
                  aria-label={`Статус «${v.status.name}» — змінити`}
                  onClick={onMove}
                >
                  <i style={{ background: v.status.color }} />
                  {v.status.name}
                  <Ico n="down" s={12} />
                </button>
                {(v.team.tags || []).map((t) => (
                  <span key={t} className="mq4r-tg is-dark">
                    #{t}
                  </span>
                ))}
                {addTag ? (
                  <TagsInput
                    tags={[]}
                    onChange={(n) => {
                      onTags([
                        ...(v.team.tags || []),
                        ...n.filter((x) => !(v.team.tags || []).includes(x)),
                      ]);
                      setAddTag(false);
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="mq4r-tg is-add"
                    onClick={() => setAddTag(true)}
                  >
                    + тег
                  </button>
                )}
              </span>
              {v.team.until && (
                <div className="mq4r-temp">
                  <Ico n="clock" s={16} />
                  <span>
                    <b>Діє до {dayMonth(v.team.until)}</b>
                    <span>Потім — у «{fallback?.name || FALLBACK}»</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const base = Date.parse(`${v.team.until}T12:00:00`);
                      onExtend(
                        new Date(base + 14 * 86_400_000)
                          .toISOString()
                          .slice(0, 10),
                      );
                    }}
                  >
                    Продовжити
                  </button>
                </div>
              )}
              <div className="mq4r-rule">
                <span className="mq4r-lrow">
                  <span className="mq4t-cap is-soft">Коли спрацьовує</span>
                  <LevelChip level={v.status.level} dark />
                </span>
                <span>{statusLine(v.status)}</span>
              </div>
              <div className="mq4r-rule is-plain">
                <span className="mq4r-lrow">
                  <span className="mq4t-cap">
                    Після позначки
                    {v.team.since ? ` · ${dayMonth(v.team.since)}` : ""}
                  </span>
                </span>
                <span>{verdict}</span>
              </div>
              <div className="mq4r-note">
                <span className="mq4r-lrow">
                  <span className="mq4t-cap">Ваша нотатка</span>
                  {!noteEdit && (
                    <button
                      type="button"
                      className="mq4t-inl"
                      onClick={() => setNoteEdit(true)}
                    >
                      {v.team.notes ? "Змінити" : "Додати"}
                    </button>
                  )}
                </span>
                {noteEdit ? (
                  <>
                    <textarea
                      className="mq4t-fta"
                      rows={3}
                      value={note}
                      maxLength={500}
                      autoFocus
                      onChange={(e) => setNote(e.target.value)}
                    />
                    <span className="mq4r-note-b">
                      <button
                        type="button"
                        className="mq4r-wbtn is-dark"
                        onClick={() => setNoteEdit(false)}
                      >
                        Скасувати
                      </button>
                      <button
                        type="button"
                        className="mq4p-btn is-green mq4r-sbtn"
                        onClick={() => {
                          onNote(note.trim());
                          setNoteEdit(false);
                        }}
                      >
                        Зберегти
                      </button>
                    </span>
                  </>
                ) : (
                  <span className={v.team.notes ? "" : "mq4t-cap"}>
                    {v.team.notes || "Нотатки ще немає"}
                  </span>
                )}
              </div>
              <div className="mq4r-kpi3">
                <span>
                  <b>{s.n}</b>
                  <span>{words(s.n, "Ставка", "Ставки", "Ставок")}</span>
                </span>
                <span>
                  <b>{s.winrate != null ? `${s.winrate}%` : "—"}</b>
                  <span>Виграшів</span>
                </span>
                <span>
                  <b className={s.settled ? profitCls(s.profit) : ""}>
                    {s.settled ? uah(s.profit) : "—"}
                  </b>
                  <span>Прибуток</span>
                </span>
              </div>
              {s.last.length > 0 && (
                <span className="mq4r-last">
                  <span className="mq4t-cap">Останні ставки</span>
                  <span>
                    {s.last.map((r, i) => (
                      <i key={i} className={`is-${r}`}>
                        {r === "W" ? "В" : r === "L" ? "П" : "·"}
                      </i>
                    ))}
                  </span>
                </span>
              )}
              {v.next && (
                <div className="mq4r-next">
                  <i />
                  <span>
                    <span className="mq4t-cap">Наступний матч</span>
                    <b>
                      vs{" "}
                      {v.next.team1
                        .toLowerCase()
                        .includes(v.team.name.toLowerCase().slice(0, 4))
                        ? v.next.team2
                        : v.next.team1}{" "}
                      ·{" "}
                      {new Date(v.next.date).toLocaleString("uk-UA", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </b>
                  </span>
                </div>
              )}
              {(v.team.history || []).length > 1 && (
                <ul className="mq4r-tline">
                  {[...(v.team.history || [])]
                    .reverse()
                    .slice(0, 5)
                    .map((h, i) => {
                      const to = statuses.find((x) => x.name === h.to);
                      return (
                        <li key={`${h.at}-${i}`}>
                          <i style={{ background: to?.color || "#9aa0ad" }} />
                          <span>
                            <b>
                              {h.from
                                ? `${h.from} → ${h.to}`
                                : `Додано в «${h.to}»`}
                            </b>
                            <span className="mq4t-cap">
                              {dayMonth(h.at)}
                              {h.reason ? ` · ${h.reason}` : ""}
                            </span>
                          </span>
                        </li>
                      );
                    })}
                </ul>
              )}
            </div>
            <div className="mq4t-dlg-foot mq4r-team-f">
              <button
                type="button"
                className="mq4p-round"
                aria-label="Редагувати"
                onClick={onEdit}
              >
                <Ico n="pen" s={18} />
              </button>
              <button
                type="button"
                className="mq4p-round is-del"
                aria-label="Прибрати з реєстру"
                onClick={onDelete}
              >
                <Ico n="trash" s={18} />
              </button>
              <button
                type="button"
                className="mq4p-btn is-green"
                onClick={onMove}
              >
                Змінити статус
              </button>
            </div>
          </>
        )}
      </SwipeSheet>
    </Dialog>
  );
}

export function MoveSheet({
  view,
  statuses,
  onClose,
  onMove,
}: {
  view: TeamView | null;
  statuses: RiskStatus[];
  onClose: () => void;
  onMove: (to: string, reason?: string) => void;
}) {
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  useEffect(() => {
    setTo(view?.status.name || "");
    setReason("");
  }, [view?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog open={!!view} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg is-narrow" onClose={onClose}>
        {view && (
          <>
            <div className="mq4t-dlg-body">
              <span className="mq4r-team-h">
                <TeamAv team={view.team} size={40} dark />
                <span>
                  <span className="mq4t-cap">
                    Перенести в статус · зараз «{view.status.name}»
                  </span>
                  <DialogTitle>{view.team.name}</DialogTitle>
                </span>
                <DialogClose className="mq4p-round" aria-label="Закрити">
                  <Ico n="close" />
                </DialogClose>
              </span>
              <DialogDescription className="mq4t-sr">
                Оберіть новий статус команди
              </DialogDescription>
              <div className="mq4r-mlist" role="radiogroup">
                {statuses.map((s) => {
                  const now = s.name === view.status.name;
                  return (
                    <button
                      key={s.name}
                      type="button"
                      role="radio"
                      aria-checked={to === s.name}
                      onClick={() => setTo(s.name)}
                    >
                      <i style={{ background: s.color }} />
                      <b>{s.name}</b>
                      <span className="mq4t-cap">
                        {now
                          ? "зараз"
                          : `${LEVEL[s.level].icon} ${LEVEL[s.level].chip}`}
                      </span>
                      <span className="mq4r-radio" />
                    </button>
                  );
                })}
              </div>
              <label className="mq4t-fl">
                <span className="mq4t-lab">Причина зміни · для історії</span>
                <input
                  className="mq4t-fin"
                  value={reason}
                  maxLength={120}
                  placeholder="Наприклад: 3 програші поспіль"
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
            </div>
            <div className="mq4t-dlg-foot">
              <button
                type="button"
                className="mq4p-btn is-green mq4r-full"
                disabled={!to || to === view.status.name}
                onClick={() => onMove(to, reason.trim() || undefined)}
              >
                {to && to !== view.status.name
                  ? `Перенести в «${to}»`
                  : "Оберіть статус"}
              </button>
            </div>
          </>
        )}
      </SwipeSheet>
    </Dialog>
  );
}

export function DeleteTeamDialog({
  view,
  onClose,
  onMove,
  onConfirm,
}: {
  view: TeamView | null;
  onClose: () => void;
  onMove: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={!!view} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg is-narrow" onClose={onClose}>
        {view && (
          <>
            <div className="mq4t-dlg-body">
              <div className="mq4t-dlg-head is-del">
                <span className="mq4t-dlg-ico is-red">
                  <Ico n="trash" s={18} />
                </span>
                <span className="mq4r-hgrow">
                  <span className="mq4t-lab is-red">Видалення</span>
                  <DialogTitle className="mq4t-del-h">
                    Прибрати {view.team.name} з реєстру?
                  </DialogTitle>
                </span>
                <DialogClose className="mq4p-round" aria-label="Закрити">
                  <Ico n="close" />
                </DialogClose>
              </div>
              <div className="mq4t-del-card">
                <TeamAv team={view.team} size={36} />
                <span>
                  <b>{view.team.name}</b>
                  <span>
                    <GameMark game={view.team.game} />
                    {gameLabel(view.team.game)}
                    {view.team.notes
                      ? ` · «${view.team.notes.slice(0, 40)}${view.team.notes.length > 40 ? "…" : ""}»`
                      : ""}
                  </span>
                </span>
                <StatusChip s={view.status} />
              </div>
              <DialogDescription asChild>
                <ul className="mq4r-bul">
                  <li className="is-x">
                    Статус і нотатку буде видалено — у Матчах команда більше не
                    підсвічуватиметься.
                  </li>
                  {view.stats.n > 0 && (
                    <li className="is-ok">
                      Ваші {view.stats.n} {betWord(view.stats.n)} із цією
                      командою залишаться в журналі й аналітиці.
                    </li>
                  )}
                </ul>
              </DialogDescription>
              <span className="mq4t-cap">
                Якщо команда просто змінила форму — краще змініть статус.
              </span>
            </div>
            <div className="mq4t-dlg-foot">
              <button type="button" className="mq4t-inl" onClick={onMove}>
                Змінити статус
              </button>
              <DialogClose className="mq4p-btn is-outline">
                Скасувати
              </DialogClose>
              <button
                type="button"
                className="mq4p-btn mq4t-delgo"
                onClick={onConfirm}
              >
                Видалити
              </button>
            </div>
          </>
        )}
      </SwipeSheet>
    </Dialog>
  );
}

export function StatusesDialog({
  open,
  statuses,
  views,
  onClose,
  onSave,
  onEdit,
  onNew,
}: {
  open: boolean;
  statuses: RiskStatus[];
  views: TeamView[];
  onClose: () => void;
  onSave: (s: RiskStatus[]) => void;
  onEdit: (name: string) => void;
  onNew: () => void;
}) {
  const count = (n: string) => views.filter((v) => v.status.name === n).length;
  const move = (i: number, d: -1 | 1) => {
    const next = [...statuses];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onSave(next);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <Head
            sup="Реєстр команд · стрілками змініть порядок"
            title="Ваші статуси"
          />
          <DialogDescription className="mq4t-sr">
            Порядок статусів — це порядок колонок на карті.
          </DialogDescription>
          <div className="mq4r-slist">
            {statuses.map((s, i) => {
              const n = count(s.name);
              return (
                <div key={s.name} className="mq4r-srow">
                  <i style={{ background: s.color }} />
                  <button
                    type="button"
                    className="mq4r-srow-n"
                    onClick={() => onEdit(s.name)}
                  >
                    <b>{s.name}</b>
                    <span className="mq4t-cap">
                      {LEVEL[s.level].chip} · {n} {teamWord(n)}
                    </span>
                  </button>
                  {s.custom && <em className="mq4r-own">власний</em>}
                  <span className="mq4r-arrows">
                    <button
                      type="button"
                      aria-label={`${s.name} вище`}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      aria-label={`${s.name} нижче`}
                      disabled={i === statuses.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      ↓
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
          <button type="button" className="mq4r-newst" onClick={onNew}>
            + Новий статус
          </button>
        </div>
        <div className="mq4t-dlg-foot">
          <DialogClose className="mq4p-btn is-green mq4r-full">
            Готово
          </DialogClose>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

const COND_ADD: { kind: CondKind; label: string; make: () => Cond }[] = [
  {
    kind: "market",
    label: "+ Ринок (напр. фора +1.5)",
    make: () => ({ kind: "market", value: "+1.5" }),
  },
  {
    kind: "odds",
    label: "+ Коефіцієнт до…",
    make: () => ({ kind: "odds", value: "", max: 2 }),
  },
  {
    kind: "stage",
    label: "+ Стадія: група / плей-оф",
    make: () => ({ kind: "stage", value: "playoff" }),
  },
  {
    kind: "role",
    label: "+ Роль: фаворит / андердог",
    make: () => ({ kind: "role", value: "underdog" }),
  },
  {
    kind: "tournament",
    label: "+ Турнір (напр. LAN)",
    make: () => ({ kind: "tournament", value: "LAN" }),
  },
];

export function StatusEditDialog({
  state,
  statuses,
  views,
  onClose,
  onSave,
  onDelete,
}: {
  state: { name: string | null; after?: string } | null;
  statuses: RiskStatus[];
  views: TeamView[];
  onClose: () => void;
  onSave: (
    s: RiskStatus,
    prevName: string | null,
    after: string | null,
  ) => void;
  onDelete: (name: string) => void;
}) {
  const prev = state?.name
    ? statuses.find((s) => s.name === state.name) || null
    : null;
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [color, setColor] = useState(COLORS[8]);
  const [level, setLevel] = useState<Level>("warn");
  const [when, setWhen] = useState<When>("any");
  const [conds, setConds] = useState<Cond[]>([]);
  const [after, setAfter] = useState<string>("");
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!state) return;
    setName(prev?.name || "");
    setDesc(prev?.desc || "");
    setColor(prev?.color || COLORS[8]);
    setLevel(prev?.level || "warn");
    setWhen(prev?.when || "any");
    setConds(prev?.conds || []);
    const i = prev
      ? statuses.findIndex((s) => s.name === prev.name)
      : statuses.length;
    setAfter(i > 0 ? statuses[i - 1].name : "");
    setTried(false);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const taken =
    name.trim() &&
    statuses.some((s) => s.name === name.trim() && s.name !== prev?.name);
  const err =
    tried && !name.trim() ? "Вкажіть назву" : taken ? "Такий статус уже є" : "";
  const n = prev ? views.filter((v) => v.status.name === prev.name).length : 0;
  const draft: RiskStatus = {
    name: name.trim() || "Новий статус",
    desc: desc.trim() || "Без пояснення",
    color,
    level,
    when,
    conds,
    custom: prev ? prev.custom : true,
  };
  const save = () => {
    setTried(true);
    if (!name.trim() || taken) return;
    onSave(
      { ...draft, name: name.trim(), desc: desc.trim() || draft.desc },
      prev?.name || null,
      after || null,
    );
  };
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg is-wide" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <Head
            sup="Ваші статуси"
            title={prev ? `Статус «${prev.name}»` : "Новий статус"}
          />
          <DialogDescription className="mq4t-sr">
            Назва, колір, рівень і умови статусу
          </DialogDescription>
          <div className="mq4r-snew-top">
            <span className="mq4r-snew-f">
              <label className="mq4t-fl">
                <span className="mq4t-lab">
                  Назва <b>*</b>
                </span>
                <input
                  className={`mq4t-fin${err ? " is-err" : ""}`}
                  value={name}
                  maxLength={24}
                  placeholder="Наприклад, Тільки LAN"
                  onChange={(e) => setName(e.target.value)}
                />
                <span className={err ? "mq4t-err" : "mq4t-hint"}>
                  {err || `До 24 символів · ${name.length} / 24`}
                </span>
              </label>
              <label className="mq4t-fl">
                <span className="mq4t-lab">Коротке пояснення</span>
                <input
                  className="mq4t-fin"
                  value={desc}
                  maxLength={60}
                  placeholder="Онлайн-турніри — пропускати"
                  onChange={(e) => setDesc(e.target.value)}
                />
              </label>
            </span>
            <span className="mq4r-snew-prev">
              <span className="mq4t-lab">Так виглядатиме колонка</span>
              <span className="mq4r-prevcol">
                <span className="t">
                  <i style={{ background: color }} />
                  <b>{draft.name}</b>
                  <em>{n}</em>
                </span>
                <span className="d">{desc || statusLine(draft)}</span>
                <span className="ph" />
              </span>
            </span>
          </div>
          <div className="mq4t-fl">
            <span className="mq4t-lab">Колір</span>
            <span className="mq4r-colors">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Колір ${c}`}
                  aria-pressed={color === c}
                  style={{ background: c }}
                  onClick={() => setColor(c)}
                />
              ))}
              <label className="mq4r-hex">
                <i style={{ background: color }} />
                свій #
                <input
                  value={color.replace("#", "").toUpperCase()}
                  maxLength={6}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^0-9a-f]/gi, "");
                    if (v.length === 6) setColor(`#${v.toLowerCase()}`);
                  }}
                />
              </label>
            </span>
          </div>
          <div className="mq4t-fl">
            <span className="mq4t-lab">
              Як попереджати — у Матчах і «Додати запис» <b>*</b>
            </span>
            <div className="mq4r-levels" role="radiogroup">
              {(["block", "warn", "remind", "good"] as Level[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={level === l}
                  onClick={() => setLevel(l)}
                >
                  <span className="mq4r-levels-t">
                    <span className="mq4r-radio" />
                    <b>
                      {LEVEL[l].icon}{" "}
                      {l === "block"
                        ? "Блокувати"
                        : l === "warn"
                          ? "Попереджати"
                          : l === "remind"
                            ? "Нагадати"
                            : "Позитивний"}
                    </b>
                  </span>
                  <span className="mq4t-cap">{LEVEL_HINT[l]}</span>
                  <span className={`mq4r-levels-ex is-${l}`}>
                    {LEVEL[l].icon} {views[0]?.team.name || "BetBoom"} ·{" "}
                    {draft.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="mq4t-fl">
            <span className="mq4t-lab">
              Коли спрацьовує <b>*</b>
            </span>
            <div className="mq4r-seg3" role="radiogroup">
              {(["on", "against", "any"] as When[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  role="radio"
                  aria-checked={when === w}
                  onClick={() => setWhen(w)}
                >
                  {WHEN_LABEL[w]}
                </button>
              ))}
            </div>
            <span className="mq4t-hint">
              Для «Не ставити» зазвичай — «Ставлю на них»: ставка проти команди
              не попереджатиме.
            </span>
          </div>
          <div className="mq4t-fl">
            <span className="mq4t-lab">
              Умови — перевіримо самі в «Додати запис»
            </span>
            {conds.map((c, i) => (
              <div key={i} className="mq4r-cond">
                <b>
                  {c.kind === "market"
                    ? "Ринок"
                    : c.kind === "odds"
                      ? "Коефіцієнт"
                      : c.kind === "role"
                        ? "Роль"
                        : c.kind === "stage"
                          ? "Стадія"
                          : "Турнір"}
                </b>
                <span className="mq4t-cap">лише</span>
                {c.kind === "role" || c.kind === "stage" ? (
                  <select
                    value={c.value}
                    onChange={(e) =>
                      setConds(
                        conds.map((x, j) =>
                          j === i ? { ...x, value: e.target.value } : x,
                        ),
                      )
                    }
                  >
                    {c.kind === "role" ? (
                      <>
                        <option value="underdog">андердог</option>
                        <option value="favorite">фаворит</option>
                      </>
                    ) : (
                      <>
                        <option value="playoff">плей-оф</option>
                        <option value="group">група</option>
                      </>
                    )}
                  </select>
                ) : c.kind === "odds" ? (
                  <input
                    className="mq4r-condin"
                    inputMode="decimal"
                    value={c.max ?? ""}
                    aria-label="Коефіцієнт до"
                    onChange={(e) =>
                      setConds(
                        conds.map((x, j) =>
                          j === i
                            ? {
                                ...x,
                                max:
                                  Number(e.target.value.replace(",", ".")) ||
                                  undefined,
                              }
                            : x,
                        ),
                      )
                    }
                  />
                ) : (
                  <input
                    className="mq4r-condin"
                    value={c.value}
                    aria-label="Значення умови"
                    onChange={(e) =>
                      setConds(
                        conds.map((x, j) =>
                          j === i ? { ...x, value: e.target.value } : x,
                        ),
                      )
                    }
                  />
                )}
                <span className="mq4t-cap mq4r-cond-r">{condText(c)}</span>
                <button
                  type="button"
                  aria-label="Прибрати умову"
                  onClick={() => setConds(conds.filter((_, j) => j !== i))}
                >
                  ×
                </button>
              </div>
            ))}
            <span className="mq4r-condadd">
              {COND_ADD.filter(
                (a) => !conds.some((c) => c.kind === a.kind),
              ).map((a) => (
                <button
                  key={a.kind}
                  type="button"
                  onClick={() => setConds([...conds, a.make()])}
                >
                  {a.label}
                </button>
              ))}
            </span>
            <span className="mq4t-hint">
              Без умов статус просто показує позначку. З умовами — перевірка
              напише конкретно: «BetBoom — тільки LAN».
            </span>
          </div>
          <label className="mq4t-fl">
            <span className="mq4t-lab">Місце на карті</span>
            <select
              className="mq4t-fin mq4r-select"
              value={after}
              onChange={(e) => setAfter(e.target.value)}
            >
              <option value="">Першою колонкою</option>
              {statuses
                .filter((s) => s.name !== prev?.name)
                .map((s) => (
                  <option key={s.name} value={s.name}>
                    Після «{s.name}»
                  </option>
                ))}
            </select>
          </label>
        </div>
        <div className="mq4t-dlg-foot">
          {prev && statuses.length > 1 ? (
            <button
              type="button"
              className="mq4t-redlink"
              onClick={() => onDelete(prev.name)}
            >
              Видалити статус
            </button>
          ) : (
            <span className="mq4t-cap">
              Статус можна змінити або видалити будь-коли
            </span>
          )}
          <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          <button type="button" className="mq4p-btn is-green" onClick={save}>
            {prev ? "Зберегти" : "Створити статус"}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

export function StatusDeleteDialog({
  name,
  statuses,
  views,
  onClose,
  onConfirm,
}: {
  name: string | null;
  statuses: RiskStatus[];
  views: TeamView[];
  onClose: () => void;
  onConfirm: (name: string, moveTo: string | null) => void;
}) {
  const inIt = views.filter((v) => v.status.name === name);
  const others = statuses.filter((s) => s.name !== name);
  const [to, setTo] = useState("");
  useEffect(() => {
    setTo(
      others.find((s) => s.name === FALLBACK)?.name || others[0]?.name || "",
    );
  }, [name]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog open={!!name} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg is-narrow" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head is-del">
            <span className="mq4t-dlg-ico is-red">
              <Ico n="trash" s={18} />
            </span>
            <span className="mq4r-hgrow">
              <span className="mq4t-lab is-red">Видалення статусу</span>
              <DialogTitle className="mq4t-del-h">
                Видалити «{name}»?
              </DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              <Ico n="close" />
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-cap is-soft is-lh">
            {inIt.length
              ? `У цьому статусі ${inIt.length} ${teamWord(inIt.length)}. Оберіть, куди їх перенести, — нотатки й історія ставок збережуться.`
              : "У цьому статусі немає команд."}
          </DialogDescription>
          {inIt.slice(0, 3).map((v) => (
            <div key={v.key} className="mq4t-del-card">
              <TeamAv team={v.team} size={32} />
              <span>
                <b>{v.team.name}</b>
                <span>
                  <GameMark game={v.team.game} />
                  {gameLabel(v.team.game)}
                  {v.team.notes ? ` · «${v.team.notes.slice(0, 36)}»` : ""}
                </span>
              </span>
            </div>
          ))}
          {inIt.length > 0 && (
            <div className="mq4t-fl">
              <span className="mq4t-lab">Перенести в</span>
              <StatusPick statuses={others} value={to} onChange={setTo} />
            </div>
          )}
        </div>
        <div className="mq4t-dlg-foot">
          <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          <button
            type="button"
            className="mq4p-btn is-green"
            disabled={inIt.length > 0 && !to}
            onClick={() => name && onConfirm(name, inIt.length ? to : null)}
          >
            {inIt.length ? "Перенести й видалити" : "Видалити"}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

export function EffectSheet({
  open,
  rows,
  sumBad,
  badOn,
  goodOn,
  badName,
  goodName,
  onClose,
  onManage,
}: {
  open: boolean;
  rows: {
    s: RiskStatus;
    n: number;
    wr: number | null;
    profit: number;
    bets: Bet[];
  }[];
  sumBad: number;
  badOn: Bet[];
  goodOn: Bet[];
  badName: string;
  goodName: string;
  onClose: () => void;
  onManage: () => void;
}) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.profit)));
  const good = rows.filter((r) => r.s.level === "good");
  const goodN = good.reduce((s, r) => s + r.n, 0);
  const goodWr = goodN
    ? Math.round(good.reduce((s, r) => s + (r.wr ?? 0) * r.n, 0) / goodN)
    : null;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg is-narrow" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head is-plain">
            <span>
              <DialogTitle>Чи працюють ваші статуси</DialogTitle>
              <span className="mq4t-cap">
                Ставки на команди з кожного статусу за весь час
              </span>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              <Ico n="close" />
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-sr">
            Прибуток ставок на команди за статусами
          </DialogDescription>
          <span className="mq4r-lrow">
            <span className="mq4t-cap is-soft">
              Результат ставок за статусами
            </span>
            <span className="mq4t-cap">усі ставки · мінус ← 0 → плюс</span>
          </span>
          <div className="mq4r-eff">
            {rows.map((r) => {
              const w = (Math.abs(r.profit) / max) * 50;
              return (
                <div key={r.s.name} className="mq4r-erow">
                  <span>
                    <b>
                      <i style={{ background: r.s.color }} />
                      {r.s.name}
                    </b>
                    <span className="mq4t-cap">
                      {r.n} ст.{r.wr != null ? ` · ${r.wr}%` : ""}
                    </span>
                  </span>
                  <span className="mq4t-half">
                    {r.profit !== 0 && (
                      <span
                        className={r.profit > 0 ? "is-up" : "is-down"}
                        style={{ width: `${Math.max(w, 1)}%` }}
                      />
                    )}
                    <i />
                  </span>
                  {r.n ? <Sums bets={r.bets} /> : <b>—</b>}
                </div>
              );
            })}
          </div>
          <div className="mq4r-effnote">
            На командах із «{badName}» ви {sumBad < 0 ? "втратили" : "заробили"}{" "}
            <Sums bets={badOn} />
            {sumBad < 0 ? " — до того, як їх позначили" : ""}. «{goodName}» дали{" "}
            <Sums bets={goodOn} />
            {goodWr != null ? ` і ${goodWr}% виграшів` : ""}.
          </div>
        </div>
        <div className="mq4t-dlg-foot">
          <button
            type="button"
            className="mq4p-btn is-outline"
            onClick={onManage}
          >
            Керувати статусами
          </button>
          <DialogClose className="mq4p-btn is-green">Зрозуміло</DialogClose>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

const sheetId = (u: string) =>
  u.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)?.[1] || null;
const sheetGid = (u: string) => u.match(/[?&#]gid=(\d+)/)?.[1] || null;

export function ImportDialog({
  open,
  views,
  statuses,
  onClose,
  onImport,
}: {
  open: boolean;
  views: TeamView[];
  statuses: RiskStatus[];
  onClose: () => void;
  onImport: (list: Team[], mode: "merge" | "replace") => void;
}) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [rows, setRows] = useState<Team[] | null>(null);
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  useEffect(() => {
    if (!open) return;
    setUrl("");
    setErr("");
    setRows(null);
    setMode("merge");
  }, [open]);
  const check = async () => {
    const id = sheetId(url.trim());
    if (!id) {
      setErr(
        "Це не схоже на посилання Google Sheets — потрібно docs.google.com/spreadsheets/d/…",
      );
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const list = await googleSheetsRiskyTeamsService.fetchRiskyTeams(
        id,
        sheetGid(url.trim()) || undefined,
      );
      if (!list.length)
        setErr(
          "Таблицю відкрито, але команд у ній не знайшли. Колонка A — назва команди, B — статус, гра й нотатка.",
        );
      else setRows(list as Team[]);
    } catch (e) {
      const why = e instanceof SheetError ? e.reason : "network";
      setErr(
        why === "closed"
          ? "Таблиця закрита — ми її не бачимо. «Поділитися» → «Загальний доступ»: «Усі, хто має посилання» → «Може переглядати»."
          : why === "missing"
            ? "Такої таблиці немає — перевірте посилання."
            : why === "empty"
              ? "Таблиця порожня."
              : "Не вдалося відкрити таблицю — перевірте з’єднання і спробуйте ще раз.",
      );
    } finally {
      setBusy(false);
    }
  };
  const byKey = new Map(views.map((v) => [v.key, v]));
  const diff = (rows || []).map((t) => {
    const old = byKey.get(teamKey(t));
    const st = migrateStatus(t.status, statuses);
    return {
      t,
      st,
      kind: !old ? "new" : old.status.name !== st ? "change" : "same",
      old,
    };
  });
  const nNew = diff.filter((d) => d.kind === "new").length;
  const nCh = diff.filter((d) => d.kind === "change").length;
  const nSame = diff.length - nNew - nCh;
  const sMap = new Map(statuses.map((s) => [s.name, s]));
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <Head
            sup={
              rows
                ? `Таблиця · ${rows.length} рядків`
                : "Реєстр команд · близько 3 хвилин"
            }
            title={
              rows ? "Перевірте перед імпортом" : "Імпорт із Google Sheets"
            }
            ico
          />
          <DialogDescription className="mq4t-sr">
            Імпорт команд із таблиці Google Sheets
          </DialogDescription>
          <span className="mq4r-steps">
            {["1. Таблиця", "2. Доступ", "3. Посилання", "4. Перевірка"].map(
              (l, i) => (
                <span key={l} className={i < (rows ? 4 : 3) ? "on" : ""}>
                  {i < (rows ? 3 : 2) ? "✓ " : ""}
                  {l}
                </span>
              ),
            )}
          </span>
          {!rows ? (
            <>
              <div className="mq4r-istep">
                <b>
                  <i>✓</i> Таблиця з двома колонками
                </b>
                <span className="mq4r-itab">
                  <span className="h">
                    <span>A · Команда</span>
                    <span>B · Статус, гра, нотатка</span>
                  </span>
                  <span>
                    <b>Vitality</b>
                    <span>🟩 CS: У фіналах часто вимикаються</span>
                  </span>
                  <span>
                    <b>Team Spirit</b>
                    <span>🟧 Dota2: Тільки на +1.5</span>
                  </span>
                </span>
                <span className="mq4t-cap">
                  Колонка B починається з квадрата-статусу, далі гра (CS: або
                  Dota2:) і нотатка. 🟥 Не ставити · 🟧 Обережно · 🟨/⬜
                  Перевірити · 🟩 Надійні. Перший рядок-заголовок пропустимо.
                </span>
              </div>
              <div className="mq4r-istep">
                <b>
                  <i>✓</i> Доступ за посиланням
                </b>
                <span className="mq4t-cap">
                  «Поділитися» → «Усі, хто має посилання» → «Може переглядати»
                </span>
              </div>
              <div className="mq4r-istep is-on">
                <b>
                  <i>3</i> Вставте посилання на таблицю
                </b>
                <input
                  className={`mq4t-fin${err ? " is-err" : ""}`}
                  value={url}
                  placeholder="https://docs.google.com/spreadsheets/d/…/edit"
                  inputMode="url"
                  autoCapitalize="off"
                  onChange={(e) => {
                    setUrl(e.target.value);
                    setErr("");
                  }}
                />
                {err && <span className="mq4t-err">{err}</span>}
              </div>
            </>
          ) : (
            <>
              <div className="mq4r-ikpi">
                <span className="is-g">
                  <b>{nNew}</b>Нових команд
                </span>
                <span className="is-y">
                  <b>{nCh}</b>Змінять статус
                </span>
                <span>
                  <b>{nSame}</b>Без змін
                </span>
              </div>
              <div className="mq4r-idiff">
                <span className="mq4r-lrow">
                  <b>Що зміниться</b>
                  <span className="mq4t-cap">
                    показано {Math.min(6, nNew + nCh)} з {nNew + nCh}
                  </span>
                </span>
                {diff
                  .filter((d) => d.kind !== "same")
                  .slice(0, 6)
                  .map((d) => {
                    const ns = sMap.get(d.st);
                    return (
                      <span key={teamKey(d.t)} className="mq4r-idrow">
                        <b>{d.t.name}</b>
                        <GameTag game={d.t.game} />
                        <em className={d.kind === "new" ? "is-g" : "is-y"}>
                          {d.kind === "new" ? "нова" : "зміна"}
                        </em>
                        <span className="mq4r-idrow-r">
                          {d.old && <StatusChip s={d.old.status} />}
                          {d.old && "→"}
                          {ns && <StatusChip s={ns} />}
                        </span>
                      </span>
                    );
                  })}
                {nNew + nCh === 0 && (
                  <span className="mq4t-cap">Усе вже як у таблиці.</span>
                )}
              </div>
              <div className="mq4t-how" role="radiogroup">
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === "merge"}
                  onClick={() => setMode("merge")}
                >
                  <b>Об’єднати з реєстром</b>
                  <span>
                    Додати нові, оновити статуси.{" "}
                    {
                      views.filter(
                        (v) => !diff.some((d) => teamKey(d.t) === v.key),
                      ).length
                    }{" "}
                    команд, яких немає в таблиці, залишаться.
                  </span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === "replace"}
                  onClick={() => setMode("replace")}
                >
                  <b>Замінити повністю</b>
                  <span>Реєстр стане точною копією таблиці.</span>
                </button>
              </div>
            </>
          )}
        </div>
        <div className="mq4t-dlg-foot">
          {rows ? (
            <button
              type="button"
              className="mq4t-inl is-soft"
              onClick={() => setRows(null)}
            >
              ← Назад
            </button>
          ) : (
            <span className="mq4t-cap">
              Нічого не зміниться, доки ви не підтвердите
            </span>
          )}
          <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          {rows ? (
            <button
              type="button"
              className="mq4p-btn is-green"
              onClick={() => onImport(rows, mode)}
            >
              Імпортувати {rows.length} {teamWord(rows.length)}
            </button>
          ) : (
            <button
              type="button"
              className="mq4p-btn is-green"
              disabled={!url.trim() || busy}
              onClick={check}
            >
              {busy ? "Перевіряємо…" : "Перевірити дані →"}
            </button>
          )}
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

const EMOJI: Record<Level, string> = {
  block: "🟥",
  warn: "🟧",
  remind: "⬜",
  good: "🟩",
};
function download(name: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function ExportDialog({
  open,
  views,
  onClose,
}: {
  open: boolean;
  views: TeamView[];
  onClose: () => void;
}) {
  const [fmt, setFmt] = useState<"csv" | "json">("csv");
  const [inc, setInc] = useState({
    tags: true,
    until: true,
    stats: true,
    history: false,
    cs: false,
  });
  const go = () => {
    const list = inc.cs
      ? views.filter((v) => gameKey(v.team.game) === "cs2")
      : views;
    const stamp = new Date().toISOString().slice(0, 10);
    if (fmt === "json") {
      download(
        `matchiq-teams-${stamp}.json`,
        JSON.stringify(
          {
            version: 1,
            statuses: [
              ...new Map(views.map((v) => [v.status.name, v.status])).values(),
            ],
            teams: list.map((v) => v.team),
          },
          null,
          2,
        ),
        "application/json",
      );
    } else {
      const esc = (s: string) => `"${(s || "").replace(/"/g, '""')}"`;
      const head = ["Команда", "Статус, гра, нотатка", "Статус"];
      if (inc.tags) head.push("Теги");
      if (inc.until) head.push("Діє до");
      if (inc.stats) head.push("Ставок", "Виграшів", "Прибуток");
      if (inc.history) head.push("Історія");
      const lines = [head.map(esc).join(",")];
      for (const v of list) {
        const g = gameKey(v.team.game) === "dota2" ? "Dota2" : "CS";
        const row = [
          v.team.name,
          `${EMOJI[v.status.level]} ${g}: ${v.team.notes || ""}`.trim(),
          v.status.name,
        ];
        if (inc.tags)
          row.push((v.team.tags || []).map((t) => `#${t}`).join(" "));
        if (inc.until) row.push(v.team.until || "");
        if (inc.stats)
          row.push(
            String(v.stats.n),
            String(v.stats.wins),
            String(Math.round(v.stats.profit)),
          );
        if (inc.history)
          row.push(
            (v.team.history || [])
              .map((h) => `${h.at.slice(0, 10)} ${h.from || "—"}→${h.to}`)
              .join("; "),
          );
        lines.push(row.map(esc).join(","));
      }
      download(
        `matchiq-teams-${stamp}.csv`,
        `\uFEFF${lines.join("\n")}`,
        "text/csv;charset=utf-8",
      );
    }
    onClose();
  };
  const ck = (k: keyof typeof inc, label: string, sub?: string) => (
    <label className="mq4t-check is-sm mq4r-ck">
      <input
        type="checkbox"
        checked={inc[k]}
        onChange={(e) => setInc({ ...inc, [k]: e.target.checked })}
      />
      <span>
        {label}
        {sub && <small>{sub}</small>}
      </span>
    </label>
  );
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <Head
            sup={`Реєстр команд · ${views.length} ${teamWord(views.length)}`}
            title="Експорт реєстру"
            ico
          />
          <DialogDescription className="mq4t-sr">
            Збережіть реєстр у файл
          </DialogDescription>
          <span className="mq4t-lab">Куди</span>
          <div className="mq4r-exl" role="radiogroup">
            <button
              type="button"
              role="radio"
              aria-checked={fmt === "csv"}
              onClick={() => setFmt("csv")}
            >
              <span className="mq4r-exl-i">CSV</span>
              <span>
                <b>CSV-файл</b>
                <span>
                  Для Excel, Numbers або Google Sheets — у форматі, який читає
                  імпорт
                </span>
              </span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={fmt === "json"}
              onClick={() => setFmt("json")}
            >
              <span className="mq4r-exl-i">{"{ }"}</span>
              <span>
                <b>Резервна копія MatchIQ (.json)</b>
                <span>
                  Повна копія зі статусами, кольорами й історією — для
                  відновлення
                </span>
              </span>
            </button>
          </div>
          {fmt === "csv" && (
            <>
              <span className="mq4t-lab">Що включити</span>
              <div className="mq4r-exck">
                <label className="mq4t-check is-sm mq4r-ck">
                  <input type="checkbox" checked disabled />
                  <span>
                    Статуси й нотатки<small>обов’язково</small>
                  </span>
                </label>
                {ck("tags", "Теги")}
                {ck("until", "Термін дії")}
                {ck("history", "Історія статусів")}
                {ck("stats", "Статистика ставок", "ставок, виграшів, прибуток")}
                {ck("cs", "Лише CS2", "інакше — усі ігри")}
              </div>
              <span className="mq4r-exok">
                ✓ Статуси збережемо кольоровими квадратами, як в інструкції
                імпорту, — таблицю можна редагувати й завантажити назад.
              </span>
            </>
          )}
        </div>
        <div className="mq4t-dlg-foot">
          <span className="mq4t-cap">
            {views.length ? "" : "Реєстр порожній"}
          </span>
          <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          <button
            type="button"
            className="mq4p-btn is-green"
            disabled={!views.length}
            onClick={go}
          >
            {fmt === "csv" ? "Завантажити CSV" : "Завантажити копію"}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

export { ExpChip };
