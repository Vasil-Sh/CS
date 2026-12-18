// «Додати запис» v4: «Додатково» selectors (ціль, стратегія, джерело, впевненість)
// and the «Усі ринки» window.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import type { Bet } from "@/types/betting";
import type { CS2Strategy } from "@/types/strategy";
import type { Goal as FullGoal } from "@/hooks/useGoals";
import { cardVm } from "@/components/goals/v4/goalsModel";
import {
  activeRuleCount,
  checkRecord,
  rulesOf,
} from "@/components/strategy/strategyView";
import {
  initials as tgInitials,
  toneOf,
  type TgGroup,
  type Trust,
} from "@/components/telegram/v4/tgModel";
import { getGroupedBetTypeOptions } from "@/lib/utils/betTypeOptions";
import {
  confOfLevel,
  levelOfConf,
  o2,
  pct,
  pickText,
  shortTeam,
} from "./addV4Model";
import { Logo } from "./AddV4Parts";

/* ── a dark popover on the web, a bottom sheet on the phone ── */
export function Pop({
  open,
  phone,
  title,
  onClose,
  children,
  foot,
  wide,
}: {
  open: boolean;
  phone: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  foot?: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open || phone) return;
    const down = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const t = window.setTimeout(
      () => document.addEventListener("mousedown", down),
      0,
    );
    document.addEventListener("keydown", key);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, phone, onClose]);
  if (phone)
    return (
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <SwipeSheet
          className="mq4p-dialog mq4t-dlg mq4ad-sheet"
          onClose={onClose}
        >
          <div className="mq4t-dlg-body">
            <div className="mq4t-dlg-head is-plain">
              <DialogTitle>{title}</DialogTitle>
              <DialogClose className="mq4p-round" aria-label="Закрити">
                ✕
              </DialogClose>
            </div>
            <DialogDescription className="mq4t-sr">{title}</DialogDescription>
            {children}
          </div>
          {foot && <div className="mq4t-dlg-foot">{foot}</div>}
        </SwipeSheet>
      </Dialog>
    );
  if (!open) return null;
  return (
    <div
      ref={ref}
      className={`mq4ad-pop${wide ? " is-wide" : ""}`}
      role="dialog"
      aria-label={title}
    >
      <span className="mq4ad-pop-h">
        <b>{title}</b>
        <span>Esc — закрити</span>
      </span>
      <div className="mq4ad-pop-b">{children}</div>
      {foot && <div className="mq4ad-pop-f">{foot}</div>}
    </div>
  );
}

const Radio = ({ on }: { on: boolean }) => (
  <i className={`mq4ad-radio${on ? " is-on" : ""}`} aria-hidden="true" />
);

/* ── Ціль ── */
export function GoalList({
  goals,
  bets,
  value,
  profit,
  onPick,
}: {
  goals: FullGoal[];
  bets: Bet[];
  value: string;
  profit: number;
  onPick: (id: string) => void;
}) {
  return (
    <>
      {goals.map((g) => {
        const vm = cardVm(g, bets, 0);
        const add =
          g.type === "amount" && g.targetAmount && profit > 0
            ? ` · виграш додасть +${pct((profit / g.targetAmount) * 100)}`
            : "";
        return (
          <button
            key={g.id}
            type="button"
            className="mq4ad-opt"
            aria-pressed={value === g.id}
            onClick={() => onPick(g.id)}
          >
            <span
              className="mq4ad-ring"
              style={{ ["--p" as string]: Math.min(1, vm.ring.p) }}
            >
              {Math.round(Math.min(1, vm.ring.p) * 100)}
            </span>
            <span className="mq4ad-opt-t">
              <b>{g.name}</b>
              <span>
                {vm.val} {vm.of}
                {add}
              </span>
            </span>
            <Radio on={value === g.id} />
          </button>
        );
      })}
      <button
        type="button"
        className="mq4ad-opt"
        aria-pressed={!value}
        onClick={() => onPick("")}
      >
        <span className="mq4ad-ring is-none" />
        <span className="mq4ad-opt-t">
          <b>Без цілі</b>
          <span>запис не впливатиме на прогрес жодної цілі</span>
        </span>
        <Radio on={!value} />
      </button>
    </>
  );
}

/* ── Стратегія ── */
export function strategyFit(
  s: CS2Strategy,
  x: { odds: number[]; format: string; express: boolean; events: number },
) {
  const r = rulesOf(s);
  const n = activeRuleCount(r);
  const bad = checkRecord(r, {
    kind: x.express ? "Експрес" : "Ординар",
    odds: x.odds,
    format: x.format || undefined,
    events: x.express ? x.events : undefined,
  });
  const failed = new Set(
    bad.map((c) =>
      c === "oddsLow" || c === "oddsHigh"
        ? "odds"
        : c === "events"
          ? "type"
          : c,
    ),
  ).size;
  return { n, ok: Math.max(0, n - failed), bad };
}
export function StrategyList({
  list,
  value,
  input,
  onPick,
}: {
  list: CS2Strategy[];
  value: string;
  input: { odds: number[]; format: string; express: boolean; events: number };
  onPick: (name: string) => void;
}) {
  return (
    <>
      {list.map((s) => {
        const r = rulesOf(s);
        const f = strategyFit(s, input);
        const sub = [
          r.odds
            ? `Коеф. ${r.odds.min != null ? o2(r.odds.min) : "…"}–${r.odds.max != null ? o2(r.odds.max) : "…"}`
            : "",
          r.formats?.list.join(", ") || "",
          r.types?.list.join(", ") || "",
          r.limit ? `ліміт ${r.limit.perDay}/день` : "",
        ]
          .filter(Boolean)
          .join(" · ");
        const tone =
          f.n === 0 || f.ok === f.n ? "ok" : f.ok === 0 ? "bad" : "warn";
        return (
          <button
            key={s.id || s.name}
            type="button"
            className="mq4ad-opt"
            aria-pressed={value === s.name}
            onClick={() => onPick(s.name)}
          >
            <span className="mq4ad-sico" aria-hidden="true" />
            <span className="mq4ad-opt-t">
              <b>{s.name}</b>
              <span>{sub || "без жорстких правил"}</span>
              {f.n > 0 && (
                <span className="mq4ad-bars">
                  {Array.from({ length: f.n }, (_, i) => (
                    <i key={i} className={i < f.ok ? "is-ok" : "is-bad"} />
                  ))}
                </span>
              )}
            </span>
            <span className={`mq4ad-fit is-${tone}`}>
              {f.n === 0
                ? "Без правил"
                : tone === "ok"
                  ? `Підходить ${f.ok}/${f.n}`
                  : tone === "bad"
                    ? "Не підходить"
                    : `Частково ${f.ok}/${f.n}`}
            </span>
          </button>
        );
      })}
      <button
        type="button"
        className="mq4ad-opt"
        aria-pressed={!value}
        onClick={() => onPick("")}
      >
        <span className="mq4ad-ring is-none" />
        <span className="mq4ad-opt-t">
          <b>Без стратегії</b>
          <span>запис не рахується в ліміт і дисципліну</span>
        </span>
        <Radio on={!value} />
      </button>
    </>
  );
}

/* ── Джерело ── */
export interface SourceRow {
  key: string;
  g: TgGroup;
  trust?: Trust;
  mine: { n: number; roi: number | null };
}
const TRUST_CHIP: Record<Trust, [string, string]> = {
  trust: ["Довіряю", "ok"],
  careful: ["Обережно", "warn"],
  skip: ["Не беру", "bad"],
};
export function SourceList({
  rows,
  value,
  own,
  onPick,
}: {
  rows: SourceRow[];
  value: string;
  own: { n: number; roi: number | null };
  onPick: (k: string) => void;
}) {
  const [q, setQ] = useState("");
  const list = rows.filter((r) =>
    r.g.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <>
      {rows.length > 3 && (
        <input
          className="mq4ad-psearch"
          placeholder="Пошук каналу або групи"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      )}
      {rows.length > 0 && (
        <span className="mq4ad-pcap">Telegram · ваші групи</span>
      )}
      {list.map((r) => (
        <button
          key={r.key}
          type="button"
          className="mq4ad-opt"
          aria-pressed={value === r.key}
          onClick={() => onPick(r.key)}
        >
          <span className="mq4ad-tg" style={{ background: toneOf(r.g.name) }}>
            {tgInitials(r.g.name)}
          </span>
          <span className="mq4ad-opt-t">
            <b>{r.g.name}</b>
            <span>
              {r.mine.n
                ? `ви взяли ${r.mine.n}${r.mine.roi != null ? ` · ваш ROI ${r.mine.roi > 0 ? "+" : ""}${Math.round(r.mine.roi)}%` : ""}`
                : "ще без ваших записів"}
            </span>
          </span>
          {r.trust ? (
            <span className={`mq4ad-fit is-${TRUST_CHIP[r.trust][1]}`}>
              {TRUST_CHIP[r.trust][0]}
            </span>
          ) : (
            <Radio on={value === r.key} />
          )}
        </button>
      ))}
      <span className="mq4ad-psep" />
      <button
        type="button"
        className="mq4ad-opt"
        aria-pressed={value === "own"}
        onClick={() => onPick("own")}
      >
        <span className="mq4ad-ring is-own" />
        <span className="mq4ad-opt-t">
          <b>Власний аналіз</b>
          <span>
            {own.n
              ? `ваші ${own.n} записи${own.roi != null ? ` · ROI ${own.roi > 0 ? "+" : ""}${Math.round(own.roi)}%` : ""}`
              : "прогноз без каналу"}
          </span>
        </span>
        <Radio on={value === "own"} />
      </button>
      <button
        type="button"
        className="mq4ad-opt"
        aria-pressed={!value}
        onClick={() => onPick("")}
      >
        <span className="mq4ad-ring is-none" />
        <span className="mq4ad-opt-t">
          <b>Без джерела</b>
          <span>не потрапить у порівняння каналів</span>
        </span>
        <Radio on={!value} />
      </button>
    </>
  );
}

/* ── Впевненість ── */
export function ConfidencePick({
  value,
  odds,
  bets,
  onPick,
}: {
  value: string;
  odds: number;
  bets: Bet[];
  onPick: (conf: string) => void;
}) {
  const lvl = levelOfConf(value);
  const p = lvl ? confOfLevel(lvl) : 0;
  const market = odds > 1 ? 100 / odds : 0;
  const ev = p && odds > 1 ? (p / 100) * odds - 1 : null;
  const hint = useMemo(() => {
    const settled = bets.filter(
      (b) =>
        (b.result === "Win" || b.result === "Loss") &&
        typeof b.winProbability === "number",
    );
    const hi = settled.filter((b) => (b.winProbability || 0) >= confOfLevel(7));
    const mid = settled.filter(
      (b) =>
        (b.winProbability || 0) >= confOfLevel(5) &&
        (b.winProbability || 0) < confOfLevel(7),
    );
    if (hi.length < 3) return null;
    const wr = (l: Bet[]) =>
      Math.round((l.filter((b) => b.result === "Win").length / l.length) * 100);
    return { hi: wr(hi), n: hi.length, mid: mid.length >= 3 ? wr(mid) : null };
  }, [bets]);
  return (
    <div className="mq4ad-conf">
      <span className="mq4ad-conf-g" role="radiogroup" aria-label="Впевненість">
        {Array.from({ length: 10 }, (_, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={lvl === i + 1}
            onClick={() => onPick(String(confOfLevel(i + 1)))}
          >
            {i + 1}
          </button>
        ))}
      </span>
      <span className="mq4ad-conf-l">
        <span>Навмання</span>
        <span>Майже впевнений</span>
      </span>
      <span className="mq4ad-conf-t">
        <span>
          <span>Ваша оцінка</span>
          <b>{p ? `≈ ${p}%` : "—"}</b>
        </span>
        <span>
          <span>Ринок{odds > 1 ? ` · ${o2(odds)}` : ""}</span>
          <b>{market ? `${Math.round(market)}%` : "—"}</b>
        </span>
        <span className={ev != null ? (ev >= 0 ? "is-ok" : "is-bad") : ""}>
          <span>EV</span>
          <b>
            {ev != null
              ? `${ev >= 0 ? "+" : "−"}${Math.abs(Math.round(ev * 100))}%`
              : "—"}
          </b>
        </span>
      </span>
      {hint && (
        <p className="mq4ad-conf-h">
          Коли ви ставите 7+, вінрейт <b>{hint.hi}%</b> ({hint.n} записів).
          {hint.mid != null && ` На 5–6 — лише ${hint.mid}%.`}
        </p>
      )}
    </div>
  );
}

/* ── «Усі ринки» ── */
type Tab = "main" | number;
const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

export function MarketsDialog({
  open,
  phone,
  team1,
  team2,
  game,
  format,
  odds1,
  odds2,
  title,
  value,
  selection,
  onClose,
  onPick,
}: {
  open: boolean;
  phone: boolean;
  team1: string;
  team2: string;
  game: string;
  format: string;
  odds1: number | null;
  odds2: number | null;
  title: string;
  value: string;
  selection: string;
  onClose: () => void;
  onPick: (betType: string, selection: string) => void;
}) {
  const maps =
    format === "BO1"
      ? 0
      : game === "Dota2"
        ? Number(format.replace(/\D/g, "")) || 3
        : getGroupedBetTypeOptions(format).maps.length;
  // Dota has no rounds: its maps use the simple grid everywhere
  const grid = phone || game === "Dota2";
  const [tab, setTab] = useState<Tab>("main");
  const [bt, setBt] = useState(value);
  const [sel, setSel] = useState(selection || team1);
  const [side, setSide] = useState<1 | 2>(1);
  const [over, setOver] = useState(true);
  useEffect(() => {
    if (!open) return;
    setBt(value);
    setSel(selection || team1);
    const m = value.match(/^Map(\d)_/);
    setTab(m ? Number(m[1]) : "main");
  }, [open, value, selection, team1]);
  const s1 = shortTeam(team1);
  const s2 = shortTeam(team2);
  const chip = (v: string, label: ReactNode, s: string, o?: number | null) => (
    <button
      key={v + s}
      type="button"
      className="mq4ad-mchip"
      aria-pressed={bt === v && sel === s}
      onClick={() => {
        setBt(v);
        setSel(s);
      }}
    >
      {label}
      {o ? <em>{o2(o)}</em> : null}
    </button>
  );
  const teamTile = (v: string, t: string, o: number | null, i: 1 | 2) => (
    <button
      key={v + i}
      type="button"
      className="mq4ad-mteam"
      aria-pressed={bt === v && sel === t}
      onClick={() => {
        setBt(v);
        setSel(t);
      }}
    >
      <Logo name={t} game={game} size={30} />
      <span>
        <b>{t}</b>
        <span>{o ? o2(o) : "перемагає"}</span>
      </span>
    </button>
  );
  const group = (k: string, name: string, body: ReactNode, note?: string) => {
    const on = body && bt && k && bt.startsWith(k);
    return (
      <section className={`mq4ad-mgrp${on ? " is-on" : ""}`}>
        <span className="mq4ad-mgrp-h">
          <b>{name}</b>
          {note && <span>{note}</span>}
        </span>
        {body}
      </section>
    );
  };
  const main =
    game === "Dota2" ? (
      <>
        {group(
          "Match",
          "Переможець",
          <span className="mq4ad-mteams">
            {teamTile("Match Winner", team1, odds1, 1)}
            {teamTile("Match Winner", team2, odds2, 2)}
          </span>,
        )}
        {group(
          "Handicap",
          "Фора на карти",
          <span className="mq4ad-mchips">
            {[
              [team1, s1],
              [team2, s2],
            ].flatMap(([t, sn]) =>
              ["-1.5", "+1.5"].map((l) =>
                chip(`Handicap ${l}`, `${sn} ${l.replace("-", "−")}`, t),
              ),
            )}
          </span>,
        )}
        {group(
          "",
          "Події",
          <span className="mq4ad-mchips">
            {chip("First Blood", "Перша кров", sel)}
            {chip("Roshan", "Рошан першим", sel)}
            {chip("Total Kills", "Тотал вбивств", sel)}
          </span>,
          "за командою вище",
        )}
      </>
    ) : (
      <>
        {group(
          "Match",
          "Переможець матчу",
          <span className="mq4ad-mteams">
            {teamTile("Match Winner", team1, odds1, 1)}
            {teamTile("Match Winner", team2, odds2, 2)}
          </span>,
        )}
        {format !== "BO1" &&
          group(
            "Total Maps",
            "Тотал карт",
            <span className="mq4ad-mchips">
              {chip("Total Maps Under 2.5", "Менше 2.5", sel)}
              {chip("Total Maps Over 2.5", "Більше 2.5", sel)}
            </span>,
            format === "BO3" ? "BO3: 2 або 3 карти" : undefined,
          )}
        {format !== "BO1" &&
          group(
            "Handicap",
            "Фора на карти",
            <span className="mq4ad-mchips">
              {[
                [team1, s1],
                [team2, s2],
              ].flatMap(([t, sn]) =>
                ["-1.5", "+1.5"].map((l) =>
                  chip(`Handicap ${l}`, `${sn} ${l.replace("-", "−")}`, t),
                ),
              )}
            </span>,
            bt === "Handicap -1.5" ? `${shortTeam(sel)} виграє 2:0` : undefined,
          )}
      </>
    );
  const mapTab = (n: number) => {
    const p = `Map${n}_`;
    const hcLines = [
      "-2.5",
      "-3.5",
      "-4.5",
      "-5.5",
      "+2.5",
      "+3.5",
      "+4.5",
      "+5.5",
    ];
    const totLines = ["19.5", "20.5", "21.5", "22.5", "23.5"];
    const noOT = bt === `${p}MapW_NoOT`;
    return (
      <>
        {group(
          `${p}MapW`,
          `Переможець карти ${n}`,
          <>
            <span className="mq4ad-mteams">
              {teamTile(
                noOT ? `${p}MapW_NoOT` : `${p}MapWinner`,
                team1,
                null,
                1,
              )}
              {teamTile(
                noOT ? `${p}MapW_NoOT` : `${p}MapWinner`,
                team2,
                null,
                2,
              )}
            </span>
            <label className="mq4ad-mot">
              <input
                type="checkbox"
                checked={noOT}
                onChange={(e) => {
                  setBt(e.target.checked ? `${p}MapW_NoOT` : `${p}MapWinner`);
                }}
              />
              <span>
                <b>Без овертайму</b>
                <span>Програш, якщо карта йде в ОТ</span>
              </span>
            </label>
          </>,
        )}
        {group(
          `${p}HC`,
          "Фора раундів",
          <>
            <span className="mq4ad-mseg">
              {[1, 2].map((i) => (
                <button
                  key={i}
                  type="button"
                  aria-pressed={side === i}
                  onClick={() => setSide(i as 1 | 2)}
                >
                  {i === 1 ? s1 : s2}
                </button>
              ))}
            </span>
            <span className="mq4ad-mchips">
              {hcLines.map((l) =>
                chip(
                  `${p}HC_T${side}${l}`,
                  l.replace("-", "−"),
                  side === 1 ? team1 : team2,
                ),
              )}
            </span>
          </>,
        )}
        {group(
          `${p}TOT`,
          "Тотал раундів",
          <>
            <span className="mq4ad-mseg">
              {[false, true].map((o) => (
                <button
                  key={String(o)}
                  type="button"
                  aria-pressed={over === o}
                  onClick={() => setOver(o)}
                >
                  {o ? "Більше" : "Менше"}
                </button>
              ))}
            </span>
            <span className="mq4ad-mchips">
              {totLines.map((l) =>
                chip(`${p}TOT_${over ? "O" : "U"}${l}`, l, sel),
              )}
            </span>
          </>,
          "26+ раундів = ОТ",
        )}
        {n === 3 && format === "BO3" && (
          <p className="mq4ad-mnote">
            Карта 3 грається лише за рахунку 1:1 — якщо ні, запис повернеться.
          </p>
        )}
      </>
    );
  };
  const tabs = (
    <span className="mq4ad-mtabs" role="tablist">
      {(
        ["main", ...Array.from({ length: maps }, (_, i) => i + 1)] as Tab[]
      ).map((t) => (
        <button
          key={String(t)}
          type="button"
          role="tab"
          aria-selected={tab === t}
          onClick={(e) => {
            setTab(t);
            e.currentTarget.scrollIntoView?.({
              inline: "center",
              block: "nearest",
              behavior: "smooth",
            });
          }}
        >
          {t === "main" ? "Основне" : `Карта ${t}`}
        </button>
      ))}
    </span>
  );
  /* phone: groups of two-column buttons, like the design */
  type Opt = { v: string; l: string; s: string; o?: number | null };
  const phoneGroups = (): { t: string; opts: Opt[] }[] => {
    const lb = (x: string) => x.replace("-", "−");
    if (tab === "main") {
      const g: { t: string; opts: Opt[] }[] = [
        {
          t: game === "Dota2" ? "Переможець" : "Переможець матчу",
          opts: [
            { v: "Match Winner", l: s1, s: team1, o: odds1 },
            { v: "Match Winner", l: s2, s: team2, o: odds2 },
          ],
        },
      ];
      if (format !== "BO1")
        g.push({
          t: "Фора карт",
          opts: [
            { v: "Handicap -1.5", l: `${s1} ${lb("-1.5")}`, s: team1 },
            { v: "Handicap +1.5", l: `${s2} +1.5`, s: team2 },
            { v: "Handicap +1.5", l: `${s1} +1.5`, s: team1 },
            { v: "Handicap -1.5", l: `${s2} ${lb("-1.5")}`, s: team2 },
          ],
        });
      if (format === "BO3" || (format !== "BO1" && game !== "Dota2"))
        g.push({
          t: "Тотал карт",
          opts: [
            { v: "Total Maps Under 2.5", l: "Менше 2.5", s: sel || team1 },
            { v: "Total Maps Over 2.5", l: "Більше 2.5", s: sel || team1 },
          ],
        });
      return g;
    }
    const p = `Map${tab}_`;
    if (game === "Dota2")
      return [
        {
          t: `Переможець карти ${tab}`,
          opts: [
            { v: `${p}MapWinner`, l: s1, s: team1 },
            { v: `${p}MapWinner`, l: s2, s: team2 },
          ],
        },
        {
          t: "Перша кров",
          opts: [
            { v: `${p}First Blood`, l: s1, s: team1 },
            { v: `${p}First Blood`, l: s2, s: team2 },
          ],
        },
        {
          t: "Перший Рошан",
          opts: [
            { v: `${p}Roshan`, l: s1, s: team1 },
            { v: `${p}Roshan`, l: s2, s: team2 },
          ],
        },
      ];
    return [
      {
        t: `Переможець карти ${tab}`,
        opts: [
          { v: `${p}MapWinner`, l: s1, s: team1 },
          { v: `${p}MapWinner`, l: s2, s: team2 },
        ],
      },
      {
        t: "Без овертайму",
        opts: [
          { v: `${p}MapW_NoOT`, l: s1, s: team1 },
          { v: `${p}MapW_NoOT`, l: s2, s: team2 },
        ],
      },
      {
        t: "Фора раундів",
        opts: [
          { v: `${p}HC_T1-3.5`, l: `${s1} ${lb("-3.5")}`, s: team1 },
          { v: `${p}HC_T2+3.5`, l: `${s2} +3.5`, s: team2 },
          { v: `${p}HC_T1+3.5`, l: `${s1} +3.5`, s: team1 },
          { v: `${p}HC_T2-3.5`, l: `${s2} ${lb("-3.5")}`, s: team2 },
        ],
      },
      {
        t: "Тотал раундів 21.5",
        opts: [
          { v: `${p}TOT_U21.5`, l: "Менше", s: sel || team1 },
          { v: `${p}TOT_O21.5`, l: "Більше", s: sel || team1 },
        ],
      },
    ];
  };
  const phoneBody = (
    <>
      {phoneGroups().map((g) => (
        <section key={g.t} className="mq4ad-mg">
          <b>{g.t}</b>
          <span className="mq4ad-mg-o">
            {g.opts.map((o) => (
              <button
                key={o.v + o.s + o.l}
                type="button"
                aria-pressed={bt === o.v && sameName(sel, o.s)}
                onClick={() => {
                  setBt(o.v);
                  setSel(o.s);
                }}
              >
                <span>{o.l}</span>
                <span>{o.o ? o2(o.o) : ""}</span>
              </button>
            ))}
          </span>
        </section>
      ))}
    </>
  );
  const txt = bt ? pickText(bt, sel, format) : "";
  const foot = (
    <>
      {!grid && (
        <span className="mq4ad-mpick">
          <span>Прогноз</span>
          <b>{txt || "Оберіть ринок"}</b>
        </span>
      )}
      <button type="button" className="mq4p-btn is-outline" onClick={onClose}>
        Скасувати
      </button>
      <button
        type="button"
        className="mq4p-btn is-green"
        disabled={!bt}
        onClick={() => {
          onPick(bt, sel || team1);
          onClose();
        }}
      >
        Обрати
      </button>
    </>
  );
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg mq4ad-mdlg" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head is-plain">
            <span>
              <span className="mq4t-lab is-xs">{title}</span>
              <DialogTitle>Усі ринки</DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              ✕
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-sr">
            Оберіть ринок для прогнозу
          </DialogDescription>
          {maps > 0 && tabs}
          {grid ? phoneBody : tab === "main" ? main : mapTab(tab)}
          {grid && (
            <span className="mq4ad-mg-p">
              <span>Прогноз</span>
              <b>{txt || "Оберіть ринок"}</b>
            </span>
          )}
        </div>
        <div className={`mq4t-dlg-foot mq4ad-mfoot${grid ? " is-ph" : ""}`}>
          {foot}
        </div>
      </SwipeSheet>
    </Dialog>
  );
}
