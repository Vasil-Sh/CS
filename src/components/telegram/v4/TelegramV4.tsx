// Telegram v4 — «Telegram-групи» (макети TgDark / TgEmpty / TgMobile / TgMobileEmpty).
import { useEffect, useMemo, useRef, useState } from "react";
import type { Bet } from "@/types/betting";
import { useTelegramV4, type GroupForm, type GroupView } from "./useTelegramV4";
import {
  GAME_LABEL,
  pct,
  plainUah,
  recWord,
  reliability,
  statsOf,
  uah,
  words,
  TRUST_LABEL,
  type GameKey,
  type SetStats,
  type TgGroup,
  type Trust,
} from "./tgModel";
import {
  C,
  GroupAvatar,
  HalfBar,
  Ico,
  ChannelMoneyCard,
  Last5,
  RelChip,
  Segs,
  Spark,
  TrustChip,
  roiColor,
  roiText,
  usdShort,
} from "./TelegramV4Parts";
import {
  AssignSourceSheet,
  CatalogSheet,
  DeleteGroupDialog,
  GroupFormDialog,
  GroupStatsSheet,
  HowLinkDialog,
  type FormState,
} from "./TelegramV4Dialogs";
import { FeedLive, TicketsSheet, ticketsLabel } from "./TelegramV4Feed";
import { prefetchSlips } from "./tgAdmin";
import "@/components/profile/v4/ProfileV4.css";
import "./TelegramV4.css";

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

type Game = "all" | GameKey;
type Sort = "score" | "roi" | "added";
const gameOfBet = (b: Bet): GameKey | null =>
  /dota/i.test(b.game || "")
    ? "dota2"
    : /cs|counter/i.test(b.game || "")
      ? "cs2"
      : null;
const score = (v: GroupView) =>
  v.stats.settled
    ? (v.stats.roi ?? 0) * Math.min(1, v.stats.settled / 20)
    : v.channel?.settled
      ? (v.channel.roi ?? 0) * Math.min(1, v.channel.settled / 50) - 1e6
      : -1e9;

export const TRUST_NOTE: Record<Trust | "none", string> = {
  trust: "Прогнози групи в «Додати запис» — без попереджень.",
  careful: "У «Додати запис» з’явиться жовта перевірка «Джерело — Обережно».",
  skip: "Запис з цієї групи отримає червону перевірку в «Додати запис».",
  none: "Без позначки. Оберіть, коли буде достатньо даних.",
};

export default function TelegramV4() {
  const vm = useTelegramV4();
  const isPhone = useIsPhone();
  const [game, setGame] = useState<Game>("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("score");
  const [sel, setSel] = useState<string | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [del, setDel] = useState<GroupView | null>(null);
  const [how, setHow] = useState(false);
  const [assign, setAssign] = useState(false);
  const [sheet, setSheet] = useState<string | null>(null);
  const [catOpen, setCatOpen] = useState(false);
  const [tickets, setTickets] = useState<GroupView | null>(null);

  const counts = useMemo(
    () => ({
      all: vm.views.length,
      cs2: vm.views.filter((v) => v.games.includes("cs2")).length,
      dota2: vm.views.filter((v) => v.games.includes("dota2")).length,
    }),
    [vm.views],
  );

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase().replace(/^@/, "");
    const out = vm.views.filter(
      (v) =>
        (game === "all" || v.games.includes(game) || !v.games.length) &&
        (!needle ||
          v.group.name.toLowerCase().includes(needle) ||
          v.handle.toLowerCase().includes(needle)),
    );
    if (sort === "score") out.sort((a, b) => score(b) - score(a));
    if (sort === "roi")
      out.sort(
        (a, b) =>
          (b.stats.settled ? (b.stats.roi ?? 0) : -1e9) -
          (a.stats.settled ? (a.stats.roi ?? 0) : -1e9),
      );
    return out;
  }, [vm.views, game, q, sort]);

  const byGame = (bets: Bet[]) =>
    game === "all" ? bets : bets.filter((b) => gameOfBet(b) === game);
  const sum = useMemo(() => {
    const mine = statsOf(byGame(vm.split.fromGroups));
    const own = statsOf(byGame(vm.split.own));
    const ch = vm.views.filter(
      (v) => v.channel && (game === "all" || v.games.includes(game)),
    );
    const chSettled = ch.reduce((s, v) => s + (v.channel?.settled || 0), 0);
    const chRoi = chSettled
      ? ch.reduce((s, v) => s + (v.channel!.roi ?? 0) * v.channel!.settled, 0) /
        chSettled
      : null;
    const best = [...vm.views]
      .filter((v) => v.stats.settled > 0)
      .sort((a, b) => (b.stats.roi ?? 0) - (a.stats.roi ?? 0))[0];
    return {
      mine,
      own,
      ch,
      chSettled,
      chRoi,
      best,
      none: byGame(vm.split.none).length,
      total: byGame([...vm.split.fromGroups, ...vm.split.own, ...vm.split.none])
        .length,
      fromN: byGame(vm.split.fromGroups).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vm.split, vm.views, game]);

  const current = list.find((v) => v.key === sel) || list[0] || null;
  const sheetView = vm.views.find((v) => v.key === sheet) || null;
  // «Квитки» open at once: load them while the channel is being looked at
  const preH = vm.isAdmin
    ? (isPhone ? sheetView : current)?.parserHandle
    : undefined;
  useEffect(() => {
    if (preH) prefetchSlips(preH);
  }, [preH]);

  const openAdd = (prefill?: Partial<GroupForm>) =>
    setForm({ editing: null, prefill });
  const openEdit = (g: TgGroup) => setForm({ editing: g });

  const shownPromo = useRef(new Set<string>());
  const promos = vm.promos.filter(
    (p) =>
      !vm.views.some(
        (v) => v.handle.toLowerCase() === p.handle.toLowerCase(),
      ) &&
      (game === "all" ||
        !p.game ||
        (game === "cs2" ? p.game === "CS2" : p.game === "Dota 2")),
  );
  useEffect(() => {
    for (const p of promos)
      if (!shownPromo.current.has(p.id)) {
        shownPromo.current.add(p.id);
        vm.adEvent("impression", p.id);
      }
  });
  const takePromo = (p: (typeof promos)[number]) => {
    vm.adEvent("click", p.id);
    openAdd({
      name: p.name,
      link: p.url,
      games: p.game === "Dota 2" ? ["dota2"] : p.game === "CS2" ? ["cs2"] : [],
    });
  };

  const dialogs = (
    <>
      <GroupFormDialog
        state={form}
        onClose={() => setForm(null)}
        onHow={() => setHow(true)}
        catalogCount={vm.catalog.length}
        onCatalog={() => {
          setForm(null);
          setCatOpen(true);
        }}
        trust={
          form?.editing
            ? vm.trust[form.editing._backendId || form.editing.id] || null
            : null
        }
        onSave={(f, trust) => {
          const id = vm.saveGroup(f, form?.editing || null);
          const g = vm.groups.find((x) => x.id === (form?.editing?.id || id));
          if (form?.editing && g) vm.setTrust(g._backendId || g.id, trust);
          setSel(null);
          setForm(null);
        }}
        onDelete={
          form?.editing
            ? () => {
                const v = vm.views.find((x) => x.group.id === form.editing!.id);
                setForm(null);
                if (v) setDel(v);
              }
            : undefined
        }
      />
      <DeleteGroupDialog
        view={del}
        onClose={() => setDel(null)}
        onConfirm={(v) => {
          vm.removeGroup(v);
          setDel(null);
          setSheet(null);
          setSel(null);
        }}
      />
      <HowLinkDialog
        open={how}
        onClose={() => setHow(false)}
        onAdd={() => {
          setHow(false);
          openAdd();
        }}
      />
      <TicketsSheet view={tickets} onClose={() => setTickets(null)} />
      <CatalogSheet
        open={catOpen}
        onClose={() => setCatOpen(false)}
        channels={vm.catalog}
        views={vm.views}
        onAdd={(list) => vm.importChannels(list)}
      />
      <AssignSourceSheet
        open={assign}
        onClose={() => setAssign(false)}
        bets={vm.split.none}
        views={vm.views}
        onSave={(patch) => {
          vm.setSources(patch);
          setAssign(false);
        }}
      />
      <GroupStatsSheet
        view={sheetView}
        onClose={() => setSheet(null)}
        onTrust={(t) => sheetView && vm.setTrust(sheetView.key, t)}
        onEdit={() => sheetView && openEdit(sheetView.group)}
        onDelete={() => sheetView && setDel(sheetView)}
        onTickets={
          vm.isAdmin && sheetView?.parserHandle
            ? () => {
                const v = sheetView;
                setSheet(null);
                setTickets(v);
              }
            : undefined
        }
      />
    </>
  );

  const empty = vm.loaded && vm.views.length === 0;

  if (isPhone)
    return (
      <div className="mq4p mq4m mq4t">
        <header className="mq4m-top mq4t-mtop">
          <span>
            <h1>Telegram</h1>
            <p>Звідки прогнози і чи варто слухати</p>
          </span>
          <button
            type="button"
            className="mq4p-btn is-green mq4t-madd"
            onClick={() => openAdd()}
          >
            <Ico n="plus" />
            Група
          </button>
        </header>
        <div className="mq4t-mtabs" role="group" aria-label="Гра">
          {(["all", "cs2", "dota2"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={game === k}
              onClick={() => setGame(k)}
            >
              {k === "all" ? "Усі" : GAME_LABEL[k]}
              <span>{counts[k]}</span>
            </button>
          ))}
        </div>
        {empty ? (
          <PhoneEmpty onAdd={() => openAdd()} onHow={() => setHow(true)} />
        ) : (
          <>
            {vm.feed ? (
              <FeedLive
                phone
                feed={vm.feed}
                skipped={vm.skipped}
                views={vm.views}
                game={game}
                onSkip={vm.skip}
              />
            ) : (
              <FeedSoon phone />
            )}
            <section className="mq4t-card mq4t-mgroups">
              <span className="mq4t-headrow">
                <span className="mq4t-lab">Групи</span>
                <span className="mq4t-cap">за ROI і достовірністю</span>
              </span>
              {promos.map((p) => (
                <div key={p.id} className="mq4t-mpromo">
                  <GroupAvatar name={p.name} handle={p.handle} size={34} />
                  <span>
                    <span className="mq4t-nm">
                      <b>{p.name}</b>
                      <em>РЕКЛАМА</em>
                    </span>
                    <span className="mq4t-cap">
                      {[p.game, p.description, subs(p.subscribers), "21+"]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <button type="button" onClick={() => takePromo(p)}>
                    Додати
                  </button>
                </div>
              ))}
              <span className="mq4t-divider">
                ВАШІ ГРУПИ · {list.length}{" "}
                {words(list.length, "група", "групи", "груп")}
                <i />
              </span>
              <div className="mq4t-mlist">
                {list.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    className="mq4t-mrow"
                    onClick={() => setSheet(v.key)}
                  >
                    <GroupAvatar
                      name={v.group.name}
                      handle={v.handle}
                      size={38}
                    />
                    <span className="mq4t-mrow-mid">
                      <span className="mq4t-nm">
                        <b>{v.group.name}</b>
                        <TrustChip t={v.trust} small />
                      </span>
                      <span className="mq4t-mrow-sub">
                        <Last5 last={v.stats.last5} small dark />
                        <span>
                          <i style={{ background: statusDot(v) }} />
                          {statusText(v)}
                        </span>
                      </span>
                    </span>
                    {!v.stats.settled && v.channel?.settled ? (
                      <span className="mq4t-mrow-end">
                        <b style={{ color: roiColor(v.channel.roi) }}>
                          {pct(v.channel.roi)}
                        </b>
                        <span>
                          канал ·{" "}
                          {v.channel.money ? (
                            <span
                              style={{
                                color: roiColor(v.channel.money.profit),
                              }}
                            >
                              {usdShort(v.channel.money.profit)}
                            </span>
                          ) : (
                            `${v.channel.settled} прогн.`
                          )}
                        </span>
                      </span>
                    ) : (
                      <span className="mq4t-mrow-end">
                        <b
                          style={{
                            color: roiColor(
                              v.stats.settled ? v.stats.roi : null,
                            ),
                          }}
                        >
                          {roiText(v.stats)}
                        </b>
                        <span>
                          {v.stats.settled} ·{" "}
                          {reliability(v.stats.settled) === "none"
                            ? "немає записів"
                            : relLabel(v.stats.settled)}
                        </span>
                      </span>
                    )}
                  </button>
                ))}
                {!list.length && (
                  <span className="mq4t-cap mq4t-pad">
                    Нічого не знайдено для цієї гри.
                  </span>
                )}
              </div>
              <span className="mq4t-cap">
                Мало даних — до 20 записів, попередньо — 20–50, надійно — 50+.
              </span>
            </section>
            {/* the payoff comparison sits last: feed and groups come first */}
            <PhonePayoff sum={sum} onAssign={() => setAssign(true)} />
          </>
        )}
        <p className="mq4t-foot">
          Статистика з ваших записів, не гарантує результатів. 21+ ·
          Відповідальна гра: ліміти в Профілі.
        </p>
        {dialogs}
      </div>
    );

  return (
    <div className="mq4p mq4t">
      <div className="mq4t-head">
        <span>
          <h1>Telegram-групи</h1>
          <span className="mq4t-cap">
            {empty
              ? "Джерела ваших прогнозів: перемоги, прибуток і стабільність кожної групи за вашими записами."
              : "Звідки ваші прогнози і чи варто їх слухати. Рахуємо з ваших записів у Журналі."}
          </span>
        </span>
        <button
          type="button"
          className="mq4p-btn is-green mq4t-addbtn"
          onClick={() => openAdd()}
        >
          <Ico n="plus" />
          Додати групу
        </button>
      </div>

      {empty ? (
        <WebEmptyTop onAdd={() => openAdd()} onHow={() => setHow(true)} />
      ) : (
        <div className="mq4t-row1">
          <WebPayoff
            sum={sum}
            onAssign={() => setAssign(true)}
            onBest={(k) => setSel(k)}
          />
          {vm.feed ? (
            <FeedLive
              feed={vm.feed}
              skipped={vm.skipped}
              views={vm.views}
              game={game}
              onSkip={vm.skip}
            />
          ) : (
            <FeedSoon />
          )}
        </div>
      )}

      <section className="mq4t-white" aria-label="Ваші групи">
        <div className="mq4t-notch" role="group" aria-label="Гра">
          {(["all", "cs2", "dota2"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={game === k}
              onClick={() => setGame(k)}
            >
              {k === "all" ? "Усі ігри" : GAME_LABEL[k]} <i>{counts[k]}</i>
            </button>
          ))}
        </div>
        <div className="mq4t-wtop">
          <h2>Ваші групи</h2>
          {empty ? (
            <span className="mq4t-wcount">0 груп</span>
          ) : (
            <span className="mq4t-tools">
              <label className="mq4t-search">
                <span className="mq4t-sr">Пошук групи</span>
                <Ico n="search" s={14} />
                <input
                  type="search"
                  placeholder="Назва або @нікнейм"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </label>
              <label className="mq4t-sort">
                <span className="mq4t-sr">Сортувати</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as Sort)}
                >
                  <option value="score">ROI з урахуванням достовірності</option>
                  <option value="roi">Ваш ROI</option>
                  <option value="added">Як додано</option>
                </select>
                <Ico n="down" s={14} />
              </label>
            </span>
          )}
        </div>
        {empty ? (
          <WebEmptyBody onAdd={() => openAdd()} onHow={() => setHow(true)} />
        ) : (
          <div className="mq4t-wbody">
            <div className="mq4t-wlist">
              {promos.map((p) => (
                <div key={p.id} className="mq4t-promo">
                  <GroupAvatar name={p.name} handle={p.handle} size={36} />
                  <span>
                    <span className="mq4t-nm">
                      <b>{p.name}</b>
                      <em>РЕКЛАМА · 21+</em>
                    </span>
                    <span className="mq4t-sub">
                      {[p.game, p.description, subs(p.subscribers)]
                        .filter(Boolean)
                        .join(" · ")}{" "}
                      · статистику порахуємо з ваших записів після додавання
                    </span>
                  </span>
                  <button type="button" onClick={() => takePromo(p)}>
                    + Додати групу
                  </button>
                </div>
              ))}
              <span className="mq4t-divider is-light">
                ВАШІ ГРУПИ · {list.length}
                <i />
              </span>
              <div className="mq4t-grow is-head" aria-hidden="true">
                <span />
                <span>Група · збір прогнозів</span>
                <span>Останні 5</span>
                <span>Вінрейт</span>
                <span className="is-r">Ваш ROI</span>
                <span className="is-r">Достовірність</span>
              </div>
              {list.map((v) => {
                const on = current?.key === v.key;
                return (
                  <button
                    key={v.key}
                    type="button"
                    className={`mq4t-grow${on ? " is-on" : ""}`}
                    aria-pressed={on}
                    onClick={() => setSel(v.key)}
                  >
                    <GroupAvatar name={v.group.name} handle={v.handle} />
                    <span className="mq4t-gname">
                      <span className="mq4t-nm">
                        <b>{v.group.name}</b>
                        <TrustChip t={v.trust} />
                      </span>
                      <span className="mq4t-sub">
                        <i style={{ background: statusDot(v) }} />
                        {statusText(v, true)}
                      </span>
                    </span>
                    <Last5 last={v.stats.last5} dark={on} />
                    {!v.stats.settled && v.channel?.settled ? (
                      <span className="mq4t-col">
                        <b>
                          {v.channel.winrate != null
                            ? `${v.channel.winrate}%`
                            : "—"}
                        </b>
                        <span className="mq4t-sub">канал · {wl(v)}</span>
                      </span>
                    ) : (
                      <span className="mq4t-col">
                        <b>
                          {v.stats.settled
                            ? pct(v.stats.winrate).replace("+", "")
                            : "—"}
                        </b>
                        <span className="mq4t-sub">
                          беззб.{" "}
                          {v.stats.breakeven != null
                            ? `${Math.round(v.stats.breakeven)}%`
                            : "—"}
                        </span>
                      </span>
                    )}
                    {!v.stats.settled && v.channel?.settled ? (
                      <span className="mq4t-col is-r">
                        <b
                          className="mq4t-roi"
                          style={{
                            color:
                              (v.channel.roi ?? 0) > 0
                                ? "#00a045"
                                : (v.channel.roi ?? 0) < 0
                                  ? "#d8452f"
                                  : undefined,
                          }}
                        >
                          {pct(v.channel.roi)}
                        </b>
                        <span className="mq4t-sub">
                          канал ·{" "}
                          {v.channel.money ? (
                            <span
                              style={{
                                color: roiColor(v.channel.money.profit),
                              }}
                            >
                              {usdShort(v.channel.money.profit)}
                            </span>
                          ) : (
                            `${v.channel.settled} прогн.`
                          )}
                        </span>
                      </span>
                    ) : (
                      <span className="mq4t-col is-r">
                        <b
                          className="mq4t-roi"
                          style={{
                            color: v.stats.settled
                              ? v.stats.roi! > 0
                                ? "#00a045"
                                : v.stats.roi! < 0
                                  ? "#d8452f"
                                  : undefined
                              : "#8f95a3",
                          }}
                        >
                          {roiText(v.stats)}
                        </b>
                        <span className="mq4t-sub">
                          {v.stats.settled
                            ? `${v.stats.settled} розрах.`
                            : "немає"}
                        </span>
                      </span>
                    )}
                    <span className="is-r">
                      <RelChip
                        settled={v.stats.settled || v.channel?.settled || 0}
                        dark={on}
                      />
                    </span>
                  </button>
                );
              })}
              {!list.length && (
                <span className="mq4t-sub mq4t-pad">
                  Нічого не знайдено. Спробуйте іншу назву або гру.
                </span>
              )}
              <span className="mq4t-legend">
                Достовірність: <b>мало даних</b> — до 20 розрахованих,{" "}
                <b>попередньо</b> — 20–50, <b>надійно</b> — 50+. Рейтинг
                «найкращої групи» з’явиться з 20 записів.
              </span>
            </div>
            {current && (
              <GroupDetail
                key={current.key}
                v={current}
                onTrust={(t) => vm.setTrust(current.key, t)}
                onEdit={() => openEdit(current.group)}
                onDelete={() => setDel(current)}
                onTickets={
                  vm.isAdmin && current.parserHandle
                    ? () => setTickets(current)
                    : undefined
                }
              />
            )}
          </div>
        )}
      </section>
      <p className="mq4t-foot">
        Статистика рахується з ваших записів і не гарантує майбутніх
        результатів. MatchIQ — інструмент обліку, не букмекер: не приймає
        ставки. 21+ · Відповідальна гра: ліміти в Профілі.
      </p>
      {dialogs}
    </div>
  );
}

const of50 = (n: number) =>
  n >= 50 ? `${n} розрахованих` : `${n} з 50 записів`;
const subs = (n: number | null) =>
  n == null
    ? ""
    : n >= 1000
      ? `${(n / 1000).toLocaleString("uk-UA", { maximumFractionDigits: 1 })} тис.`
      : String(n);
const relLabel = (n: number) =>
  ({
    none: "немає записів",
    low: "мало даних",
    early: "попередньо",
    solid: "надійно",
  })[reliability(n)];
export const statusDot = (v: GroupView) =>
  v.channel ? C.green : v.group.hasChannel === false ? C.yellow : "#8f95a3";
const wl = (v: GroupView) =>
  v.channel?.won != null && v.channel.lost != null
    ? `${v.channel.won}–${v.channel.lost}`
    : `${v.channel?.settled} прогн.`;
export const statusText = (v: GroupView, long?: boolean) =>
  v.channel
    ? long
      ? `збирається · ${wl(v)}${v.channel.pending ? ` · ${v.channel.pending} в грі` : ""}`
      : `збирається · ${wl(v)}`
    : v.group.hasChannel === false
      ? long
        ? "приватна · збір з’явиться з ботом"
        : "приватна"
      : long
        ? "публічний канал · збір скоро"
        : "збір скоро";

type Sum = {
  mine: SetStats;
  own: SetStats;
  ch: GroupView[];
  chSettled: number;
  chRoi: number | null;
  best?: GroupView;
  none: number;
  total: number;
  fromN: number;
};

function Headline({ s, short }: { s: Sum; short?: boolean }) {
  if (s.mine.settled < 20)
    return (
      <>
        Поки <span style={{ color: C.yellow }}>мало даних</span> для висновків
        {short ? "" : " про ваш вибір"}
      </>
    );
  const good = (s.mine.roi ?? 0) > 0;
  return (
    <>
      Ваш вибір з каналів{" "}
      <span style={{ color: good ? C.green : C.red }}>
        {good ? "окуповується" : "поки не окуповується"}
      </span>
    </>
  );
}

function WebPayoff({
  sum,
  onAssign,
  onBest,
}: {
  sum: Sum;
  onAssign: () => void;
  onBest: (key: string) => void;
}) {
  const n = Math.min(20, sum.mine.settled);
  const diff =
    sum.chRoi != null && sum.mine.settled
      ? (sum.mine.roi ?? 0) - sum.chRoi
      : null;
  return (
    <section
      className="mq4t-card mq4t-payoff"
      aria-label="Чи окуповуються підказки"
    >
      <div className="mq4t-payoff-top">
        <span className="mq4t-payoff-l">
          <span className="mq4t-lab">Чи окуповуються підказки</span>
          <b className="mq4t-h">
            <Headline s={sum} />
          </b>
          <span className="mq4t-prog">
            <span className="mq4t-prog-row">
              <span>
                {sum.mine.settled} розрахованих {recWord(sum.mine.settled)} з
                каналів
              </span>
              <b>{n} / 20</b>
            </span>
            <span className="mq4t-prog-bar">
              <i style={{ width: `${(n / 20) * 100}%` }} />
            </span>
            <span className="mq4t-cap is-xs">
              {sum.mine.settled < 20
                ? "Порівняння стане надійним після 20 — зараз це лише напрямок."
                : "Записів достатньо — порівнянню вже можна довіряти."}
            </span>
          </span>
        </span>
        <span className="mq4t-payoff-r">
          <span className="mq4t-cap">з каналів</span>
          <span>
            <b>{sum.fromN}</b>
            <span className="mq4t-cap">
              з {sum.total} {recWord(sum.total)}
            </span>
          </span>
        </span>
      </div>
      <div className="mq4t-tiles">
        <div className="mq4t-tile">
          <span className="mq4t-tile-h">
            {sum.ch.length ? (
              <span className="mq4t-stack">
                {sum.ch.slice(0, 4).map((v) => (
                  <GroupAvatar
                    key={v.key}
                    name={v.group.name}
                    handle={v.handle}
                    size={26}
                    ring="#262b37"
                  />
                ))}
              </span>
            ) : (
              <span className="mq4t-tile-ico">
                <Ico n="plane" s={14} />
              </span>
            )}
            <span>
              <b>Канали загалом</b>
              <span>
                {sum.chSettled
                  ? `усі ${sum.chSettled} прогнозів по 100 ₴`
                  : "якби брали всі прогнози"}
              </span>
            </span>
          </span>
          <b
            className="mq4t-big"
            style={{ color: sum.chRoi != null ? roiColor(sum.chRoi) : C.soft }}
          >
            {sum.chRoi != null ? pct(sum.chRoi) : "—"}
            <small>ROI</small>
          </b>
          <Spark
            curve={[]}
            color={sum.chRoi != null ? roiColor(sum.chRoi) : "#ffffff26"}
          />
          <span className="mq4t-tile-f">
            <Segs settled={sum.chSettled} />
            <span className="mq4t-tile-meta">
              <span>
                {sum.chSettled ? of50(sum.chSettled) : "парсер · скоро"}
              </span>
              <b style={{ color: sum.chSettled >= 50 ? C.green : C.muted }}>
                {sum.chSettled ? relLabel(sum.chSettled) : "з’явиться"}
              </b>
            </span>
            {!sum.chSettled && (
              <span className="mq4t-note">
                Порахуємо, коли підключимо збір прогнозів з ваших каналів.
              </span>
            )}
          </span>
        </div>
        <div className="mq4t-tile is-mine">
          <span className="mq4t-tile-h">
            <span className="mq4t-tile-ico is-blue">
              <Ico n="check" s={14} />
            </span>
            <span>
              <b>Ваш вибір з каналів</b>
              <span>
                {sum.mine.settled} розрахованих · {plainUah(sum.mine.stake)}
              </span>
            </span>
          </span>
          <b
            className="mq4t-big"
            style={{
              color: sum.mine.settled >= 20 ? roiColor(sum.mine.roi) : C.soft,
            }}
          >
            {roiText(sum.mine)}
            <small>ROI</small>
          </b>
          <Spark
            curve={sum.mine.curve}
            color={sum.mine.settled >= 20 ? roiColor(sum.mine.roi) : C.muted}
          />
          <span className="mq4t-tile-f">
            <Segs settled={sum.mine.settled} />
            <span className="mq4t-tile-meta">
              <span>{of50(sum.mine.settled)}</span>
              <b style={{ color: sum.mine.settled >= 50 ? C.green : C.muted }}>
                {relLabel(sum.mine.settled)}
              </b>
            </span>
            {diff != null && (
              <span
                className="mq4t-note"
                style={{ color: diff < 0 ? "#ff9d90" : C.green }}
              >
                на {Math.abs(Math.round(diff))} п.п.{" "}
                {diff < 0 ? "гірше" : "краще"} за канал
                {sum.mine.settled < 20 ? " — рано судити" : ""}
              </span>
            )}
          </span>
        </div>
        <div className="mq4t-tile">
          <span className="mq4t-tile-h">
            <span className="mq4t-tile-ico is-grey">
              <Ico n="pen" s={13} />
            </span>
            <span>
              <b>Власний аналіз</b>
              <span>
                {sum.own.settled}{" "}
                {words(
                  sum.own.settled,
                  "розрахований",
                  "розраховані",
                  "розрахованих",
                )}{" "}
                · {plainUah(sum.own.stake)}
              </span>
            </span>
          </span>
          <b
            className="mq4t-big"
            style={{
              color: sum.own.settled >= 20 ? roiColor(sum.own.roi) : C.soft,
            }}
          >
            {roiText(sum.own)}
            <small>ROI</small>
          </b>
          <Spark
            curve={sum.own.curve}
            color={sum.own.settled >= 20 ? roiColor(sum.own.roi) : C.muted}
          />
          <span className="mq4t-tile-f">
            <Segs settled={sum.own.settled} dim />
            <span className="mq4t-tile-meta">
              <span>{of50(sum.own.settled)}</span>
              <b style={{ color: sum.own.settled >= 50 ? C.green : C.muted }}>
                {relLabel(sum.own.settled)}
              </b>
            </span>
            {!sum.own.records && (
              <span className="mq4t-note">
                Позначте «Власний аналіз» у полі «Джерело» запису.
              </span>
            )}
          </span>
        </div>
      </div>
      <div className="mq4t-bottom">
        <button
          type="button"
          className="mq4t-nosrc"
          onClick={onAssign}
          disabled={!sum.none}
        >
          <b>{sum.none}</b>
          <span>
            {sum.none
              ? `${words(sum.none, "запис", "записи", "записів")} без джерела — вкажіть групу, щоб порівняння було точнішим`
              : "усі записи мають джерело — порівняння точне"}
          </span>
          {sum.none > 0 && <em>→</em>}
        </button>
        {sum.best ? (
          <button
            type="button"
            className="mq4t-best"
            onClick={() => onBest(sum.best!.key)}
          >
            <GroupAvatar
              name={sum.best.group.name}
              handle={sum.best.handle}
              size={32}
            />
            <span>
              <span className="mq4t-cap is-xs">
                поки найкращий · {sum.best.stats.settled}{" "}
                {recWord(sum.best.stats.settled)}
              </span>
              <b>{sum.best.group.name}</b>
            </span>
            <b style={{ color: roiColor(sum.best.stats.roi) }}>
              {pct(sum.best.stats.roi)}
            </b>
          </button>
        ) : (
          <span className="mq4t-best is-empty">
            <span className="mq4t-cap">
              Найкраща група з’явиться після перших розрахованих записів з
              джерелом.
            </span>
          </span>
        )}
      </div>
    </section>
  );
}

function PhonePayoff({ sum, onAssign }: { sum: Sum; onAssign: () => void }) {
  const n = Math.min(20, sum.mine.settled);
  const diff =
    sum.chRoi != null && sum.mine.settled
      ? (sum.mine.roi ?? 0) - sum.chRoi
      : null;
  const rows = [
    {
      t: "Канали загалом",
      s: sum.chSettled
        ? `${sum.chSettled} прогнозів по 100 ₴`
        : "з’явиться з парсером",
      roi: sum.chRoi,
      strong: true,
    },
    {
      t: "Ваш вибір з каналів",
      s: `${sum.mine.settled} розрах.${diff != null ? ` · на ${Math.abs(Math.round(diff))} п.п. ${diff < 0 ? "гірше" : "краще"} за канал` : ""}`,
      roi: sum.mine.settled ? sum.mine.roi : null,
      strong: sum.mine.settled >= 20,
    },
    {
      t: "Власний аналіз",
      s: sum.own.records
        ? `${sum.own.settled} розрах. · ${plainUah(sum.own.stake)}`
        : "позначте в полі «Джерело» запису",
      roi: sum.own.settled ? sum.own.roi : null,
      strong: sum.own.settled >= 20,
    },
  ];
  return (
    <section className="mq4t-card mq4t-mpay">
      <span className="mq4t-headrow">
        <span className="mq4t-lab">Чи окуповуються підказки</span>
        <span className="mq4t-cap">{n} / 20 записів</span>
      </span>
      <span className="mq4t-mpay-h">
        <b>
          <Headline s={sum} short />
        </b>
        <span className="mq4t-prog-bar is-thin">
          <i style={{ width: `${(n / 20) * 100}%` }} />
        </span>
        <span className="mq4t-cap is-xs">
          {sum.mine.settled < 20
            ? "Після 20 записів з каналів порівняння стане надійним."
            : "Записів достатньо — порівнянню вже можна довіряти."}
        </span>
      </span>
      {rows.map((r) => (
        <div key={r.t} className="mq4t-mpay-row">
          <span>
            <span>
              <b>{r.t}</b>
              <span className="mq4t-cap">{r.s}</span>
            </span>
            <b
              style={{
                color:
                  r.roi == null ? C.soft : r.strong ? roiColor(r.roi) : C.soft,
              }}
            >
              {r.roi == null ? "—" : pct(r.roi)}
            </b>
          </span>
          <HalfBar roi={r.roi} />
        </div>
      ))}
      <button
        type="button"
        className="mq4t-mnosrc"
        onClick={onAssign}
        disabled={!sum.none}
      >
        <b>{sum.none}</b>
        <span>
          {sum.none
            ? `${words(sum.none, "запис", "записи", "записів")} без джерела — вкажіть групу`
            : "усі записи мають джерело"}
        </span>
        {sum.none > 0 && <em>→</em>}
      </button>
    </section>
  );
}

/** «Свіжі прогнози з груп» — the parser is not connected yet. */
function FeedSoon({ phone }: { phone?: boolean }) {
  return (
    <section
      className={`mq4t-card mq4t-feed${phone ? " is-phone" : ""}`}
      aria-label="Свіжі прогнози"
    >
      <span className="mq4t-headrow">
        <span className="mq4t-feed-t">
          <span className="mq4t-lab">
            {phone ? "Свіжі прогнози" : "Свіжі прогнози з груп"}
          </span>
          <span className="mq4t-cap">парсер · скоро</span>
        </span>
        <span className="mq4t-beta">бета</span>
      </span>
      <div className="mq4t-feed-ghost" aria-hidden="true">
        {(phone ? [0, 1] : [0, 1, 2]).map((i) => (
          <span key={i} className="mq4t-feed-item">
            <i className="mq4t-sk is-av" />
            <span>
              <i className="mq4t-sk" style={{ width: "46%" }} />
              <i className="mq4t-sk is-b" style={{ width: `${72 - i * 9}%` }} />
              <i className="mq4t-sk" style={{ width: "58%" }} />
            </span>
            <span className="mq4t-feed-btns">
              <i className="mq4t-sk is-btn" />
              <i className="mq4t-sk is-btn2" />
            </span>
          </span>
        ))}
      </div>
      <div className="mq4t-feed-msg">
        <b>Стрічка з’явиться з парсером</b>
        <span>
          {phone
            ? "Нові прогнози з ваших груп: «Взяти» відкриє «Додати запис» уже заповненим, «Пропустити» теж порахуємо."
            : "Тут будуть нові прогнози з ваших груп: «Взяти» відкриє «Додати запис» уже заповненим, «Пропустити» теж порахуємо — так видно, чи ви обираєте краще за канал. Повідомлення, які парсер не розпізнає, можна буде записати вручну."}
        </span>
      </div>
    </section>
  );
}

function GroupDetail({
  v,
  onTrust,
  onEdit,
  onDelete,
  onTickets,
}: {
  v: GroupView;
  onTrust: (t: Trust | null) => void;
  onEdit: () => void;
  onDelete: () => void;
  onTickets?: () => void;
}) {
  const s = v.stats;
  const games =
    v.games.map((g) => GAME_LABEL[g]).join(", ") || "гру не вказано";
  const link = v.group.link?.startsWith("http")
    ? v.group.link
    : v.handle
      ? `https://t.me/${v.handle}`
      : "";
  const maxAbs = Math.max(1, ...s.markets.map((m) => Math.abs(m.roi)));
  return (
    <div className="mq4t-detail">
      <span className="mq4t-dhead">
        <GroupAvatar
          name={v.group.name}
          handle={v.handle}
          size={52}
          ring="#ffffff26"
        />
        <span>
          <span className="mq4t-lab">Група</span>
          <b>{v.group.name}</b>
          <span className="mq4t-cap">
            {v.handle ? `@${v.handle}` : "без посилання"} ·{" "}
            {v.group.hasChannel === false ? "приватний" : "публічний"} · {games}
          </span>
        </span>
      </span>
      <TrustSeg value={v.trust} onChange={onTrust} />
      <div className="mq4t-dtwo">
        <span className="mq4t-dtile">
          <span className="mq4t-cap">
            Канал загалом{v.channel ? ` · ${v.channel.settled} прогнозів` : ""}
          </span>
          <b style={{ color: v.channel ? roiColor(v.channel.roi) : C.soft }}>
            {v.channel ? pct(v.channel.roi) : "—"}
          </b>
          <span className="mq4t-cap">
            {v.channel
              ? `${wl(v)}${v.channel.winrate != null ? ` · вінрейт ${v.channel.winrate}%` : ""} · по 100 ₴`
              : "з’явиться з парсером"}
          </span>
        </span>
        <span className="mq4t-dtile is-mine">
          <span className="mq4t-cap">Ваш вибір · {s.settled} розрах.</span>
          <b style={{ color: s.settled ? roiColor(s.roi) : C.soft }}>
            {roiText(s)}
          </b>
          <span className="mq4t-cap">{pickNote(v)}</span>
        </span>
      </div>
      {v.channel?.money && (
        <ChannelMoneyCard m={v.channel.money} tips={v.channel.settled} />
      )}
      {onTickets && (
        <button
          type="button"
          className="mq4p-btn mq4t-tickets"
          onClick={onTickets}
        >
          <Ico n="ticket" s={16} />
          {ticketsLabel(v)}
        </button>
      )}
      {s.records > 0 && (
        <div className="mq4t-dthree">
          <span className="mq4t-dsm">
            <b>{s.settled ? `${Math.round(s.winrate ?? 0)}%` : "—"}</b>
            <span>
              Вінрейт · беззб.{" "}
              {s.breakeven != null ? `${Math.round(s.breakeven)}%` : "—"}
            </span>
          </span>
          <span className="mq4t-dsm">
            <b style={{ color: s.drawdown < 0 ? C.red : undefined }}>
              {s.drawdown < 0 ? uah(s.drawdown) : "—"}
            </b>
            <span>Найбільше просідання</span>
          </span>
          <span className="mq4t-dsm">
            <b>{s.pending}</b>
            <span>Очікують</span>
          </span>
        </div>
      )}
      <div className="mq4t-markets">
        <span className="mq4t-headrow">
          <span className="mq4t-cap is-soft">Що працює з цієї групи</span>
          <span className="mq4t-cap">за вашими записами</span>
        </span>
        {s.markets.map((m) => (
          <span key={m.label} className="mq4t-mk">
            <span>
              {m.label} <em>· {m.settled} розрах.</em>
            </span>
            <span className="mq4t-mk-bar">
              <i
                style={{
                  width: `${Math.max(6, (Math.abs(m.roi) / maxAbs) * 100)}%`,
                  background: m.roi >= 0 ? C.green : C.red,
                }}
              />
            </span>
            <b style={{ color: m.roi >= 0 ? C.green : C.red }}>{pct(m.roi)}</b>
          </span>
        ))}
        {!s.markets.length && (
          <span className="mq4t-cap">
            Ще немає ваших розрахованих записів з цієї групи.
          </span>
        )}
      </div>
      <div className="mq4t-dline">
        <span>
          <b>Сповіщати про нові прогнози</b>
          <span className="mq4t-cap">
            у Telegram-боті · з’явиться разом з ботом
          </span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked="false"
          aria-label="Сповіщати про нові прогнози"
          className="mq4t-sw"
          disabled
        >
          <i />
        </button>
      </div>
      <div className="mq4t-dline">
        <i className="mq4t-dot" style={{ background: statusDot(v) }} />
        <span>
          <b>
            {v.channel
              ? "збирається · перевірений канал"
              : "збір прогнозів · скоро"}
          </b>
          <span className="mq4t-cap">
            {v.channel
              ? `${v.channel.settled} розрахованих прогнозів у нашій перевірці`
              : v.group.hasChannel === false
                ? "Для приватної групи треба буде додати @matchiq_bot — він лише читає."
                : "Публічні канали збиратимемо самі, нічого робити не треба."}
          </span>
        </span>
      </div>
      <div className="mq4t-dfoot">
        <span className="mq4t-cap is-soft">
          Достовірність: {relLabel(s.settled)}
          {s.settled < 20
            ? ` · ще ${20 - s.settled} ${recWord(20 - s.settled)} до попередніх висновків`
            : ""}
        </span>
        <button type="button" className="mq4t-dact" onClick={onEdit}>
          Змінити
        </button>
        <button type="button" className="mq4t-dact is-red" onClick={onDelete}>
          Видалити
        </button>
        {link && (
          <a
            className="mq4t-dact is-go"
            href={link}
            target="_blank"
            rel="noreferrer"
          >
            Відкрити <Ico n="ext" s={12} />
          </a>
        )}
      </div>
    </div>
  );
}

export function pickNote(v: GroupView) {
  const s = v.stats;
  if (!s.settled) return "запишіть ставку з цієї групи";
  if (v.channel && v.channel.roi != null) {
    const d = (s.roi ?? 0) - v.channel.roi;
    return d >= 0
      ? "ви обираєте краще за канал"
      : `на ${Math.abs(Math.round(d))} п.п. гірше за канал`;
  }
  return s.settled < 20 ? "рано судити — мало записів" : "за вашими записами";
}

export function TrustSeg({
  value,
  onChange,
}: {
  value: Trust | null;
  onChange: (t: Trust | null) => void;
}) {
  return (
    <div className="mq4t-trustbox">
      <span className="mq4t-cap is-soft">
        Ваша довіра · впливає на перевірки в «Додати запис»
      </span>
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
      <span className="mq4t-cap">{TRUST_NOTE[value || "none"]}</span>
    </div>
  );
}

function Example() {
  return (
    <span className="mq4t-ex" aria-hidden="true">
      <span className="mq4t-ex-ball">
        <svg viewBox="0 0 24 24">
          <path
            d="M21.4 3.6 2.9 10.8c-1 .4-1 1.8.1 2.1l4.6 1.4 1.8 5.6c.3.9 1.4 1.1 2 .4l2.6-2.6 4.6 3.4c.8.6 1.9.1 2.1-.8l3.1-15.1c.2-1.1-.9-2-2-1.6z"
            fill="#fff"
          />
          <path d="m9.3 14.6 8.3-6.8-6.6 8.1" fill="#c8e6f7" />
        </svg>
      </span>
      <svg className="mq4t-ex-path" viewBox="0 0 90 110">
        <path
          d="M6 6 C 0 50, 30 86, 84 92"
          fill="none"
          stroke="#4cc3f5"
          strokeWidth="2"
          strokeDasharray="3 6"
          strokeLinecap="round"
        />
        <circle cx="84" cy="92" r="4" fill="#4cc3f5" />
      </svg>
      <span className="mq4t-ex-card">
        <span className="mq4t-ex-h">
          <span className="mq4t-ex-av">КП</span>
          <b>Кіберпрогноз UA</b>
          <em>приклад</em>
        </span>
        <span className="mq4t-ex-k">
          <span>
            <b>14</b>ставок
          </span>
          <span>
            <b>67%</b>перемог
          </span>
          <span className="is-g">
            <b>+18%</b>ROI
          </span>
        </span>
        <span className="mq4t-ex-bars">
          {[40, 70, 30, 85, 55, 25, 100, 60].map((h, i) => (
            <i
              key={i}
              style={{
                height: `${h}%`,
                background: i === 2 || i === 5 ? "#c23a26" : "#0a8a3d",
                animationDelay: `${0.48 + i * 0.08}s`,
              }}
            />
          ))}
        </span>
        <span className="mq4t-ex-f">
          <span>Прибуток за записами</span> <b>+1 260 ₴</b>
        </span>
      </span>
      <span className="mq4t-ex-chip">
        <span>↻</span>
        <span>
          <b>Прогнози з каналу — у статистику</b>
          <span>автоматичний збір · бета</span>
        </span>
      </span>
    </span>
  );
}

const STEPS = [
  ["Додайте групу", <>Назва та посилання на t.me — аватар підтягнемо самі.</>],
  [
    "Збирайте прогнози",
    <>
      Публічні канали збиратимемо самі. У приватну групу додасте{" "}
      <b>@matchiq_bot</b>. А поки — вкажіть групу в полі «Джерело» запису.
    </>,
  ],
  [
    "Порівнюйте джерела",
    <>
      ROI вашого вибору проти власного аналізу, достовірність і позначка довіри
      до кожної групи.
    </>,
  ],
] as const;

function WebEmptyTop({
  onAdd,
  onHow,
}: {
  onAdd: () => void;
  onHow: () => void;
}) {
  return (
    <div className="mq4t-row1">
      <section className="mq4t-card mq4t-hero">
        <span className="mq4t-hero-l">
          <span className="mq4t-lab">Груп поки немає</span>
          <b className="mq4t-hero-h">
            Дізнайтеся, чиї прогнози справді приносять прибуток
          </b>
          <span className="mq4t-cap">
            Додайте Telegram-групу — MatchIQ рахуватиме перемоги, ROI і
            стабільність її прогнозів. Поки що джерело обирається у формі
            запису, згодом прогнози з каналу збиратимуться автоматично.
          </span>
          <span className="mq4t-hero-act">
            <button
              type="button"
              className="mq4p-btn is-green mq4t-addbtn"
              onClick={onAdd}
            >
              <Ico n="plus" />
              Додати групу
            </button>
            <button type="button" className="mq4t-link" onClick={onHow}>
              Де взяти посилання?
            </button>
          </span>
        </span>
        <Example />
      </section>
      <NoCompare />
    </div>
  );
}

function NoCompare() {
  return (
    <section className="mq4t-card mq4t-nocmp">
      <span className="mq4t-headrow">
        <span className="mq4t-lab">Канали проти власного аналізу</span>
        <span className="mq4t-nodata">Немає даних</span>
      </span>
      <span className="mq4t-nocmp-box">
        <span className="mq4t-nocmp-ico">
          <Ico n="star" s={18} />
        </span>
        <b>Тут з’явиться порівняння</b>
        <span>
          Чи приносять канали більше за ваш власний аналіз. Висновки — від 20
          розрахованих записів, раніше ROI випадковий.
        </span>
      </span>
    </section>
  );
}

function WebEmptyBody({
  onAdd,
  onHow,
}: {
  onAdd: () => void;
  onHow: () => void;
}) {
  return (
    <div className="mq4t-wempty">
      <span className="mq4t-wempty-ring" aria-hidden="true" />
      <b>Додайте першу Telegram-групу</b>
      <span>
        Відстежуйте, чиї прогнози справді приносять прибуток, а які лише
        здаються вдалими. Статистика рахується з ваших власних записів.
      </span>
      <span className="mq4t-wempty-act">
        <button
          type="button"
          className="mq4p-btn is-green mq4t-addbtn"
          onClick={onAdd}
        >
          <Ico n="plus" />
          Додати групу
        </button>
        <button type="button" className="mq4t-wout" onClick={onHow}>
          Де взяти посилання?
        </button>
      </span>
      <span className="mq4t-wsteps">
        {STEPS.map(([t, d], i) => (
          <span key={t} className="mq4t-wstep">
            <i className={i === 0 ? "is-on" : ""}>{i + 1}</i>
            <span>
              <b>{t}</b>
              <span>{d}</span>
            </span>
          </span>
        ))}
      </span>
    </div>
  );
}

function PhoneEmpty({
  onAdd,
  onHow,
}: {
  onAdd: () => void;
  onHow: () => void;
}) {
  return (
    <>
      <section className="mq4t-card mq4t-mhero">
        <span className="mq4t-cap">Груп ще немає</span>
        <b className="mq4t-hero-h">
          Дізнайтеся, чиї прогнози справді приносять прибуток
        </b>
        <span className="mq4t-cap">
          Додайте Telegram-групу — MatchIQ рахуватиме перемоги, ROI і
          стабільність її прогнозів за вашими записами.
        </span>
        <Example />
        <button
          type="button"
          className="mq4p-btn is-green mq4t-mfull"
          onClick={onAdd}
        >
          <Ico n="plus" s={18} />
          Додати групу
        </button>
        <button type="button" className="mq4t-link is-center" onClick={onHow}>
          Де взяти посилання?
        </button>
      </section>
      <section className="mq4t-card mq4t-msteps">
        <span className="mq4t-headrow">
          <span className="mq4t-lab">Як це працює</span>
          <span className="mq4t-blue">3 кроки</span>
        </span>
        {STEPS.map(([t, d], i) => (
          <span key={t} className="mq4t-wstep is-dark">
            <i className={i === 0 ? "is-on" : ""}>{i + 1}</i>
            <span>
              <b>{t}</b>
              <span>{d}</span>
            </span>
          </span>
        ))}
      </section>
      <NoCompare />
    </>
  );
}
