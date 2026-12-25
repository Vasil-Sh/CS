import { Sums } from "@/components/shell/Sums";
import { inkOf } from "./RiskV4Parts";
import { GameMark, GameTag } from "./GameTag";
// Ризиковані команди v4 (макети RtDark / RtTable / RtEmpty / RtMobile / RtMobileEmpty).
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useRiskV4, type Attention, type TeamView } from "./useRiskV4";
import {
  FALLBACK,
  LEVEL,
  betWord,
  condText,
  dayMonth,
  gameKey,
  gameLabel,
  statusLine,
  teamWord,
  words,
  type Level,
  type RiskStatus,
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
import {
  DeleteTeamDialog,
  EffectSheet,
  ExportDialog,
  ImportDialog,
  MoveSheet,
  StatusDeleteDialog,
  StatusEditDialog,
  StatusesDialog,
  TeamFormDialog,
  TeamSheet,
  type TeamFormState,
} from "./RiskV4Dialogs";
import "@/components/profile/v4/ProfileV4.css";
import "@/components/telegram/v4/TelegramV4.css";
import "./RiskV4.css";

const PHONE = "(max-width: 640px)";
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

type Game = "all" | "cs2" | "dota2";
type Sort = "status" | "name" | "bets" | "wins" | "profit" | "changed";

export const matchWhen = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hm = d.toLocaleTimeString("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const day = (x: Date) => x.toDateString();
  const now = new Date();
  if (day(d) === day(now)) return `сьогодні ${hm}`;
  if (day(d) === day(new Date(Date.now() + 86_400_000))) return `завтра ${hm}`;
  return `${dayMonth(iso)} ${hm}`;
};

const GROUP: {
  key: "block" | "warn" | "good";
  levels: Level[];
  label: string;
  d: string;
  c: string;
}[] = [
  {
    key: "block",
    levels: ["block"],
    label: "Блокують ставку",
    d: "запис лише з підтвердженням",
    c: "#ff6a4d",
  },
  {
    key: "warn",
    levels: ["warn", "remind"],
    label: "Попереджають",
    d: "жовта плашка або нагадування",
    c: "#f3d58a",
  },
  {
    key: "good",
    levels: ["good"],
    label: "Довіряєте",
    d: "без попереджень",
    c: "#3ddc84",
  },
];

const NAMES_N = 6;

export default function RiskV4() {
  const vm = useRiskV4();
  const phone = useIsPhone();
  const navigate = useNavigate();
  const [game, setGame] = useState<Game>("all");
  const [q, setQ] = useState("");
  const [tag, setTag] = useState<string>("all");
  const [problems, setProblems] = useState(false);
  const [view, setView] = useState<"map" | "table">("map");
  const [sort, setSort] = useState<{ by: Sort; dir: 1 | -1 }>({
    by: "profit",
    dir: -1,
  });
  const [form, setForm] = useState<TeamFormState | null>(null);
  const [teamKey, setTeamKey] = useState<string | null>(null);
  const [moveKey, setMoveKey] = useState<string | null>(null);
  const [delKey, setDelKey] = useState<string | null>(null);
  const [mgr, setMgr] = useState(false);
  const [statusEdit, setStatusEdit] = useState<{
    name: string | null;
    after?: string;
  } | null>(null);
  const [statusDel, setStatusDel] = useState<string | null>(null);
  const [effect, setEffect] = useState(false);
  const [imp, setImp] = useState(false);
  const [exp, setExp] = useState(false);
  const [attIdx, setAttIdx] = useState(0);
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const byKey = useMemo(
    () => new Map(vm.views.map((v) => [v.key, v])),
    [vm.views],
  );
  const problemKeys = useMemo(
    () => new Set(vm.attention.map((a) => a.view.key)),
    [vm.attention],
  );

  const counts = {
    all: vm.views.length,
    cs2: vm.views.filter((v) => gameKey(v.team.game) === "cs2").length,
    dota2: vm.views.filter((v) => gameKey(v.team.game) === "dota2").length,
  };
  const inGame = vm.views.filter(
    (v) => game === "all" || gameKey(v.team.game) === game,
  );
  const tagCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of inGame)
      for (const t of v.team.tags || []) m.set(t, (m.get(t) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [inGame]);
  const tempN = inGame.filter((v) => v.team.until).length;
  const needle = q.trim().toLowerCase();
  const list = inGame.filter(
    (v) =>
      (!problems || problemKeys.has(v.key)) &&
      (tag === "all" ||
        (tag === "temp"
          ? !!v.team.until
          : (v.team.tags || []).includes(tag))) &&
      (!needle ||
        v.team.name.toLowerCase().includes(needle) ||
        (v.team.notes || "").toLowerCase().includes(needle)),
  );
  const filtered = list.length !== inGame.length;
  const lanes = vm.statuses.map((s) => ({
    s,
    items: list
      .filter((v) => v.status.name === s.name)
      .sort((a, b) => a.team.name.localeCompare(b.team.name)),
  }));

  // Summary
  const groups = GROUP.map((g) => {
    const subs = vm.statuses
      .filter((s) => g.levels.includes(s.level))
      .map((s) => ({
        s,
        n: vm.views.filter((v) => v.status.name === s.name).length,
      }));
    return { ...g, subs, n: subs.reduce((x, y) => x + y.n, 0) };
  });
  const blockV = vm.views.filter((v) => v.status.level === "block");
  const goodV = vm.views.filter((v) => v.status.level === "good");
  const sumBad = blockV.reduce((s, v) => s + v.stats.onProfit, 0);
  const badOn = blockV.flatMap((v) => v.stats.on);
  const badAfter = blockV.reduce((s, v) => s + v.stats.afterOn, 0);
  const goodOn = goodV.flatMap((v) =>
    v.stats.on.filter((b) => b.result !== "Pending"),
  );
  const goodWins = goodOn.filter((b) => b.result === "Win").length;
  const withBets = vm.views.filter((v) =>
    v.stats.on.some((b) => b.result !== "Pending"),
  );
  const confirmed = withBets.filter((v) =>
    v.status.level === "good" ? v.stats.onProfit > 0 : v.stats.onProfit <= 0,
  ).length;
  const violations = vm.views.filter((v) => v.violation).length;
  const customN = vm.statuses.filter((s) => s.custom).length;

  // Effect rows
  const effectRows = vm.statuses.map((s) => {
    const vs = vm.views.filter((v) => v.status.name === s.name);
    const bets = vs.flatMap((v) =>
      v.stats.on.filter((b) => b.result !== "Pending"),
    );
    const w = bets.filter((b) => b.result === "Win").length;
    return {
      s,
      bets,
      n: bets.length,
      wr: bets.length ? Math.round((w / bets.length) * 100) : null,
      profit: vs.reduce((x, v) => x + v.stats.onProfit, 0),
    };
  });

  const cur = teamKey ? byKey.get(teamKey) || null : null;
  const moving = moveKey ? byKey.get(moveKey) || null : null;
  const deleting = delKey ? byKey.get(delKey) || null : null;

  const doMove = (v: TeamView, to: string, reason?: string) => {
    if (v.status.name === to) return;
    const from = v.status.name;
    vm.updateTeam(v.key, { status: to, until: null, untilNext: null }, reason);
    toast.success(`Статус змінено: ${from} → ${to}`, {
      description: `${v.team.name} · ${gameLabel(v.team.game)}`,
      action: {
        label: "Скасувати",
        onClick: () => vm.updateTeam(v.key, { status: from }, "Скасовано"),
      },
    });
  };
  const doDelete = (v: TeamView) => {
    const t = vm.removeTeam(v.key);
    setDelKey(null);
    setTeamKey(null);
    toast.success(`${v.team.name} прибрано з реєстру`, {
      description: v.stats.n
        ? `Ваші ${v.stats.n} ${betWord(v.stats.n)} із командою залишились у журналі.`
        : undefined,
      action: t
        ? { label: "Повернути", onClick: () => vm.restoreTeam(t) }
        : undefined,
    });
  };

  const attAction = (a: Attention) => {
    if (a.kind === "violation") navigate("/app/my-bets");
    else if (a.kind === "doubt")
      doMove(a.view, FALLBACK, "Після позначки статус не підтверджується");
    else if (a.kind === "promote" && vm.goodName)
      doMove(a.view, vm.goodName, "Ставки на них виграють");
    else setTeamKey(a.view.key);
  };

  const dialogs = (
    <>
      <TeamFormDialog
        state={form}
        statuses={vm.statuses}
        views={vm.views}
        onClose={() => setForm(null)}
        onOpenExisting={(k) => {
          setForm(null);
          setTeamKey(k);
        }}
        onManage={() => {
          setForm(null);
          setMgr(true);
        }}
        onNewStatus={() => {
          setForm(null);
          setStatusEdit({ name: null });
        }}
        onDelete={(k) => {
          setForm(null);
          setDelKey(k);
        }}
        onHistory={(k) => {
          setForm(null);
          setTeamKey(k);
        }}
        onSave={(t, editingKey) => {
          if (editingKey) {
            vm.updateTeam(editingKey, t, "Зміна в редагуванні");
            toast.success("Зміни збережено", { description: t.name });
          } else {
            vm.addTeam(t);
            toast.success(`${t.name} додано в реєстр`, {
              description: `Статус «${t.status}» з’явиться біля команди в Матчах.`,
            });
          }
          setForm(null);
        }}
      />
      <TeamSheet
        view={cur}
        statuses={vm.statuses}
        onClose={() => setTeamKey(null)}
        onMove={() => cur && setMoveKey(cur.key)}
        onEdit={() => {
          if (!cur) return;
          setTeamKey(null);
          setForm({ editing: cur });
        }}
        onDelete={() => cur && setDelKey(cur.key)}
        onExtend={(until) => cur && vm.updateTeam(cur.key, { until })}
        onTags={(tags) => cur && vm.updateTeam(cur.key, { tags })}
        onNote={(notes) => cur && vm.updateTeam(cur.key, { notes })}
      />
      <MoveSheet
        view={moving}
        statuses={vm.statuses}
        onClose={() => setMoveKey(null)}
        onMove={(to, reason) => {
          if (moving) doMove(moving, to, reason);
          setMoveKey(null);
        }}
      />
      <DeleteTeamDialog
        view={deleting}
        onClose={() => setDelKey(null)}
        onMove={() => {
          const k = delKey;
          setDelKey(null);
          setMoveKey(k);
        }}
        onConfirm={() => deleting && doDelete(deleting)}
      />
      <StatusesDialog
        open={mgr}
        statuses={vm.statuses}
        views={vm.views}
        onClose={() => setMgr(false)}
        onSave={(next) => vm.saveStatuses(next)}
        onEdit={(name) => {
          setMgr(false);
          setStatusEdit({ name });
        }}
        onNew={() => {
          setMgr(false);
          setStatusEdit({ name: null });
        }}
      />
      <StatusEditDialog
        state={statusEdit}
        statuses={vm.statuses}
        views={vm.views}
        onClose={() => setStatusEdit(null)}
        onDelete={(name) => {
          setStatusEdit(null);
          setStatusDel(name);
        }}
        onSave={(st, prevName, after) => {
          const list = vm.statuses.filter((x) => x.name !== prevName);
          const at =
            after != null ? list.findIndex((x) => x.name === after) + 1 : -1;
          const idx = prevName
            ? vm.statuses.findIndex((x) => x.name === prevName)
            : -1;
          const pos = after != null ? at : idx >= 0 ? idx : list.length;
          list.splice(Math.max(0, pos), 0, st);
          vm.saveStatuses(
            list,
            prevName && prevName !== st.name ? { [prevName]: st.name } : {},
          );
          toast.success(
            prevName
              ? `Статус «${st.name}» збережено`
              : `Статус «${st.name}» створено`,
          );
          setStatusEdit(null);
        }}
      />
      <StatusDeleteDialog
        name={statusDel}
        statuses={vm.statuses}
        views={vm.views}
        onClose={() => setStatusDel(null)}
        onConfirm={(name, to) => {
          vm.saveStatuses(
            vm.statuses.filter((s) => s.name !== name),
            {},
            to ? { [name]: to } : {},
          );
          toast.success(
            `Статус «${name}» видалено`,
            to ? { description: `Команди перенесено в «${to}»` } : undefined,
          );
          setStatusDel(null);
        }}
      />
      <EffectSheet
        open={effect}
        rows={effectRows}
        sumBad={sumBad}
        badOn={badOn}
        goodOn={goodOn}
        goodName={goodV[0]?.status.name || "Надійні"}
        badName={blockV[0]?.status.name || "Не ставити"}
        onClose={() => setEffect(false)}
        onManage={() => {
          setEffect(false);
          setMgr(true);
        }}
      />
      <ImportDialog
        open={imp}
        views={vm.views}
        statuses={vm.statuses}
        onClose={() => setImp(false)}
        onImport={(list, mode) => {
          const r = vm.importTeams(list, mode);
          toast.success(`Імпортовано ${list.length} ${teamWord(list.length)}`, {
            description: `${r.added} нових, ${r.changed} змінили статус.`,
          });
          setImp(false);
        }}
      />
      <ExportDialog open={exp} views={vm.views} onClose={() => setExp(false)} />
    </>
  );

  const empty = vm.loaded && vm.views.length === 0;
  const attentionList = vm.attention;
  const att =
    attentionList[Math.min(attIdx, Math.max(0, attentionList.length - 1))];
  const tip = attentionList.find(
    (a) => a.kind === "promote" || a.kind === "doubt",
  );

  const tagChips = (
    <>
      {problemKeys.size > 0 && (
        <button
          type="button"
          className={`mq4r-tagf is-prob${problems ? " on" : ""}`}
          aria-pressed={problems}
          onClick={() => setProblems(!problems)}
        >
          <Ico n="flag" s={12} /> {phone ? "Проблемні" : "Лише проблемні"}{" "}
          <b>{problemKeys.size}</b>
        </button>
      )}
      {!phone && problemKeys.size > 0 && (
        <i className="mq4r-sep" aria-hidden="true" />
      )}
      {!phone && <span className="mq4r-tagl">Теги:</span>}
      {!phone && (
        <button
          type="button"
          className={`mq4r-tagf${tag === "all" ? " on" : ""}`}
          aria-pressed={tag === "all"}
          onClick={() => setTag("all")}
        >
          Усі
        </button>
      )}
      {tagCounts.map(([t, n]) => (
        <button
          key={t}
          type="button"
          className={`mq4r-tagf${tag === t ? " on" : ""}`}
          aria-pressed={tag === t}
          onClick={() => setTag(tag === t ? "all" : t)}
        >
          #{t} <b>{n}</b>
        </button>
      ))}
      {tempN > 0 && (
        <button
          type="button"
          className={`mq4r-tagf${tag === "temp" ? " on" : ""}`}
          aria-pressed={tag === "temp"}
          onClick={() => setTag(tag === "temp" ? "all" : "temp")}
        >
          <Ico n="clock" s={12} /> Тимчасові <b>{tempN}</b>
        </button>
      )}
    </>
  );

  const noResults = vm.views.length > 0 && list.length === 0 && (
    <div className="mq4r-nores">
      <span className="mq4r-nores-q">?</span>
      <b>
        {needle
          ? `Нічого не знайдено за «${q.trim()}»`
          : "Немає команд за цими фільтрами"}
      </b>
      <span>Можливо, команди ще немає в реєстрі.</span>
      <span className="mq4r-nores-act">
        <button
          type="button"
          className="mq4r-wbtn"
          onClick={() => {
            setQ("");
            setTag("all");
            setProblems(false);
          }}
        >
          Скинути фільтри
        </button>
        {needle && (
          <button
            type="button"
            className="mq4p-btn is-green mq4r-sbtn"
            onClick={() => setForm({ editing: null, name: q.trim() })}
          >
            + Додати «{q.trim()}»
          </button>
        )}
      </span>
    </div>
  );

  const card = (v: TeamView, dark?: boolean) => (
    <button
      key={v.key}
      type="button"
      className={`mq4r-tcard${dark ? " is-dark" : ""}${teamKey === v.key ? " on" : ""}`}
      onClick={() => setTeamKey(v.key)}
    >
      <span className="mq4r-tcard-h">
        <TeamAv team={v.team} />
        <span className="mq4r-tcard-n">
          <span className="mq4r-nm">{v.team.name}</span>
          {v.team.until && <ExpChip until={v.team.until} />}
        </span>
        <GameTag game={v.team.game} short={!phone} />
        {phone && <Ico n="chev" s={14} />}
      </span>
      <span className={`mq4r-nt${v.team.notes ? "" : " none"}`}>
        {v.team.notes || "Без нотатки"}
      </span>
      {(v.team.tags || []).length > 0 && (
        <span className="mq4r-tags">
          {(v.team.tags || []).map((t) => (
            <span key={t} className="mq4r-tg">
              #{t}
            </span>
          ))}
        </span>
      )}
      {v.stats.n > 0 && (
        <span className="mq4r-ft">
          {v.stats.n > 0 && (
            <span className="mq4r-ft-n">
              {v.stats.n} {betWord(v.stats.n)}
              {/* which side: a bet on the opponent shows here too */}
              {v.stats.on.length === v.stats.n
                ? " на них"
                : v.stats.on.length === 0
                  ? " проти них"
                  : ` · ${v.stats.on.length} на них`}
              {phone && v.team.since && v.stats.after.length === 0
                ? " · до позначки"
                : ""}
            </span>
          )}
          {v.stats.settled > 0 && (
            <b className={profitCls(curSum(v.stats).sign)}>
              {curSum(v.stats).text}
            </b>
          )}
        </span>
      )}
    </button>
  );

  const attRow = (a: Attention) => {
    const v = a.view;
    const ico =
      a.kind === "violation"
        ? ["!", "#ff8a7a"]
        : a.kind === "doubt"
          ? ["?", "#f3d58a"]
          : a.kind === "roster"
            ? ["•", "#8fb3ff"]
            : ["↑", "#3ddc84"];
    const title =
      a.kind === "violation"
        ? `${v.violation!.match}${v.next ? ` · ${matchWhen(v.next.date).replace(/^(сьогодні|завтра) /, "")}` : ""}`
        : v.team.name;
    const text =
      a.kind === "violation"
        ? `Ваш запис порушує умову — ${v.status.conds.map(condText).join(", ") || `статус «${v.status.name}»`}`
        : a.kind === "doubt"
          ? `Після позначки ${v.stats.afterWins} В · ${v.stats.afterLosses} П — статус не підтверджується`
          : a.kind === "roster"
            ? `Склад змінився ${dayMonth(v.rosterChanged)}${v.next ? ` · грають ${matchWhen(v.next.date)}` : ""}`
            : `${v.stats.on.length} ${betWord(v.stats.on.length)} на них — ${v.stats.on.filter((b) => b.result === "Win").length} виграли. Може, в «${vm.goodName}»?`;
    const label =
      a.kind === "violation"
        ? "Відкрити запис"
        : a.kind === "doubt"
          ? `В «${FALLBACK}»`
          : a.kind === "promote"
            ? `В «${vm.goodName}»`
            : "Відкрити";
    const primary = a.kind === "violation" || a.kind === "doubt";
    return (
      <div key={`${a.kind}:${v.key}`} className={`mq4r-att is-${a.kind}`}>
        <span
          className="mq4r-att-i"
          style={{
            background: `${ico[1]}${phone ? "40" : "26"}`,
            color: phone ? inkOf(ico[1]) : ico[1],
          }}
        >
          {ico[0]}
        </span>
        <span className="mq4r-att-m">
          <span className="mq4r-att-t">
            <b>{title}</b>
            <StatusChip s={v.status} dark light={phone} />
          </span>
          <span className="mq4t-cap">{text}</span>
        </span>
        <button
          type="button"
          className={`mq4r-att-b${primary ? " is-blue" : ""}`}
          onClick={() => attAction(a)}
        >
          {label}
        </button>
      </div>
    );
  };

  const soonLink = (
    <button
      type="button"
      className="mq4r-soon"
      onClick={() => navigate("/app/matches")}
    >
      <span>
        <b>
          {vm.soon.n} {words(vm.soon.n, "матч", "матчі", "матчів")}
        </b>{" "}
        з вашими командами до завтра
        {!phone && vm.soon.n > 0 ? ` · ${vm.soon.quiet} без попереджень` : ""}
      </span>
      {phone ? (
        <span className="mq4r-go" aria-hidden="true">
          <Ico n="arrow" s={14} />
        </span>
      ) : (
        <b>Усі →</b>
      )}
    </button>
  );

  const summary = (
    <section className="mq4t-card mq4r-sum" aria-label="Команд у реєстрі">
      <div className="mq4r-sum-top">
        <span className="mq4r-sum-l">
          <span className="mq4t-lab">Команд у реєстрі</span>
          <span className="mq4r-sum-n">
            <b>{vm.views.length}</b>
            <span className="mq4t-cap">
              {vm.updatedAt ? `оновлено ${dayMonth(vm.updatedAt)} · ` : ""}
              {vm.statuses.length}{" "}
              {words(vm.statuses.length, "статус", "статуси", "статусів")}
              {!phone && customN
                ? `, ${customN} ${words(customN, "власний", "власні", "власних")}`
                : ""}
            </span>
          </span>
        </span>
        {phone ? (
          <button
            type="button"
            className="mq4r-manage"
            onClick={() => setMgr(true)}
          >
            <Ico n="gear" s={13} /> Керувати · {vm.statuses.length}
          </button>
        ) : (
          <span className="mq4r-sum-bets">
            <span className="mq4t-cap is-soft">
              Ваші ставки з командами реєстру
            </span>
            <span />
            <span className="mq4r-sum-k">
              <i style={{ background: "#ff6a4d" }} />«
              {blockV[0]?.status.name || "Не ставити"}»
            </span>
            <span>
              <Sums bets={badOn} />{" "}
              <span className="mq4t-cap">
                {badAfter ? `${badAfter} після позначки` : "усі до позначки"}
              </span>
            </span>
            <span className="mq4r-sum-k">
              <i style={{ background: "#3fbf6f" }} />«
              {goodV[0]?.status.name || "Надійні"}»
            </span>
            <span>
              <Sums bets={goodOn} />{" "}
              <span className="mq4t-cap">
                {goodOn.length
                  ? `${goodWins} з ${goodOn.length} виграні`
                  : "ставок ще немає"}
              </span>
            </span>
          </span>
        )}
      </div>
      <div className="mq4r-groups" role="img" aria-label="Статуси за дією">
        <span className="mq4r-gbar">
          {groups.map((g) => (
            <i
              key={g.key}
              style={{ flex: `${Math.max(g.n, 0.4)} 1 0`, background: g.c }}
            />
          ))}
        </span>
        <span className={`mq4r-gcols${phone ? " is-phone" : ""}`}>
          {groups.map((g) => (
            <span key={g.key} className="mq4r-gcol">
              <span className="mq4r-gcol-h">
                <b style={{ color: g.c }}>{g.n}</b>
                <b>
                  {g.label}
                  {phone && <span className="mq4r-gd">{g.d}</span>}
                </b>
              </span>
              {!phone && <span className="mq4r-gd">{g.d}</span>}
              <span className="mq4r-gsubs">
                {g.subs.map((x) => (
                  <span key={x.s.name}>
                    <i style={{ background: x.s.color }} />
                    {x.s.name} <b>{x.n}</b>
                  </span>
                ))}
              </span>
            </span>
          ))}
        </span>
      </div>
      {!phone && (
        <span className="mq4r-chips">
          <button
            type="button"
            className="mq4r-chip"
            onClick={() => setEffect(true)}
          >
            <b style={{ color: "#3ddc84" }}>
              {confirmed} з {withBets.length}
            </b>{" "}
            статусів підтверджуються матчами
          </button>
          <span className="mq4r-chip">
            <b style={{ color: badAfter ? "#ff8a7a" : "#3ddc84" }}>
              {badAfter}
            </b>{" "}
            ставок на «{blockV[0]?.status.name || "Не ставити"}» після позначки
          </span>
          {violations > 0 && (
            <span className="mq4r-chip">
              <b style={{ color: "#f3d58a" }}>{violations}</b>{" "}
              {words(violations, "запис", "записи", "записів")} проти умови
            </span>
          )}
        </span>
      )}
    </section>
  );

  // ── Phone ──
  if (phone)
    return (
      <div className="mq4p mq4m mq4t mq4r">
        <header className="mq4m-top mq4r-mtop">
          <span>
            <h1>Ризиковані команди</h1>
            <p>
              {empty
                ? "Реєстр поки порожній"
                : "Кому не довіряти перед ставкою"}
            </p>
          </span>
          <button
            type="button"
            className="mq4r-fab"
            aria-label="Додати команду"
            onClick={() => setForm({ editing: null })}
          >
            <Ico n="plus" s={22} />
          </button>
        </header>
        {empty ? (
          <PhoneEmpty
            onAdd={() => setForm({ editing: null })}
            onImport={() => setImp(true)}
            statuses={vm.statuses}
            onManage={() => setMgr(true)}
            onAddTo={(s) => setForm({ editing: null, status: s })}
          />
        ) : (
          <>
            {summary}
            <section className="mq4t-card mq4r-matt">
              <span className="mq4r-matt-h">
                <span className="mq4t-lab">Потребує уваги</span>
                {attentionList.length > 0 && (
                  <span className="mq4r-badge">{attentionList.length}</span>
                )}
                {attentionList.length > 1 && (
                  <span className="mq4r-pager">
                    <button
                      type="button"
                      aria-label="Попередня"
                      onClick={() =>
                        setAttIdx(
                          (i) =>
                            (i - 1 + attentionList.length) %
                            attentionList.length,
                        )
                      }
                    >
                      <Ico n="left" s={12} />
                    </button>
                    <span>
                      {Math.min(attIdx, attentionList.length - 1) + 1} з{" "}
                      {attentionList.length}
                    </span>
                    <button
                      type="button"
                      aria-label="Наступна"
                      onClick={() =>
                        setAttIdx((i) => (i + 1) % attentionList.length)
                      }
                    >
                      <Ico n="chev" s={12} />
                    </button>
                  </span>
                )}
              </span>
              {att && att === tip ? null : att ? (
                <button
                  type="button"
                  className="mq4r-matt-card"
                  onClick={() => attAction(att)}
                >
                  {attRow(att)}
                </button>
              ) : (
                <span className="mq4t-cap">
                  Усе спокійно: немає записів проти ваших правил і порад щодо
                  статусів.
                </span>
              )}
              {tip && (
                <>
                  <span className="mq4t-cap is-soft">Поради щодо статусів</span>
                  <div className="mq4r-sug">
                    <span className="mq4r-sug-h">
                      <TeamAv team={tip.view.team} size={34} />
                      <span>
                        <b>{tip.view.team.name}</b>
                        <StatusChip s={tip.view.status} light />
                      </span>
                    </span>
                    <span className="mq4r-sug-t">
                      {tip.kind === "promote"
                        ? `${tip.view.stats.on.length} ${betWord(tip.view.stats.on.length)} на них — ${tip.view.stats.on.filter((b) => b.result === "Win").length} виграли. Може, вже «${vm.goodName}»?`
                        : `Після позначки ${tip.view.stats.afterWins} В · ${tip.view.stats.afterLosses} П — статус не підтверджується.`}
                    </span>
                    <span className="mq4r-sug-b">
                      <button
                        type="button"
                        className="is-p"
                        onClick={() => attAction(tip)}
                      >
                        {tip.kind === "promote"
                          ? `В «${vm.goodName}»`
                          : `В «${FALLBACK}»`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTeamKey(tip.view.key)}
                      >
                        Залишити
                      </button>
                    </span>
                  </div>
                </>
              )}
              {soonLink}
            </section>
            <button
              type="button"
              className="mq4t-card mq4r-meff"
              onClick={() => setEffect(true)}
            >
              <span>
                <b>Чи працюють ваші статуси</b>
                <span className="mq4t-cap">
                  {blockV[0]?.status.name || "Не ставити"} <Sums bets={badOn} />{" "}
                  ·{" "}
                  {badAfter ? `${badAfter} після позначки` : "усі до позначки"}{" "}
                  · {goodV[0]?.status.name || "Надійні"} <Sums bets={goodOn} />
                </span>
              </span>
              <i className="mq4r-go" aria-hidden="true">
                <Ico n="arrow" s={14} />
              </i>
            </button>
            <section className="mq4t-card mq4r-mfilter">
              <div className="mq4t-mtabs" role="group" aria-label="Гра">
                {(["all", "cs2", "dota2"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={game === k}
                    onClick={() => setGame(k)}
                  >
                    {k !== "all" && <GameMark game={k} />}
                    {k === "all" ? "Усі" : k === "cs2" ? "CS2" : "Dota 2"}
                    <span>{counts[k]}</span>
                  </button>
                ))}
              </div>
              <label className="mq4r-msearch">
                <span className="mq4t-sr">Пошук</span>
                <input
                  type="search"
                  placeholder="Команда або нотатка"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
                {q && (
                  <button
                    type="button"
                    className="mq4r-sclear"
                    aria-label="Очистити пошук"
                    onClick={() => setQ("")}
                  >
                    <Ico n="close" s={14} />
                  </button>
                )}
              </label>
              {(tagCounts.length > 0 || tempN > 0 || problemKeys.size > 0) && (
                <div className="mq4r-mtags">{tagChips}</div>
              )}
            </section>
            {noResults}
            {lanes
              .filter((l) => l.items.length || !filtered)
              .map((l) => {
                const isOpen =
                  open[l.s.name] ?? (q.trim() !== "" && l.items.length > 0);
                return (
                  <section key={l.s.name} className="mq4r-msec">
                    <button
                      type="button"
                      className="mq4r-msec-h"
                      aria-expanded={isOpen}
                      onClick={() => setOpen({ ...open, [l.s.name]: !isOpen })}
                    >
                      <i style={{ background: l.s.color }} />
                      <b>{l.s.name}</b>
                      <span className="mq4r-cnt">{l.items.length}</span>
                      <Ico n={isOpen ? "down" : "chev"} s={14} />
                    </button>
                    {isOpen ? (
                      <div className="mq4r-msec-b">
                        {l.items.map((v) => card(v))}
                        <button
                          type="button"
                          className="mq4r-addcard"
                          onClick={() =>
                            setForm({ editing: null, status: l.s.name })
                          }
                        >
                          + Додати команду
                        </button>
                      </div>
                    ) : (
                      <span className="mq4r-msec-names">
                        {l.items.length
                          ? l.items
                              .slice(0, NAMES_N)
                              .map((v) => v.team.name)
                              .join(", ") +
                            (l.items.length > NAMES_N
                              ? ` і ще ${l.items.length - NAMES_N}`
                              : "")
                          : "Порожньо"}
                      </span>
                    )}
                  </section>
                );
              })}
          </>
        )}
        <p className="mq4t-foot">
          MatchIQ — інструмент обліку, не букмекер: не приймає ставки й не
          зберігає кошти. 21+ · Відповідальна гра: ліміти в Профілі.
        </p>
        {dialogs}
      </div>
    );

  // ── Web ──
  return (
    <div className="mq4p mq4t mq4r">
      <div className="mq4t-head">
        <span>
          <h1>Ризиковані команди</h1>
          <span className="mq4t-cap">
            Ваші правила щодо команд: на кого не ставити, з ким обережно, кому
            можна довіряти. MatchIQ нагадає про них у Матчах і у формі запису.
          </span>
        </span>
        <span className="mq4r-hact">
          <button
            type="button"
            className="mq4r-outpill"
            onClick={() => setImp(true)}
          >
            <span className="oi">
              <Ico n="sheet" s={14} />
            </span>
            {empty ? "Імпорт із Google Sheets" : "Імпорт"}
          </button>
          {!empty && (
            <button
              type="button"
              className="mq4r-outpill"
              onClick={() => setExp(true)}
            >
              <span className="oi">
                <Ico n="dl" s={14} />
              </span>
              Експорт
            </button>
          )}
          <button
            type="button"
            className="mq4p-btn is-green mq4t-addbtn"
            onClick={() => setForm({ editing: null })}
          >
            <Ico n="plus" /> Додати команду
          </button>
        </span>
      </div>

      {empty ? (
        <WebEmptyTop
          onAdd={() => setForm({ editing: null })}
          onImport={() => setImp(true)}
          onMatches={() => navigate("/app/matches")}
        />
      ) : (
        view === "map" && (
          <div className="mq4t-row1">
            {summary}
            <section
              className="mq4t-card mq4r-attc"
              aria-label="Потребує уваги"
            >
              <span className="mq4r-att-hd">
                <span className="mq4t-lab">Потребує уваги</span>
                {attentionList.length > 0 && (
                  <span className="mq4r-badge">{attentionList.length}</span>
                )}
                <span className="mq4t-cap">матчі й поради</span>
              </span>
              {attentionList.slice(0, 4).map(attRow)}
              {!attentionList.length && (
                <span className="mq4r-calm">
                  <b>Усе спокійно</b>
                  <span className="mq4t-cap">
                    Немає записів проти ваших правил, змін складу й порад щодо
                    статусів. Нові з’являться тут.
                  </span>
                </span>
              )}
              {soonLink}
            </section>
          </div>
        )
      )}

      <section className="mq4t-white mq4r-board" aria-label="Реєстр команд">
        <div className="mq4t-notch" role="group" aria-label="Гра">
          {(["all", "cs2", "dota2"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={game === k}
              onClick={() => setGame(k)}
            >
              {k !== "all" && <GameMark game={k} />}
              {k === "all" ? "Усі ігри" : k === "cs2" ? "CS2" : "Dota 2"}{" "}
              <i>{counts[k]}</i>
            </button>
          ))}
        </div>
        <div className="mq4t-wtop">
          <span className="mq4r-btitle">
            <h2>{view === "map" ? "Карта статусів" : "Усі команди"}</h2>
            <span className="mq4r-bsub">
              {empty
                ? "Ваші статуси в обраному порядку · додавайте команди в колонки"
                : view === "map"
                  ? "Колонка = ваш статус · клік по команді — деталі · «⋯» у колонці — назва, колір і умови"
                  : "Сортуйте за будь-якою колонкою · клік по рядку відкриває команду"}
            </span>
          </span>
          <span className="mq4t-tools">
            {!empty && (
              <span className="mq4r-vseg" role="group" aria-label="Вигляд">
                <button
                  type="button"
                  aria-pressed={view === "map"}
                  onClick={() => setView("map")}
                >
                  <Ico n="grid" s={12} /> Карта
                </button>
                <button
                  type="button"
                  aria-pressed={view === "table"}
                  onClick={() => setView("table")}
                >
                  <Ico n="list" s={12} /> Таблиця
                </button>
              </span>
            )}
            <button
              type="button"
              className="mq4r-mgr"
              onClick={() => setMgr(true)}
            >
              <Ico n="gear" s={13} /> Керувати статусами · {vm.statuses.length}
            </button>
            {(empty || view === "table") && (
              <button
                type="button"
                className="mq4p-btn is-green mq4r-sbtn"
                onClick={() => setStatusEdit({ name: null })}
              >
                + Новий статус
              </button>
            )}
          </span>
        </div>
        {!empty && (
          <div className="mq4r-filters">
            {tagChips}
            <span style={{ marginLeft: "auto" }} />
            <label className="mq4t-search mq4r-search">
              <span className="mq4t-sr">Пошук команди</span>
              <Ico n="search" s={14} />
              <input
                type="search"
                placeholder="Команда або нотатка"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              {q && (
                <button
                  type="button"
                  className="mq4r-sclear"
                  aria-label="Очистити пошук"
                  onClick={() => setQ("")}
                >
                  <Ico n="close" s={12} />
                </button>
              )}
            </label>
          </div>
        )}
        {empty && (
          <div className="mq4r-ebanner">
            <span className="mq4r-ebanner-i" aria-hidden="true" />
            <span>
              <b>Карта поки порожня</b>
              <span>
                Почніть із 2–3 команд, на яких ви вже обпікалися, — додайте їх у
                «
                {vm.statuses.find((s) => s.level === "block")?.name ||
                  "Не ставити"}
                ». Статуси можна перейменувати або створити свої.
              </span>
            </span>
            <button
              type="button"
              className="mq4r-wbtn"
              onClick={() => setImp(true)}
            >
              Імпорт із Google Sheets
            </button>
          </div>
        )}
        {noResults}
        {view === "map" || empty ? (
          <div className="mq4r-lanewrap">
            <div className="mq4r-lanes">
              {lanes
                .filter((l) => !filtered || l.items.length)
                .map((l) => (
                  <div
                    key={l.s.name}
                    className="mq4r-lane"
                    role="list"
                    aria-label={l.s.name}
                  >
                    <div className="mq4r-lane-h">
                      <span className="t">
                        <i style={{ background: l.s.color }} />
                        <span className="mq4r-lane-n">{l.s.name}</span>
                        <b>{l.items.length}</b>
                        <button
                          type="button"
                          className="more"
                          aria-label={`Дії зі статусом ${l.s.name}`}
                          onClick={() => setStatusEdit({ name: l.s.name })}
                        >
                          ⋯
                        </button>
                      </span>
                      <span className="d">{statusLine(l.s)}</span>
                      <span>
                        <LevelChip level={l.s.level} />
                      </span>
                    </div>
                    {l.items.map((v) => card(v))}
                    <button
                      type="button"
                      className={`mq4r-addcard${l.items.length ? "" : " is-tall"}`}
                      onClick={() =>
                        setForm({ editing: null, status: l.s.name })
                      }
                    >
                      + Додати команду
                    </button>
                  </div>
                ))}
              {!filtered && (
                <button
                  type="button"
                  className="mq4r-newlane"
                  onClick={() => setStatusEdit({ name: null })}
                >
                  <span>+</span>
                  Новий статус
                </button>
              )}
            </div>
          </div>
        ) : (
          <RiskTable
            list={list}
            sort={sort}
            onSort={(by) =>
              setSort((s) => ({
                by,
                dir:
                  s.by === by
                    ? (-s.dir as 1 | -1)
                    : by === "name" || by === "status"
                      ? 1
                      : -1,
              }))
            }
            statuses={vm.statuses}
            onOpen={(k) => setTeamKey(k)}
            onEdit={(v) => setForm({ editing: v })}
          />
        )}
        {empty && <HowItWorks />}
      </section>
      <p className="mq4t-foot">
        Статуси — ваші особисті оцінки й не гарантують результату. MatchIQ —
        інструмент обліку, не букмекер: не приймає ставки. 21+ · Відповідальна
        гра: ліміти в Профілі.
      </p>
      {dialogs}
    </div>
  );
}

function RiskTable({
  list,
  sort,
  onSort,
  statuses,
  onOpen,
  onEdit,
}: {
  list: TeamView[];
  sort: { by: Sort; dir: 1 | -1 };
  onSort: (by: Sort) => void;
  statuses: RiskStatus[];
  onOpen: (k: string) => void;
  onEdit: (v: TeamView) => void;
}) {
  const rank = new Map(statuses.map((s, i) => [s.name, i]));
  const val = (v: TeamView): number | string => {
    switch (sort.by) {
      case "name":
        return v.team.name.toLowerCase();
      case "status":
        return rank.get(v.status.name) ?? 99;
      case "bets":
        return v.stats.n;
      case "wins":
        return v.stats.winrate ?? -1;
      case "changed":
        return v.team.since || "";
      default:
        return v.stats.settled ? v.stats.profit : -1e12;
    }
  };
  const rows = [...list].sort((a, b) => {
    const x = val(a);
    const y = val(b);
    return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
  });
  const th = (by: Sort, label: string, cls = "") => (
    <button
      type="button"
      className={`mq4r-th ${cls}`}
      onClick={() => onSort(by)}
    >
      {label}
      <span aria-hidden="true">
        {sort.by === by ? (sort.dir === 1 ? "↑" : "↓") : "↕"}
      </span>
    </button>
  );
  return (
    <div className="mq4r-table" role="table">
      <div className="mq4r-trow is-head" role="row">
        <span />
        {th("name", "Команда")}
        {th("status", "Статус")}
        <span className="mq4r-th">Теги</span>
        <span className="mq4r-th">Нотатка</span>
        {th("bets", "Ставок", "is-end")}
        {th("wins", "Виграшів", "is-end")}
        {th("profit", "Прибуток", "is-end")}
        {th("changed", "Змінено", "is-end")}
        <span />
      </div>
      {rows.map((v) => (
        <div
          key={v.key}
          className="mq4r-trow"
          role="row"
          tabIndex={0}
          onClick={() => onOpen(v.key)}
          onKeyDown={(e) => e.key === "Enter" && onOpen(v.key)}
        >
          <TeamAv team={v.team} size={32} />
          <span className="mq4r-tn">
            <b>{v.team.name}</b>
            <span>
              <GameMark game={v.team.game} />
              {gameLabel(v.team.game)}
            </span>
          </span>
          <span className="mq4r-tst">
            <span className="mq4r-sl">
              <i style={{ background: v.status.color }} />
              {v.status.name}
            </span>
            {v.team.until && <ExpChip until={v.team.until} />}
          </span>
          <span className="mq4r-tags">
            {(v.team.tags || []).length
              ? (v.team.tags || []).map((t) => (
                  <span key={t} className="mq4r-tg">
                    #{t}
                  </span>
                ))
              : "—"}
          </span>
          <span className={`mq4r-tnote${v.team.notes ? "" : " none"}`}>
            {v.team.notes || "Без нотатки"}
          </span>
          <span className="is-end">{v.stats.n || "—"}</span>
          <span className="is-end">
            {v.stats.winrate != null ? `${v.stats.winrate}%` : "—"}
          </span>
          <b
            className={`is-end ${v.stats.settled ? profitCls(curSum(v.stats).sign) : ""}`}
          >
            {v.stats.settled ? curSum(v.stats).text : "—"}
          </b>
          <span className="is-end mq4r-tdate">
            {dayMonth(v.team.since || v.team.addedAt) || "—"}
          </span>
          <button
            type="button"
            className="mq4r-tmore"
            aria-label={`Змінити ${v.team.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onEdit(v);
            }}
          >
            ⋯
          </button>
        </div>
      ))}
    </div>
  );
}

function Example() {
  return (
    <span className="mq4r-ex" aria-hidden="true">
      <span className="mq4r-ex-pill is-1">
        <i style={{ background: "#ff8a4d" }} />
        <span>
          <b>Обережно</b>
          <span>BetBoom</span>
        </span>
      </span>
      <span className="mq4r-ex-pill is-2">
        <i style={{ background: "#3ddc84" }} />
        <span>
          <b>Надійні</b>
          <span>Team Spirit</span>
        </span>
      </span>
      <span className="mq4r-ex-card">
        <span className="mq4r-ex-top">
          <span>CS2 · сьогодні 19:00</span>
          <em>приклад</em>
        </span>
        <span className="mq4r-ex-team">
          <span className="mq4r-ex-av is-dark">LQ</span>
          <b>Liquid</b>
          <span className="mq4r-ex-bad">● Не ставити</span>
        </span>
        <span className="mq4r-ex-team">
          <span className="mq4r-ex-av">FA</span>
          <b>FaZe</b>
          <span className="mq4r-ex-none">не в реєстрі</span>
        </span>
        <span className="mq4r-ex-note">
          <b>Ваша нотатка:</b> програли 4 з 5 на LAN, нестабільний склад
        </span>
        <span className="mq4r-ex-f">
          <span>Історія: 5 ставок</span>
          <b>−640 ₴</b>
        </span>
      </span>
    </span>
  );
}

function WebEmptyTop({
  onAdd,
  onImport,
  onMatches,
}: {
  onAdd: () => void;
  onImport: () => void;
  onMatches: () => void;
}) {
  return (
    <div className="mq4t-row1">
      <section className="mq4t-card mq4t-hero mq4r-hero">
        <span className="mq4t-hero-l">
          <span className="mq4t-lab">Команд у реєстрі поки немає</span>
          <b className="mq4t-hero-h">
            Позначте ризиковані команди — MatchIQ попередить перед ставкою
          </b>
          <span className="mq4t-cap">
            Статус і ваша нотатка з’являться в Матчах і у формі запису. Команда
            «Не ставити» вимагає підтвердження, «Обережно» — показує
            нагадування.
          </span>
          <span className="mq4t-hero-act is-col">
            <button
              type="button"
              className="mq4p-btn is-green mq4t-addbtn"
              onClick={onAdd}
            >
              <Ico n="plus" /> Додати команду
            </button>
            <button type="button" className="mq4t-link" onClick={onImport}>
              або імпорт із Google Sheets
            </button>
          </span>
        </span>
        <Example />
      </section>
      <section className="mq4t-card mq4r-emptym">
        <span className="mq4t-headrow">
          <span className="mq4t-lab">Найближчі матчі з вашими командами</span>
          <button type="button" className="mq4t-link" onClick={onMatches}>
            Усі матчі →
          </button>
        </span>
        <span className="mq4t-nocmp-box">
          <b>Тут з’являться матчі</b>
          <span>
            Найближчі матчі команд із вашого реєстру — щоб не пропустити
            попередження.
          </span>
        </span>
      </section>
    </div>
  );
}

function HowItWorks() {
  return (
    <div className="mq4r-how">
      <span className="mq4t-cap">Як це працює</span>
      <b>Позначка з’явиться там, де ви ставите</b>
      <span className="mq4r-how-ex">
        <span className="mq4r-ex-top">
          <span>CS2 · IEM</span>
          <span>19:00</span>
        </span>
        <span className="mq4r-ex-team">
          <b>Liquid</b>
          <span className="mq4r-ex-bad">● Не ставити</span>
        </span>
        <span className="mq4r-ex-team">
          <b>FaZe</b>
          <span className="mq4r-ex-none">не в реєстрі</span>
        </span>
      </span>
      {[
        "Додайте команду в колонку-статус — або створіть свій статус",
        "Перед ставкою побачите статус і нотатку в Матчах",
        "Історія ставок покаже, чи варто змінити статус",
      ].map((t, i) => (
        <span key={t} className="mq4r-how-s">
          <i className={i === 0 ? "is-on" : ""}>{i + 1}</i>
          {t}
        </span>
      ))}
    </div>
  );
}

function PhoneEmpty({
  onAdd,
  onImport,
  statuses,
  onManage,
  onAddTo,
}: {
  onAdd: () => void;
  onImport: () => void;
  statuses: RiskStatus[];
  onManage: () => void;
  onAddTo: (s: string) => void;
}) {
  return (
    <>
      <section className="mq4t-card mq4t-mhero mq4r-mhero">
        <span className="mq4t-cap">Команд у реєстрі поки немає</span>
        <b className="mq4t-hero-h">
          Позначте ризиковані команди — MatchIQ попередить перед ставкою
        </b>
        <span className="mq4t-cap">
          Статус і ваша нотатка з’являться в Матчах і у формі запису. «Не
          ставити» вимагає підтвердження, «Обережно» — показує нагадування.
        </span>
        <Example />
        <button
          type="button"
          className="mq4p-btn is-green mq4t-mfull"
          onClick={onAdd}
        >
          Додати першу команду
        </button>
        <button
          type="button"
          className="mq4t-link is-center"
          onClick={onImport}
        >
          або імпорт із Google Sheets
        </button>
      </section>
      <section className="mq4t-card mq4r-mstat">
        <span className="mq4t-headrow">
          <b>Ваші статуси</b>
          <button type="button" className="mq4r-blue" onClick={onManage}>
            <Ico n="gear" s={12} /> Налаштувати
          </button>
        </span>
        <span className="mq4t-cap">
          {statuses.filter((s) => !s.custom).length} стандартні — перейменуйте
          або додайте свої
        </span>
        <div className="mq4r-mstat-g">
          {statuses.map((s) => (
            <div key={s.name} className="mq4r-mstat-c">
              <span className="mq4r-mstat-t">
                <i style={{ background: s.color }} />
                <b>{s.name}</b>
                <span className="mq4r-cnt">0</span>
              </span>
              <span className="mq4r-mstat-l">
                {LEVEL[s.level].icon} {LEVEL[s.level].chip}
              </span>
              <button type="button" onClick={() => onAddTo(s.name)}>
                + Додати
              </button>
            </div>
          ))}
        </div>
      </section>
      <section className="mq4t-card mq4t-msteps">
        <span className="mq4t-headrow">
          <span className="mq4t-lab">Як це працює</span>
          <span className="mq4t-blue">3 кроки</span>
        </span>
        {[
          "Додайте команду в один зі статусів — або створіть свій",
          "Перед ставкою побачите статус і нотатку в Матчах і формі запису",
          "Історія ставок підкаже, коли статус варто змінити",
        ].map((t, i) => (
          <span key={t} className="mq4t-wstep is-dark">
            <i className={i === 0 ? "is-on" : ""}>{i + 1}</i>
            <span>
              <span>{t}</span>
            </span>
          </span>
        ))}
      </section>
    </>
  );
}
