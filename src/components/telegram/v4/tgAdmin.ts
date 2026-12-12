// Дані парсера з адмінки (лише для адміна): пости каналу й «Ставки й квитки».
import { api } from "@/lib/apiClient";

export interface TgPost {
  handle: string;
  postId: number;
  postedAt: string;
  kind: string;
  game: string | null;
  team1: string | null;
  team2: string | null;
  market: string | null;
  pick: string | null;
  odds: number | null;
  result: string | null;
  ourResult?: string | null;
  stake: number | null;
  currency: string | null;
  isLive?: boolean;
  deletedAt?: string | null;
}
export interface TgSlip {
  postId: number;
  postedAt: string;
  kind: string;
  result: string | null;
  stake: number | null;
  currency: string | null;
  payout: number | null;
  odds: number | null;
  team1: string | null;
  team2: string | null;
  pick: string | null;
  market: string | null;
  counted?: boolean;
  profit: number | null;
  why: string | null;
  noStake?: boolean;
}

export const fetchPending = (handle: string) =>
  api
    .get<{
      posts?: TgPost[];
    }>(`/admin/tg-sources/${encodeURIComponent(handle)}/posts?filter=pending`)
    .then((r) => r?.posts || []);
const loadSlips = (handle: string) =>
  api
    .get<{
      slips?: TgSlip[];
    }>(`/admin/tg-sources/${encodeURIComponent(handle)}/slips`)
    .then((r) => r?.slips || []);

/** Slips per channel: the last answer and the request in flight, so the sheet opens at once. */
const slipCache = new Map<string, { at: number; list: TgSlip[] }>();
const slipLoads = new Map<string, Promise<TgSlip[]>>();
const SLIPS_FRESH = 60_000;

export const cachedSlips = (handle: string) =>
  slipCache.get(handle)?.list ?? null;

export const fetchSlips = (handle: string, force = false) => {
  const hit = slipCache.get(handle);
  if (!force && hit && Date.now() - hit.at < SLIPS_FRESH)
    return Promise.resolve(hit.list);
  const busy = slipLoads.get(handle);
  if (busy) return busy;
  const p = loadSlips(handle)
    .then((list) => {
      slipCache.set(handle, { at: Date.now(), list });
      return list;
    })
    .finally(() => slipLoads.delete(handle));
  slipLoads.set(handle, p);
  return p;
};

/** Starts loading the slips in the background (when the channel is opened). */
export const prefetchSlips = (handle: string) => {
  fetchSlips(handle).catch(() => undefined);
};

export const CUR: Record<string, string> = {
  UAH: "₴",
  RUB: "₽",
  USD: "$",
  EUR: "€",
  USDT: "USDT",
  KZT: "₸",
};
const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Kyiv",
  });
/** «13:42», «вчора 15:15» or «9 груд.» (Kyiv time), as in the admin panel. */
export const when = (iso: string | null) => {
  if (!iso) return "—";
  const day = (x: Date) =>
    x.toLocaleDateString("sv-SE", { timeZone: "Europe/Kyiv" });
  const d = new Date(iso);
  const now = new Date();
  if (day(d) === day(now)) return hhmm(iso);
  if (day(d) === day(new Date(now.getTime() - 86_400_000)))
    return `вчора ${hhmm(iso)}`;
  return d.toLocaleDateString("uk-UA", {
    day: "numeric",
    month: "short",
    timeZone: "Europe/Kyiv",
  });
};
export const oddsText = (n: number | null) =>
  n == null ? "" : n.toFixed(2).replace(".", ",");
export const cash = (n: number, c: string) =>
  `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("uk-UA", { maximumFractionDigits: 2 })} ${CUR[c] || c}`;

/** What the bet is, in words (same as the admin panel). */
export function marketText(p: {
  market: string | null;
  pick: string | null;
  team1?: string | null;
  team2?: string | null;
}) {
  const m = p.market || "";
  const pick = p.pick || "";
  if (/^(Match Winner|match_winner)$/i.test(m))
    return `Перемога в матчі${pick ? ` · ${pick}` : ""}`;
  const t = /^Total Maps (Over|Under) ([\d.]+)$/.exec(m);
  if (t) return `Тотал карт ${t[1] === "Over" ? "більше" : "менше"} ${t[2]}`;
  const h = /^Handicap ([+-][\d.]+)$/.exec(m);
  if (h) return `Фора ${h[1].replace("-", "−")}${pick ? ` · ${pick}` : ""}`;
  const mw = /^Map (\d) Winner( \(no OT\))?$/.exec(m);
  if (mw)
    return `Перемога на карті ${mw[1]}${mw[2] ? " (без ОТ)" : ""}${pick ? ` · ${pick}` : ""}`;
  const mt = /^Map (\d) Total (Over|Under) ([\d.]+)$/.exec(m);
  if (mt)
    return `Карта ${mt[1]} · тотал раундів ${mt[2] === "Over" ? "більше" : "менше"} ${mt[3]}`;
  const mh = /^Map (\d) Handicap ([+-][\d.]+)$/.exec(m);
  if (mh)
    return `Карта ${mh[1]} · фора ${mh[2].replace("-", "−")}${pick ? ` · ${pick}` : ""}`;
  return [m, pick].filter(Boolean).join(" · ");
}
export const RESULT: Record<string, [string, string]> = {
  Win: ["Виграш", "is-win"],
  Loss: ["Програш", "is-loss"],
  Void: ["Повернення", "is-void"],
};
