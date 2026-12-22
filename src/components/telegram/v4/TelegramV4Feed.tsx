// «Свіжі прогнози з груп» на даних парсера і «Ставки й квитки» каналу (лише адмін).
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import type { FeedItem, GroupView } from "./useTelegramV4";
import { words } from "./tgModel";
import {
  CUR,
  RESULT,
  cash,
  cachedSlips,
  fetchSlips,
  marketText,
  oddsText,
  when,
  type TgSlip,
} from "./tgAdmin";
import { GroupAvatar, Ico, TrustChip } from "./TelegramV4Parts";

const feedId = (p: FeedItem) => `${p.handle}:${p.postId}`;

export function FeedLive({
  feed,
  skipped,
  views,
  game,
  phone,
  onSkip,
}: {
  feed: FeedItem[];
  skipped: string[];
  views: GroupView[];
  game: "all" | "cs2" | "dota2";
  phone?: boolean;
  onSkip: (ids: string[]) => void;
}) {
  const navigate = useNavigate();
  const byKey = new Map(views.map((v) => [v.key, v]));
  const hidden = new Set(skipped);
  // a forecast is for a match that is about to start: once it has a result,
  // or is older than 12 hours, the match is over and it leaves the feed
  const fresh = (p: FeedItem) =>
    !p.result &&
    !p.ourResult &&
    Date.now() - (new Date(p.postedAt).getTime() || 0) < 12 * 3600_000;
  const all = feed.filter(
    (p) =>
      fresh(p) &&
      !hidden.has(feedId(p)) &&
      byKey.has(p.groupKey) &&
      (game === "all" || !p.game || p.game === game),
  );
  const list = all.slice(0, phone ? 3 : 4);
  const [allOpen, setAllOpen] = useState(false);
  const last = feed[0]?.postedAt;

  const take = (p: FeedItem) => {
    try {
      sessionStorage.setItem("mq_prefill_source", p.groupKey);
    } catch {
      /* private mode: the source is picked by hand */
    }
    onSkip([feedId(p)]);
    navigate("/app/my-bets?tab=add", {
      state: {
        prefillMatch: {
          team1: p.team1 || "",
          team2: p.team2 || "",
          tournament: "",
          format: "BO3",
          date: new Date().toISOString().slice(0, 10),
          odds: p.odds != null ? String(p.odds) : undefined,
          game: p.game === "dota2" ? "Dota2" : "CS2",
        },
      },
    });
  };

  const row = (p: FeedItem) => {
    const v = byKey.get(p.groupKey)!;
    const off = v.trust === "skip";
    const pick = marketText(p);
    return (
      <div key={feedId(p)} className={`mq4t-fitem${off ? " is-off" : ""}`}>
        <GroupAvatar
          name={v.group.name}
          handle={v.handle || undefined}
          size={phone ? 30 : 34}
        />
        <span className="mq4t-fitem-mid">
          <span className="mq4t-fitem-src">
            {v.group.name} · {when(p.postedAt)}
            {!phone && <TrustChip t={v.trust} small />}
          </span>
          <b>
            {p.team1 && p.team2
              ? `${p.team1} vs ${p.team2}`
              : p.pick || "Прогноз"}
          </b>
          <span className="mq4t-fitem-pick">
            {pick}
            {p.odds != null && <b> @{oddsText(p.odds)}</b>}
            {p.stake != null && p.currency && (
              <em>
                {" "}
                · {p.stake.toLocaleString("uk-UA")}{" "}
                {CUR[p.currency] || p.currency}
              </em>
            )}
          </span>
        </span>
        <span className="mq4t-fitem-act">
          {!off && (
            <button type="button" className="mq4t-take" onClick={() => take(p)}>
              <Ico n="plus" s={13} />
              Взяти
            </button>
          )}
          <button
            type="button"
            className="mq4t-skip"
            onClick={() => onSkip([feedId(p)])}
          >
            Пропустити
          </button>
        </span>
      </div>
    );
  };

  return (
    <>
      <section
        className={`mq4t-card mq4t-feed${phone ? " is-phone" : ""}`}
        aria-label="Свіжі прогнози"
      >
        <span className="mq4t-headrow">
          <span className="mq4t-feed-t">
            <span className="mq4t-lab">
              {phone ? "Свіжі прогнози" : "Свіжі прогнози з груп"}
            </span>
            <span className="mq4t-cap">
              парсер{last ? ` · ${when(last)}` : ""}
            </span>
          </span>
          <span className="mq4t-beta">бета</span>
        </span>
        {list.map(row)}
        {!list.length && (
          <div className="mq4t-feed-empty">
            <b>Нових прогнозів зараз немає</b>
            <span>
              Тут з’являться відкриті прогнози з ваших груп, щойно парсер їх
              прочитає.
            </span>
          </div>
        )}
        {all.length > list.length && (
          <button
            type="button"
            className="mq4t-feed-more"
            onClick={() => setAllOpen(true)}
          >
            Показати всі · {all.length}
          </button>
        )}
        <span className="mq4t-cap">
          «Взяти» відкриває «Додати запис» уже заповненим і з групою в полі
          «Джерело». «Пропустити» ховає прогноз зі стрічки.
        </span>
      </section>
      <Dialog
        open={allOpen && all.length > 0}
        onOpenChange={(o) => !o && setAllOpen(false)}
      >
        <SwipeSheet
          className="mq4p-dialog mq4t-dlg mq4t-feedall"
          onClose={() => setAllOpen(false)}
        >
          <div className="mq4t-dlg-body">
            <div className="mq4t-dlg-head is-plain">
              <span>
                <span className="mq4t-cap">
                  парсер{last ? ` · ${when(last)}` : ""}
                </span>
                <DialogTitle>Свіжі прогнози · {all.length}</DialogTitle>
              </span>
              <DialogClose className="mq4p-round" aria-label="Закрити">
                <Ico n="close" />
              </DialogClose>
            </div>
            <DialogDescription className="mq4t-sr">
              Усі відкриті прогнози з ваших груп
            </DialogDescription>
            <div className="mq4t-feedall-list">{all.map(row)}</div>
          </div>
          <div className="mq4t-dlg-foot">
            <button
              type="button"
              className="mq4p-btn is-outline mq4t-skipall"
              onClick={() => {
                onSkip(all.map(feedId));
                setAllOpen(false);
              }}
            >
              Пропустити всі
            </button>
            <DialogClose className="mq4p-btn is-green">Готово</DialogClose>
          </div>
        </SwipeSheet>
      </Dialog>
    </>
  );
}

/** «Ставки й квитки»: every bet of the channel, like in the admin panel. */
export function TicketsSheet({
  view,
  onClose,
}: {
  view: GroupView | null;
  onClose: () => void;
}) {
  const h = view?.parserHandle;
  const [list, setList] = useState<TgSlip[] | null>(() =>
    h ? cachedSlips(h) : null,
  );
  useEffect(() => {
    if (!h) return;
    let live = true;
    setList(cachedSlips(h));
    fetchSlips(h)
      .then((l) => live && setList(l))
      .catch(() => live && setList((x) => x ?? []));
    return () => {
      live = false;
    };
  }, [h]);
  const withSum = list?.filter((x) => !x.noStake).length || 0;
  const noSum = list ? list.length - withSum : 0;
  return (
    <Dialog open={!!view} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet className="mq4p-dialog mq4t-dlg" onClose={onClose}>
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head is-plain">
            <span>
              <span className="mq4t-cap">
                {view?.group.name}
                {list ? ` · ${withSum} із сумою · ${noSum} без суми` : ""}
              </span>
              <DialogTitle>Ставки й квитки</DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              <Ico n="close" />
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-sr">
            Усі ставки каналу, які прочитав парсер
          </DialogDescription>
          {!list ? (
            <ul className="mq4t-slips is-wait" aria-busy="true">
              <span className="mq4t-sr">Завантажуємо…</span>
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="mq4t-slip-ph" />
              ))}
            </ul>
          ) : !list.length ? (
            <span className="mq4t-cap">Ставок ще не було.</span>
          ) : (
            <ul className="mq4t-slips">
              {list.map((x) => (
                <SlipRow key={`${x.postId}-${x.noStake ? "n" : "s"}`} x={x} />
              ))}
            </ul>
          )}
          <span className="mq4t-cap">
            У «Гроші каналу» йдуть квитки з сумою. Прибуток виграшу — виплата
            мінус ставка. Ставки без суми рахуються лише у вінрейті.
          </span>
        </div>
        <div className="mq4t-dlg-foot">
          <DialogClose className="mq4p-btn is-outline mq4t-full">
            Закрити
          </DialogClose>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}

function SlipRow({ x }: { x: TgSlip }) {
  const c = x.currency ? CUR[x.currency] || x.currency : "";
  const n = (v: number | null) =>
    (v ?? 0).toLocaleString("uk-UA", { maximumFractionDigits: 2 });
  const r = x.result ? RESULT[x.result] : null;
  const counted = x.noStake ? false : x.counted !== false;
  return (
    <li className={!x.noStake && !counted ? "is-off" : ""}>
      <span className="mq4t-sl1">
        <small>{when(x.postedAt)}</small>
        <b>{x.team1 && x.team2 ? `${x.team1} — ${x.team2}` : x.pick || "—"}</b>
        {r ? (
          <em className={`mq4t-st ${r[1]}`}>{r[0]}</em>
        ) : x.noStake || counted ? (
          <em className="mq4t-st is-wait">Очікується</em>
        ) : null}
      </span>
      {x.market && <span className="mq4t-sl3">{marketText(x)}</span>}
      <span className="mq4t-sl2">
        {x.noStake ? (
          <i className="mq4t-nosum">без суми</i>
        ) : (
          <span>
            {n(x.stake)} {c}
            {x.payout ? ` → ${n(x.payout)} ${c}` : ""}
          </span>
        )}
        {x.odds ? <span> · кф {oddsText(x.odds)}</span> : null}
        <b
          className={
            x.noStake || !counted
              ? "is-why"
              : x.profit == null
                ? ""
                : x.profit > 0
                  ? "is-g"
                  : x.profit < 0
                    ? "is-r"
                    : ""
          }
        >
          {x.noStake
            ? "лише у вінрейті"
            : !counted
              ? x.why
              : x.profit == null
                ? "у грі"
                : cash(x.profit, x.currency || "")}
        </b>
      </span>
    </li>
  );
}

export const ticketsLabel = (v: GroupView) => {
  const m = v.channel?.money;
  const n = m ? m.bets + m.openBets : v.channel?.settled || 0;
  return n ? `Квитки · ${n}` : "Квитки";
};
export const ticketWord = (n: number) =>
  words(n, "квиток", "квитки", "квитків");
