// Журнал v4 — деталі запису (панель і шторка), «Позначити всі», видалення.
import { useEffect, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { parseReturned } from "@/lib/cashout";
import type { Bet } from "@/types/betting";
import { UserDataService } from "@/lib/userDataService";
import { parseExpressEvents } from "@/lib/parser/expressParser";
import { readSources } from "@/components/telegram/v4/tgModel";
import {
  amountOf,
  cashedOut,
  createdOf,
  curOf,
  ddmm,
  forecastOf,
  hasTime,
  hhmm,
  isExpress,
  keyOf,
  marketShort,
  matchTitle,
  money,
  odds2,
  payoutOf,
  pickOf,
  profitOf,
  recW,
  sameTeams,
  splitNotes,
  strategyTrail,
  teamsOf,
  tsOf,
  whenOf,
} from "./journalV4Model";
import { knownLogo, useLogosFor, useLogoVersion } from "./teamLogos";
import { proxyLogoUrl, ownLogo } from "@/lib/logoProxy";
import { LogoImg } from "@/components/ui/logo-img";

const X = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M6 6l12 12M18 6 6 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const initials = (s: string) =>
  (s || "?")
    .replace(/^team\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

export function Logo({
  own,
  name,
  game,
  pick,
}: {
  own?: string | null;
  name: string;
  game?: string | null;
  pick?: boolean;
}) {
  useLogoVersion();
  const list = [knownLogo(name, game), proxyLogoUrl(ownLogo(name, own), game)];
  return (
    <span className={`mq4j-logo${pick ? " is-pick" : ""}`}>
      <LogoImg
        urls={list}
        className="mq4j-logo-i"
        fallback={
          <span className="mq4j-logo-t" aria-hidden="true">
            {initials(name)}
          </span>
        }
      />
    </span>
  );
}

/** Which side of a single the record is on: 0, 1, or -1 when unclear. */
export function pickSide(b: Bet): number {
  const [a, c] = teamsOf(b);
  const p = (pickOf(b) || "").toLowerCase();
  if (c && p.includes(c.toLowerCase()) && !p.includes(a.toLowerCase()))
    return 1;
  if (a && p.includes(a.toLowerCase())) return 0;
  if (/(^|\s)(п|w)2\b/i.test(p)) return 1;
  if (/(^|\s)(п|w)1\b/i.test(p)) return 0;
  return -1;
}

/** One team's logo (the side the record is on, in «Стислий список»). */
export function TeamLogo({ b, name }: { b: Bet; name: string }) {
  const [a] = teamsOf(b);
  const own = name === a ? b.logoTeam1 : b.logoTeam2;
  return (
    <span className="mq4j-logos is-one" aria-hidden="true">
      <Logo own={own} name={name} game={b.game} />
    </span>
  );
}

export function Logos({ b, big }: { b: Bet; big?: boolean }) {
  if (isExpress(b)) {
    const n = /Експрес\s+(\d+)x/i.exec(b.betType)?.[1] || "";
    return (
      <span
        className={`mq4j-logos is-ex${big ? " is-big" : ""}`}
        aria-hidden="true"
      >
        ×{n}
      </span>
    );
  }
  const [a, c] = teamsOf(b);
  const side = pickSide(b);
  // the picked team: green ring + ✓ for a win, red + × for a loss, blue while pending
  // blue with a «back» arrow after a cash-out
  const res = cashedOut(b)
    ? " is-cash"
    : b.result === "Win"
      ? " is-win"
      : b.result === "Loss"
        ? " is-loss"
        : "";
  return (
    <span
      className={`mq4j-logos${big ? " is-big" : ""}${res}`}
      aria-hidden="true"
    >
      <Logo own={b.logoTeam1} name={a} game={b.game} pick={side === 0} />
      <Logo own={b.logoTeam2} name={c} game={b.game} pick={side === 1} />
    </span>
  );
}

/** Both teams of one express event, the picked one outlined. */
export function EvLogos({
  match,
  sel,
  game,
}: {
  match: string;
  sel?: string;
  game?: string | null;
}) {
  const [a = "", c = ""] = (match || "").split(/\s+(?:vs\.?|—|–|-)\s+/i);
  const games = game ? [game] : ["CS2", "Dota2"];
  useLogosFor(
    games.flatMap((g) =>
      [a, c].filter(Boolean).map((name) => ({ name, game: g })),
    ),
  );
  const p = (sel || "").toLowerCase();
  const urls = (n: string) => games.map((g) => knownLogo(n, g));
  const side =
    c && p.includes(c.toLowerCase())
      ? 1
      : a && p.includes(a.toLowerCase())
        ? 0
        : -1;
  if (!a) return null;
  return (
    <span className="mq4j-logos" aria-hidden="true">
      {[a, c].filter(Boolean).map((n, i) => (
        <span key={i} className={`mq4j-logo${side === i ? " is-pick" : ""}`}>
          <LogoImg
            urls={urls(n)}
            className="mq4j-logo-i"
            fallback={<span className="mq4j-logo-t">{initials(n)}</span>}
          />
        </span>
      ))}
    </span>
  );
}

export function Status({ b, solid }: { b: Bet; solid?: boolean }) {
  const map = {
    Win: ["Виграш", "is-win"],
    Loss: ["Програш", "is-loss"],
    Pending: ["Очікує", "is-pend"],
  } as const;
  const [l, c] = cashedOut(b)
    ? (["Кешаут", "is-cash"] as const)
    : map[b.result] || map.Pending;
  return <span className={`mq4j-st ${c}${solid ? " is-solid" : ""}`}>{l}</span>;
}

interface StoredGoal {
  id: string;
  name: string;
  type?: string;
  currentAmount?: number;
  targetAmount?: number;
  currentBank?: number;
  targetLadderAmount?: number;
  currency?: string;
  _backendId?: string;
  currentStep?: number;
  status?: string;
  steps?: {
    step: number;
    status?: string;
    completedAt?: string;
    actualOdds?: number;
    actualAmount?: number;
  }[];
}

export interface DetailProps {
  b: Bet;
  all: Bet[];
  bank: number;
  username: string;
  busy: string | null;
  onMark: (b: Bet, r: "Win" | "Loss") => void;
  /** closed early at the bookmaker: `returned` in the record's currency */
  onCashout: (b: Bet, returned: number) => Promise<boolean>;
  onUnmark: (b: Bet) => void;
  onShare: (b: Bet) => void;
  onRepeat: (b: Bet) => void;
  onDelete: (b: Bet) => void;
  onNote: (b: Bet, note: string) => Promise<boolean>;
  onOpen: (b: Bet) => void;
}

function useNote(b: Bet, onNote: DetailProps["onNote"]) {
  const own = splitNotes(b.notes).own;
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState(own);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setEdit(false);
    setText(splitNotes(b.notes).own);
  }, [b]);
  const save = async () => {
    setSaving(true);
    const tags = splitNotes(b.notes).tags;
    const ok = await onNote(
      b,
      [...tags, text.trim()].filter(Boolean).join("\n"),
    );
    setSaving(false);
    if (ok) setEdit(false);
  };
  return { own, edit, setEdit, text, setText, saving, save };
}

function goalOf(username: string, id?: string): StoredGoal | null {
  if (!id) return null;
  const goals =
    UserDataService.getUserData<StoredGoal[]>(username, "goals", []) || [];
  // a record may carry the goal's backend id as well as its local one
  return (
    goals.find(
      (g) => String(g.id) === String(id) || String(g._backendId) === String(id),
    ) || null
  );
}

/** Which ladder step this record was: a played step matched by date and
 *  odds, or the current step while the record waits for its result. */
function ladderStepOf(g: StoredGoal, b: Bet): number | null {
  if (g.type !== "ladder" || !g.steps?.length) return null;
  const k = Number(b.odds) || 0;
  // same date and odds can repeat across steps — the payout tells them apart
  const pay = amountOf(b) * k;
  const near = (x?: number) =>
    !!x && !!pay && Math.abs(x - pay) <= Math.max(0.02, pay * 0.01);
  const played = g.steps.filter(
    (s) =>
      s.status === "completed" &&
      s.completedAt === b.date &&
      Math.abs((s.actualOdds ?? 0) - k) < 1e-6,
  );
  const hit =
    played.find((s) => near(s.actualAmount)) ||
    (played.length === 1 ? played[0] : undefined);
  if (hit) return hit.step;
  if (b.result === "Pending" || (b.result === "Loss" && g.status === "failed"))
    return (g.currentStep ?? 0) + 1;
  return null;
}

function sourceOf(username: string, b: Bet) {
  return b.id && readSources(username)[String(b.id)] ? "Telegram" : "";
}

/** The Telegram group the record came from, by name. */
function sourceGroupOf(username: string, b: Bet): string {
  const id = b.id ? readSources(username)[String(b.id)] : "";
  if (!id) return "";
  const groups =
    UserDataService.getUserData<
      { id: string; name: string; _backendId?: string }[]
    >(username, "tg_groups", []) || [];
  const g = groups.find(
    (x) => String(x.id) === String(id) || String(x._backendId) === String(id),
  );
  return g?.name || "";
}

/** Web: the right-hand panel (JournalWide). */
export function JournalDetail(p: DetailProps) {
  const { b } = p;
  const c = curOf(b);
  const pr = profitOf(b);
  const ex = isExpress(b);
  const events = ex ? parseExpressEvents(b.betType) : [];
  const trail = strategyTrail(p.all, b);
  const goal = goalOf(p.username, b.goalId);
  const others = sameTeams(p.all, b, 2);
  const note = useNote(b, p.onNote);
  const tags = splitNotes(b.notes).tags;
  const share = p.bank > 0 ? (amountOf(b) / p.bank) * 100 : null;
  const goalNow =
    goal &&
    (goal.type === "ladder"
      ? { now: goal.currentBank ?? 0, to: goal.targetLadderAmount ?? 0 }
      : { now: goal.currentAmount ?? 0, to: goal.targetAmount ?? 0 });
  return (
    <div className="mq4j-d">
      <div className="mq4j-d-h">
        <Logos b={b} big />
        <span className="mq4j-d-t">
          <span className="mq4j-mut">
            Деталі запису · {new Date(tsOf(b)).toLocaleDateString("uk-UA")}
          </span>
          <h3>{matchTitle(b)}</h3>
          <span className="mq4j-d-tags">
            {!ex && (
              <i>
                {[b.game === "Dota2" ? "Dota 2" : b.game, b.format]
                  .filter(Boolean)
                  .join(" · ")}
              </i>
            )}
            {b.tournament && !ex && <i>{b.tournament}</i>}
          </span>
        </span>
        <Status b={b} solid />
      </div>
      {!ex && (
        <span className="mq4j-d-pick">
          Прогноз: <b>{forecastOf(b)}</b>
        </span>
      )}
      <div className={`mq4j-d-tiles${ex ? " is-3" : ""}`}>
        <span>
          <b>{money(amountOf(b), c)}</b>
          <span>Сума</span>
        </span>
        <span>
          <b>{odds2(Number(b.odds))}</b>
          <span>Коефіцієнт</span>
        </span>
        <span>
          <b className={pr != null && pr < 0 ? "is-r" : pr ? "is-g" : ""}>
            {pr == null
              ? `≈${money((Number(b.odds) - 1) * amountOf(b), c, true)}`
              : money(pr, c, true)}
          </b>
          <span>{pr == null ? "Якщо зайде" : "Прибуток"}</span>
        </span>
        {!ex && (
          <span>
            <b>
              {share != null ? `${share.toFixed(1).replace(".", ",")}%` : "—"}
            </b>
            <span>Частка банку</span>
          </span>
        )}
      </div>
      {ex && events.length > 0 && (
        <div className="mq4j-d-ev">
          <span className="mq4j-lab">Події експресу</span>
          {events.map((e, i) => (
            <span key={i} className="mq4j-d-evr">
              <EvLogos match={e.match} sel={e.selection} game={b.game} />
              <span>
                <b>{e.match}</b>
                <span className="mq4j-mut">
                  {e.betType}
                  {e.selection ? ` · ${e.selection}` : ""}
                </span>
              </span>
              <b>{odds2(Number(e.odds))}</b>
            </span>
          ))}
        </div>
      )}
      {(trail || goal) && (
        <div className="mq4j-d-cards">
          {trail && (
            <span className="mq4j-d-card">
              <span className="mq4j-mut">Стратегія</span>
              <b>{trail.name}</b>
              <span className="mq4j-dots" aria-hidden="true">
                {trail.dots.map((d, i) => (
                  <i
                    key={i}
                    className={`is-${d.r === "Win" ? "w" : d.r === "Loss" ? "l" : "p"}${d.me ? " is-me" : ""}`}
                  />
                ))}
              </span>
              <span className="mq4j-mut">
                {trail.n} {recW(trail.n)} · {trail.wins} з {trail.settled}{" "}
                виграно
                {trail.settled ? ` · ${money(trail.profit, c, true)}` : ""}
              </span>
            </span>
          )}
          {goal && (
            <span className="mq4j-d-card">
              <span className="mq4j-mut">Ціль</span>
              <b>{goal.name}</b>
              {goalNow && goalNow.to > 0 && (
                <>
                  <span className="mq4j-gbar" aria-hidden="true">
                    <i
                      style={{
                        width: `${Math.max(2, Math.min(100, (goalNow.now / goalNow.to) * 100))}%`,
                      }}
                    />
                  </span>
                  <span className="mq4j-mut">
                    {money(
                      goalNow.now,
                      goal.currency === "USD" ? "USD" : "UAH",
                    )}{" "}
                    із{" "}
                    {money(goalNow.to, goal.currency === "USD" ? "USD" : "UAH")}{" "}
                    · {Math.round((goalNow.now / goalNow.to) * 100)}%
                  </span>
                </>
              )}
            </span>
          )}
        </div>
      )}
      <div className="mq4j-d-when">
        <span>
          <span className="mq4j-mut">Записано</span>
          <b>
            {ddmm(createdOf(b))} · {hhmm(createdOf(b))}
          </b>
        </span>
        <span>
          <span className="mq4j-mut">Початок матчу</span>
          <b>
            {ddmm(tsOf(b))}
            {hasTime(b) ? ` · ${hhmm(tsOf(b))}` : ""}
          </b>
        </span>
        <span>
          <span className="mq4j-mut">Результат</span>
          <b
            className={
              b.result === "Win"
                ? "is-g"
                : b.result === "Loss"
                  ? "is-r"
                  : "mq4j-gold"
            }
          >
            {b.result === "Win"
              ? "Виграш"
              : b.result === "Loss"
                ? "Програш"
                : "Очікує"}
          </b>
        </span>
      </div>
      {tags.length > 0 && (
        <div className="mq4j-d-flags">
          {tags.map((t, i) => (
            <span key={i}>{t.replace(/^\[([^\]]+)\]\s*/, "$1 · ")}</span>
          ))}
        </div>
      )}
      {others.length > 0 && (
        <div className="mq4j-d-others">
          <span className="mq4j-lab">Ваші інші записи з цими командами</span>
          {others.map((o) => {
            const op = profitOf(o);
            return (
              <button key={keyOf(o)} type="button" onClick={() => p.onOpen(o)}>
                <span>
                  <b>{matchTitle(o)}</b>
                  <span className="mq4j-mut">
                    {pickOf(o)} · {ddmm(tsOf(o))}
                  </span>
                </span>
                {o.result === "Pending" ? (
                  <b className="mq4j-gold">очікує</b>
                ) : (
                  <b className={op != null && op < 0 ? "is-r" : "is-g"}>
                    {op == null ? "—" : money(op, curOf(o), true)}
                  </b>
                )}
              </button>
            );
          })}
        </div>
      )}
      <div className="mq4j-d-note">
        <span className="mq4j-lab">Нотатка</span>
        {note.edit ? (
          <>
            <textarea
              rows={3}
              maxLength={1000}
              value={note.text}
              placeholder="Що спрацювало чи ні"
              aria-label="Нотатка"
              autoFocus
              onChange={(e) => note.setText(e.target.value)}
            />
            <span className="mq4j-d-noteb">
              <button
                type="button"
                className="mq4p-btn is-outline"
                onClick={() => note.setEdit(false)}
              >
                Скасувати
              </button>
              <button
                type="button"
                className="mq4p-btn is-green"
                disabled={note.saving}
                onClick={() => void note.save()}
              >
                {note.saving ? "Зберігаємо…" : "Зберегти"}
              </button>
            </span>
          </>
        ) : note.own ? (
          <button
            type="button"
            className="mq4j-d-notet"
            onClick={() => note.setEdit(true)}
          >
            {note.own}
          </button>
        ) : (
          <button
            type="button"
            className="mq4j-d-add"
            onClick={() => note.setEdit(true)}
          >
            + Додати нотатку — що спрацювало чи ні
          </button>
        )}
      </div>
      <div className="mq4j-d-foot">
        {b.result === "Pending" ? (
          <>
            <span className="mq4j-mut">Позначте результат</span>
            <button
              type="button"
              className="mq4p-btn is-green"
              disabled={!!p.busy}
              onClick={() => p.onMark(b, "Win")}
            >
              Виграш
            </button>
            <button
              type="button"
              className="mq4p-btn is-danger"
              disabled={!!p.busy}
              onClick={() => p.onMark(b, "Loss")}
            >
              Програш
            </button>
          </>
        ) : (
          <>
            <span className="mq4j-mut">Результат позначено</span>
            {!ex && (
              <button
                type="button"
                className="mq4p-btn is-outline"
                onClick={() => p.onRepeat(b)}
              >
                ↻ Повторити
              </button>
            )}
            <button
              type="button"
              className="mq4p-btn is-outline"
              onClick={() => p.onShare(b)}
            >
              Поділитися
            </button>
          </>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger className="mq4j-more" aria-label="Ще дії">
            ⋯
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="mq4j-menu">
            {b.result !== "Pending" && (
              <DropdownMenuItem onSelect={() => p.onUnmark(b)}>
                Повернути в «Очікує»
              </DropdownMenuItem>
            )}
            {b.result === "Pending" && (
              <DropdownMenuItem onSelect={() => p.onShare(b)}>
                Поділитися
              </DropdownMenuItem>
            )}
            {sourceOf(p.username, b) && (
              <DropdownMenuItem disabled>Джерело: Telegram</DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="is-red" onSelect={() => p.onDelete(b)}>
              Видалити запис
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

/** The «Кешаут» button and the form it opens, for a pending record. */
function useCashout(
  b: Bet,
  onCashout: DetailProps["onCashout"],
  onDone?: () => void,
) {
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setOpen(false);
    setVal("");
    setErr("");
  }, [b?.id]);
  if (!b || b.result !== "Pending")
    return { open: false, button: null, form: null };
  const c = curOf(b);
  const stake = amountOf(b);
  const max = payoutOf(b);
  const v = parseReturned(val);
  const save = async () => {
    if (v == null) return setErr("Вкажіть суму, яку повернув букмекер");
    if (max > 0 && v > max + 0.01)
      return setErr(`Більше за повну виплату ${money(max, c)}`);
    setSaving(true);
    const ok = await onCashout(b, v);
    setSaving(false);
    if (ok) onDone?.();
  };
  return {
    open,
    button: open ? null : (
      <button type="button" className="mq4j-co-b" onClick={() => setOpen(true)}>
        Кешаут
      </button>
    ),
    form: open ? (
      <form
        className="mq4j-co"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label>
          <span>Скільки повернув букмекер, {c === "USD" ? "$" : "₴"}</span>
          <input
            inputMode="decimal"
            autoFocus
            value={val}
            placeholder={String(Math.round(stake * 100) / 100)}
            aria-invalid={!!err}
            onChange={(e) => {
              setVal(e.target.value);
              setErr("");
            }}
          />
        </label>
        <span className="mq4j-co-r" aria-live="polite">
          {err ? (
            <b className="is-r">{err}</b>
          ) : v != null ? (
            <>
              Результат:{" "}
              <b className={v >= stake ? "is-g" : "is-r"}>
                {money(v - stake, c, true)}
              </b>
            </>
          ) : (
            "Запис закриється з цією сумою"
          )}
        </span>
        <span className="mq4j-co-f">
          <button
            type="button"
            className="mq4p-btn is-outline"
            onClick={() => setOpen(false)}
          >
            Скасувати
          </button>
          <button type="submit" className="mq4p-btn is-green" disabled={saving}>
            Зберегти
          </button>
        </span>
      </form>
    ) : null,
  };
}

/** Phone: the bottom sheet (JournalMobileDetail). */
export function JournalDetailSheet(
  p: DetailProps & { open: boolean; onClose: () => void },
) {
  const { b } = p;
  const co = useCashout(b, p.onCashout, p.onClose);
  if (!b || !b.betType)
    return (
      <Dialog open={false}>
        <span />
      </Dialog>
    );
  const c = curOf(b);
  const pr = profitOf(b);
  const ex = isExpress(b);
  const events = ex ? parseExpressEvents(b.betType) : [];
  const trail = strategyTrail(p.all, b);
  const goal = goalOf(p.username, b.goalId);
  const src = sourceOf(p.username, b);
  const tags = splitNotes(b.notes).tags;
  const own = splitNotes(b.notes).own;
  const [t1, t2] = teamsOf(b);
  return (
    <Dialog open={p.open} onOpenChange={(o) => !o && p.onClose()}>
      <SwipeSheet
        className={`mq4p-dialog mq4t-dlg mq4j-dlg${co.open ? " is-co" : ""}`}
        onClose={p.onClose}
      >
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head is-plain">
            <span>
              <span className="mq4j-s-ttl">
                <DialogTitle>Деталі запису</DialogTitle>
                <Status b={b} solid />
              </span>
              <span className="mq4j-mut">
                {ex
                  ? `Експрес · ${events.length} ${events.length === 1 ? "подія" : "події"}`
                  : `Створено ${ddmm(createdOf(b))}, ${hhmm(createdOf(b))}`}
              </span>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              <X />
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-sr">
            {matchTitle(b)}
          </DialogDescription>
          {ex ? (
            <>
              <div className="mq4j-s-ex">
                <Logos b={b} />
                <span>
                  <b>{matchTitle(b)}</b>
                  <span className="mq4j-mut">
                    {ddmm(tsOf(b))} · загальний коефіцієнт{" "}
                    {odds2(Number(b.odds))} · {money(amountOf(b), c)}
                  </span>
                </span>
                {co.button}
              </div>
              {co.form}
              {events.map((e, i) => (
                <span key={i} className="mq4j-s-evr">
                  <EvLogos match={e.match} sel={e.selection} game={b.game} />
                  <span>
                    <b>{e.match}</b>
                    <span className="mq4j-mut">
                      {e.selection || e.betType} · {odds2(Number(e.odds))}
                    </span>
                  </span>
                </span>
              ))}
              {b.result === "Pending" && (
                <span className="mq4j-s-if">
                  <span>Якщо зайде</span>
                  <b className="is-g">
                    {money((Number(b.odds) - 1) * amountOf(b), c, true)}
                  </b>
                </span>
              )}
            </>
          ) : (
            <div className="mq4j-s-card">
              <span className="mq4j-s-h">
                <Logos b={b} />
                <span>
                  <b>
                    {t1}
                    {t2 ? ` — ${t2}` : ""}
                  </b>
                  <span className="mq4j-mut">
                    {[b.tournament, whenOf(b), b.format]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {co.button}
              </span>
              {co.form}
              <span className="mq4j-s-tiles">
                <span>
                  <span>Ринок</span>
                  <b>{marketShort(b)}</b>
                </span>
                <span>
                  <span>Коефіцієнт</span>
                  <b>{odds2(Number(b.odds))}</b>
                </span>
                <span>
                  <span>Сума</span>
                  <b>{money(amountOf(b), c)}</b>
                </span>
              </span>
              <span
                className={`mq4j-s-res${b.result === "Loss" ? " is-loss" : b.result === "Pending" ? " is-pend" : " is-win"}`}
              >
                <span>
                  <span>
                    {b.result === "Pending" ? "Якщо зайде" : "Чистий результат"}
                  </span>
                  <b>
                    {pr == null
                      ? money((Number(b.odds) - 1) * amountOf(b), c, true)
                      : money(pr, c, true)}
                  </b>
                </span>
                <span>
                  <span>Виплата</span>
                  <b>{money(payoutOf(b), c)}</b>
                </span>
              </span>
            </div>
          )}
          <div className="mq4j-s-rows">
            {trail && (
              <span>
                <span>Стратегія</span>
                <b>{trail.name}</b>
              </span>
            )}
            {goal && (
              <span>
                <span>Ціль</span>
                <b className="mq4j-s-goal">
                  {goal.name}
                  {(() => {
                    const n = ladderStepOf(goal, b);
                    const add =
                      pr != null && pr !== 0 && b.result !== "Pending"
                        ? money(pr, c, true)
                        : "";
                    if (!n && !add) return null;
                    return (
                      <small
                        className={
                          pr != null && pr > 0
                            ? "is-g"
                            : pr != null && pr < 0
                              ? "is-r"
                              : ""
                        }
                      >
                        {[n ? `крок ${n}` : "", add]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    );
                  })()}
                </b>
              </span>
            )}
            {src && (
              <span className="is-src">
                <span>Джерело</span>
                <span className="mq4j-s-src">
                  <b>{src}</b>
                  {sourceGroupOf(p.username, b) && (
                    <b className="is-name">{sourceGroupOf(p.username, b)}</b>
                  )}
                </span>
              </span>
            )}
            {tags.map((t, i) => (
              <span key={i} className="is-flag">
                <span>Позначка</span>
                <b>{(/^\[([^\]]+)\]/.exec(t) || [])[1] || t}</b>
              </span>
            ))}
            {own && (
              <span className="is-note">
                <span>Нотатка</span>
                <b>{own}</b>
              </span>
            )}
          </div>
        </div>
        <div
          className={`mq4t-dlg-foot mq4j-s-foot${b.result === "Pending" ? " is-pend" : ""}`}
        >
          {b.result === "Pending" ? (
            <>
              <button
                type="button"
                className="mq4p-btn is-green"
                disabled={!!p.busy}
                onClick={() => {
                  p.onMark(b, "Win");
                  p.onClose();
                }}
              >
                Виграш
              </button>
              <button
                type="button"
                className="mq4p-btn is-danger is-solid"
                disabled={!!p.busy}
                onClick={() => {
                  p.onMark(b, "Loss");
                  p.onClose();
                }}
              >
                Програш
              </button>
              <button
                type="button"
                className="mq4j-shr"
                aria-label="Поділитися"
                onClick={() => p.onShare(b)}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
                </svg>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="mq4p-btn is-outline mq4j-shb"
                onClick={() => p.onShare(b)}
              >
                Поділитися
              </button>
              {!ex && (
                <button
                  type="button"
                  className="mq4p-btn is-outline"
                  onClick={() => {
                    p.onClose();
                    p.onRepeat(b);
                  }}
                >
                  Повторити
                </button>
              )}
            </>
          )}
          <button
            type="button"
            className="mq4j-del"
            aria-label="Видалити запис"
            onClick={() => p.onDelete(b)}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
            </svg>
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

/** «Позначити всі» (JournalMobileMarkAll). */
export function MarkAllSheet({
  open,
  bets,
  phone,
  onClose,
  onSave,
}: {
  open: boolean;
  bets: Bet[];
  phone?: boolean;
  onClose: () => void;
  onSave: (pairs: [Bet, "Win" | "Loss"][]) => void;
}) {
  const [pick, setPick] = useState<Record<string, "Win" | "Loss">>({});
  useEffect(() => {
    if (open) setPick({});
  }, [open]);
  const chosen = bets.filter((b) => pick[keyOf(b)]);
  const val = (b: Bet) =>
    pick[keyOf(b)] === "Win"
      ? (Number(b.odds) - 1) * amountOf(b)
      : pick[keyOf(b)] === "Loss"
        ? -amountOf(b)
        : null;
  const totals = chosen.reduce<Record<string, number>>((s, b) => {
    s[curOf(b)] = (s[curOf(b)] ?? 0) + (val(b) ?? 0);
    return s;
  }, {});
  const totalTxt = chosen.length
    ? Object.entries(totals)
        .map(([c, v]) => money(v, c as "UAH" | "USD", true))
        .join(" · ")
    : "—";
  const neg = Object.values(totals).some((v) => v < 0);
  const toggle = (k: string, r: "Win" | "Loss") =>
    setPick((x) => {
      const n = { ...x };
      if (n[k] === r) delete n[k];
      else n[k] = r;
      return n;
    });
  const seg = (b: Bet) => {
    const k = keyOf(b);
    return (
      <span
        className="mq4j-ma-seg"
        role="radiogroup"
        aria-label={matchTitle(b)}
      >
        {(["Win", "Loss"] as const).map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={pick[k] === r}
            className={r === "Win" ? "is-win" : "is-loss"}
            onClick={() => toggle(k, r)}
          >
            {r === "Win" ? "Виграш" : "Програш"}
          </button>
        ))}
      </span>
    );
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet
        className={`mq4p-dialog mq4t-dlg mq4j-dlg${phone ? " is-narrow" : " mq4j-madlg"}`}
        onClose={onClose}
      >
        <div className="mq4t-dlg-body">
          <div className={`mq4t-dlg-head${phone ? " is-plain" : ""}`}>
            {!phone && (
              <span className="mq4j-ma-n" aria-hidden="true">
                {bets.length}
              </span>
            )}
            <span>
              {!phone && (
                <span className="mq4t-lab is-xs">Очікують результату</span>
              )}
              <DialogTitle>
                {phone ? "Позначити всі" : "Позначити результати"}
              </DialogTitle>
              {phone && (
                <span className="mq4j-mut">
                  {bets.length} {recW(bets.length)} очікують результату ·
                  незаповнені лишаться очікувати
                </span>
              )}
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              <X />
            </DialogClose>
          </div>
          <DialogDescription className={phone ? "mq4t-sr" : "mq4j-mut"}>
            Оберіть результат для завершених матчів. Ті, що ще не зіграні, можна
            лишити — вони залишаться в очікуванні.
          </DialogDescription>
          <div className="mq4j-ma">
            {bets.map((b) => {
              const k = keyOf(b);
              const v = val(b);
              return phone ? (
                <div key={k} className="mq4j-ma-r">
                  <span className="mq4j-ma-h">
                    <Logos b={b} />
                    <span>
                      <b>{matchTitle(b)}</b>
                      <span className="mq4j-mut">
                        {pickOf(b)} · {money(amountOf(b), curOf(b))} ×{" "}
                        {odds2(Number(b.odds))}
                      </span>
                    </span>
                  </span>
                  {seg(b)}
                </div>
              ) : (
                <div key={k} className="mq4j-ma-w">
                  <Logos b={b} />
                  <span className="mq4j-ma-t">
                    <b>{matchTitle(b)}</b>
                    <span className="mq4j-mut">
                      {pickOf(b)} · {whenOf(b)}
                    </span>
                  </span>
                  <span className="mq4j-mut">
                    {money(amountOf(b), curOf(b))} × {odds2(Number(b.odds))}
                  </span>
                  {seg(b)}
                  <b
                    className={`mq4j-ma-v${v == null ? "" : v < 0 ? " is-r" : " is-g"}`}
                  >
                    {v == null ? "—" : money(v, curOf(b), true)}
                  </b>
                </div>
              );
            })}
          </div>
          {phone && (
            <span className="mq4j-ma-sum">
              <span>
                Позначено <b>{chosen.length}</b> з {bets.length} · підсумок
              </span>
              <b className={neg ? "is-r" : "is-g"}>{totalTxt}</b>
            </span>
          )}
        </div>
        <div className={`mq4t-dlg-foot${phone ? " is-split" : ""}`}>
          {!phone && (
            <span className="mq4j-mut">
              Позначено {chosen.length} з {bets.length} · разом{" "}
              <b className={neg ? "is-r" : "is-g"}>{totalTxt}</b>
            </span>
          )}
          <DialogClose className="mq4p-btn is-outline">Скасувати</DialogClose>
          <button
            type="button"
            className="mq4p-btn is-green"
            disabled={!chosen.length}
            onClick={() => onSave(chosen.map((b) => [b, pick[keyOf(b)]]))}
          >
            {!chosen.length
              ? "Оберіть результат"
              : phone
                ? `Зберегти · ${chosen.length}`
                : `Зберегти ${chosen.length} ${chosen.length === 1 ? "результат" : chosen.length < 5 ? "результати" : "результатів"}`}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

/** «Видалити запис?» (JournalStates · 06). */
export function JournalDeleteDialog({
  b,
  onClose,
  onConfirm,
}: {
  b: Bet | null;
  onClose: () => void;
  onConfirm: (b: Bet) => void;
}) {
  return (
    <Dialog open={!!b} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet
        className="mq4p-dialog mq4t-dlg mq4j-dlg is-narrow"
        onClose={onClose}
      >
        {b && (
          <>
            <div className="mq4t-dlg-body">
              <div className="mq4t-dlg-head">
                <span className="mq4t-dlg-ico is-red" aria-hidden="true">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
                  </svg>
                </span>
                <span>
                  <span className="mq4j-red-cap">Дію неможливо скасувати</span>
                  <DialogTitle>Видалити запис?</DialogTitle>
                </span>
              </div>
              <span className="mq4j-del-r">
                <Logos b={b} />
                <span>
                  <b>{matchTitle(b)}</b>
                  <span className="mq4j-mut">
                    {money(amountOf(b), curOf(b))} × {odds2(Number(b.odds))} ·{" "}
                    {b.result === "Win"
                      ? "Виграш"
                      : b.result === "Loss"
                        ? "Програш"
                        : "Очікує"}{" "}
                    · {ddmm(tsOf(b))}
                  </span>
                </span>
              </span>
              <DialogDescription className="mq4j-mut is-lh">
                Запис зникне з журналу, аналітики, прогресу цілі й статистики
                стратегії.
              </DialogDescription>
            </div>
            <div className="mq4t-dlg-foot">
              <DialogClose className="mq4p-btn is-outline">
                Скасувати
              </DialogClose>
              <button
                type="button"
                className="mq4p-btn is-danger is-solid"
                onClick={() => onConfirm(b)}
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
