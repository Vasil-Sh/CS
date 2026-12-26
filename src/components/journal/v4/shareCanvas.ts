import { gameKey } from "@/components/risk/v4/riskModel";
import { GAME_MARK } from "./gameMarks";
// Квиток / рядок для «Поділитися записом», намальований прямо на canvas.
// Те саме зображення йде і в прев'ю, і в PNG — без SVG і зовнішніх шрифтів,
// тож Safari на iPhone не «псує» полотно і копіювання/збереження працюють.
import type { Bet } from "@/types/betting";
import {
  amountOf,
  curOf,
  eventsN,
  eventsW,
  isExpress,
  marketOf,
  money,
  odds2,
  cashedOut,
  payoutOf,
  pickOf,
  mapWinner,
  profitOf,
  teamsOf,
  tsOf,
  whenOf,
} from "./journalV4Model";
import { knownLogo } from "./teamLogos";
import { proxyLogoUrl, ownLogo } from "@/lib/logoProxy";

export type ShareKind = "horizontal" | "square" | "row";
const F = "Manrope, -apple-system, 'Segoe UI', Arial, sans-serif";
const font = (w: number, s: number) => `${w} ${s}px ${F}`;

const TONE = {
  Win: {
    word: "Виграш",
    pill: "#d9f5e4",
    pillFg: "#0a6b30",
    box: "#e3f6ea",
    fg: "#0a6b30",
    v: "#0a8a3c",
    dot: "#00a045",
  },
  Loss: {
    word: "Програш",
    pill: "#ffe1db",
    pillFg: "#9b2a1b",
    box: "#ffe9e4",
    fg: "#9b2a1b",
    v: "#d0402c",
    dot: "#d0402c",
  },
  Pending: {
    word: "Очікує",
    pill: "#e4ebff",
    pillFg: "#2f5ed8",
    box: "#e8eeff",
    fg: "#2f5ed8",
    v: "#2f5ed8",
    dot: "#3a6cf0",
  },
} as const;

/** A cash-out: its own blue label, the sum stays green or red. */
const CASH = {
  word: "Кешаут",
  pill: "#e4ebff",
  pillFg: "#2f5ed8",
  dot: "#3a6cf0",
};
const toneOf = (b: Bet) => {
  const t = TONE[b.result] || TONE.Pending;
  return cashedOut(b) ? { ...t, ...CASH } : t;
};

function rr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const q = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}
function fill(ctx: CanvasRenderingContext2D, color: string) {
  ctx.fillStyle = color;
  ctx.fill();
}
/** Text cut with «…» to fit the width. */
function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  o: { f: string; c: string; max?: number; align?: CanvasTextAlign },
) {
  ctx.font = o.f;
  ctx.fillStyle = o.c;
  ctx.textAlign = o.align || "left";
  ctx.textBaseline = "alphabetic";
  let t = s;
  if (o.max && ctx.measureText(t).width > o.max) {
    while (t.length > 1 && ctx.measureText(t + "…").width > o.max)
      t = t.slice(0, -1);
    t = t.trimEnd() + "…";
  }
  ctx.fillText(t, x, y);
  return ctx.measureText(t).width;
}
/** Text wrapped onto at most `lines` lines; returns the y after the last line. */
function wrap(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  max: number,
  lh: number,
  lines: number,
  f: string,
  c: string,
  /** room left at the start of the first line (for the mark of the game) */
  indent = 0,
) {
  ctx.font = f;
  const words = s.split(/\s+/);
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    const room = out.length ? max : max - indent;
    if (ctx.measureText(next).width > room && cur) {
      out.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) out.push(cur);
  const shown = out.slice(0, lines);
  if (out.length > lines)
    shown[lines - 1] = shown[lines - 1] + " " + out.slice(lines).join(" ");
  shown.forEach((l, i) => {
    const dx = i ? 0 : indent;
    text(ctx, l, x + dx, y + i * lh, { f, c, max: max - dx });
  });
  return y + (shown.length - 1) * lh;
}

const LOGO_WHITE =
  "M53 96H53A18 18 0 0 1 71 114V172A18 18 0 0 1 53 190H53A18 18 0 0 1 35 172V114A18 18 0 0 1 53 96zM79 128a65 65 0 1 0 130 0a65 65 0 1 0 -130 0zM115 128a29 29 0 1 0 58 0a29 29 0 1 0 -58 0z";
const LOGO_MINT =
  "M151.27 164.73L191.27 204.73A18 18 0 0 0 216.73 179.27L176.73 139.27A18 18 0 0 0 151.27 164.73zM32 62a21 21 0 1 0 42 0a21 21 0 1 0 -42 0z";
/** The MatchIQ mark: blue rounded square with the «iQ» letters. */
function brand(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  rr(ctx, x, y, s, s, s * 0.227);
  fill(ctx, "#3a6cf0");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 256, s / 256);
  try {
    ctx.fillStyle = "#fff";
    ctx.fill(new Path2D(LOGO_WHITE), "evenodd");
    ctx.fillStyle = "#3ddc84";
    ctx.fill(new Path2D(LOGO_MINT));
  } catch {
    /* Path2D strings unsupported — the square alone */
  }
  ctx.restore();
  text(ctx, "MatchIQ", x + s + 9, y + s * 0.72, {
    f: font(800, s * 0.6),
    c: "#111318",
  });
}
/** The mark of the record's game, `s` px, its top left corner at (x, y). */
function gameMark(
  ctx: CanvasRenderingContext2D,
  b: Bet,
  x: number,
  y: number,
  s: number,
) {
  const g = GAME_MARK[gameKey(b.game || "CS2")];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / g.box, s / g.box);
  ctx.fillStyle = g.color;
  try {
    ctx.fill(new Path2D(g.d));
  } catch {
    /* Path2D strings unsupported — no mark */
  }
  ctx.restore();
}
function pill(
  ctx: CanvasRenderingContext2D,
  s: string,
  right: number,
  y: number,
  bg: string,
  fg: string,
  h = 26,
) {
  ctx.font = font(700, 12);
  const w = ctx.measureText(s).width + 22;
  rr(ctx, right - w, y, w, h, h / 2);
  fill(ctx, bg);
  text(ctx, s, right - w / 2, y + h / 2 + 4, {
    f: font(700, 12),
    c: fg,
    align: "center",
  });
}

const ini = (s: string) =>
  (s || "?")
    .replace(/^team\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** Loads a logo with CORS; null if it can't be drawn without tainting the canvas. */
function loadImg(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((res) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const t = window.setTimeout(() => res(null), 2500);
    img.onload = () => {
      window.clearTimeout(t);
      res(img);
    };
    img.onerror = () => {
      window.clearTimeout(t);
      res(null);
    };
    img.src = src;
  });
}
/** The first of the URLs that loads. */
async function firstImg(list: (string | null | undefined)[]) {
  for (const u of list) {
    const img = await loadImg(u);
    if (img) return img;
  }
  return null;
}
/** Outline of the team the record is not on — grey, as in the journal. */
const LOGO_RING = "#4a505c";
function avatar(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  name: string,
  cx: number,
  cy: number,
  r: number,
  dark: boolean,
  ring?: string,
) {
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2.5, 0, Math.PI * 2);
  fill(ctx, ring || LOGO_RING);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  fill(ctx, img ? "#fff" : dark ? "#1c212d" : "#eef0f4");
  if (img) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#fff";
    ctx.fill();
    const s = (r - 1) * 2 * 0.8;
    ctx.drawImage(img, cx - s / 2, cy - s / 2, s, s);
    ctx.restore();
  } else
    text(ctx, ini(name), cx, cy + r * 0.32, {
      f: font(800, r * 0.82),
      c: dark ? "#fff" : "#111318",
      align: "center",
    });
}

/** «Back» arrow of a cash-out, around (x, y); `k` px per unit of a 12-grid. */
function backArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  k: number,
) {
  const at = (px: number, py: number) =>
    [x + (px - 6) * k, y + (py - 6.4) * k] as const;
  ctx.moveTo(...at(5, 3));
  ctx.lineTo(...at(2.8, 5.2));
  ctx.lineTo(...at(5, 7.4));
  ctx.moveTo(...at(2.8, 5.2));
  ctx.lineTo(...at(6.8, 5.2));
  ctx.arc(...at(6.8, 7.5), 2.3 * k, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(...at(5.2, 9.8));
}

/** Both logos; the team the record is on is drawn on top with the
 *  result-coloured ring and dot. */
function pair(
  ctx: CanvasRenderingContext2D,
  p: Prepared,
  x1: number,
  x2: number,
  cy: number,
  r: number,
  ring: string,
  dot: boolean,
) {
  const pick = pickOf(p.b).toLowerCase();
  const second = !!p.t2 && pick.includes(p.t2.toLowerCase());
  const a = { img: p.img1, name: p.t1, x: x1, dark: false };
  const c = { img: p.img2, name: p.t2, x: x2, dark: true };
  const [under, top] = second ? [a, c] : [c, a];
  avatar(ctx, under.img, under.name, under.x, cy, r, under.dark);
  avatar(ctx, top.img, top.name, top.x, cy, r, top.dark, ring);
  if (dot) {
    // a badge on the picked team: ✓ for a win, × for a loss, a clock for pending
    const bx = top.x + r * 0.74;
    const by = cy - r * 0.74;
    const br = Math.max(7, r * 0.42);
    ctx.beginPath();
    ctx.arc(bx, by, br + 2, 0, Math.PI * 2);
    fill(ctx, "#fff");
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    fill(ctx, ring);
    const mark = cashedOut(p.b)
      ? "cash"
      : ring === TONE.Win.dot
        ? "win"
        : ring === TONE.Loss.dot
          ? "loss"
          : "";
    if (mark) {
      ctx.save();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = Math.max(1.8, br * 0.3);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      const k = br * 0.45;
      if (mark === "cash") {
        backArrow(ctx, bx, by, br * 0.13);
      } else if (mark === "win") {
        ctx.moveTo(bx - k, by + 0.05 * br);
        ctx.lineTo(bx - k * 0.25, by + k * 0.8);
        ctx.lineTo(bx + k, by - k * 0.7);
      } else {
        ctx.moveTo(bx - k * 0.8, by - k * 0.8);
        ctx.lineTo(bx + k * 0.8, by + k * 0.8);
        ctx.moveTo(bx + k * 0.8, by - k * 0.8);
        ctx.lineTo(bx - k * 0.8, by + k * 0.8);
      }
      ctx.stroke();
      ctx.restore();
    } else {
      // pending: the blue circle stays as the clock face, white inside,
      // blue hands
      ctx.beginPath();
      ctx.arc(bx, by, br * 0.72, 0, Math.PI * 2);
      fill(ctx, "#fff");
      ctx.save();
      ctx.strokeStyle = ring;
      ctx.lineWidth = Math.max(1.6, br * 0.2);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(bx, by - br * 0.44);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + br * 0.32, by + br * 0.2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

interface Prepared {
  b: Bet;
  st: ReturnType<typeof toneOf>;
  t1: string;
  t2: string;
  ex: boolean;
  img1: HTMLImageElement | null;
  img2: HTMLImageElement | null;
}

export function forecast(b: Bet, long = false) {
  if (isExpress(b))
    return `${eventsN(b)} ${eventsW(eventsN(b))} · коеф. ${odds2(Number(b.odds))}`;
  const m = marketOf(b) || "";
  const p = pickOf(b);
  const map = mapWinner(b);
  if (map) return `${p} — перемога на карті ${map}`;
  if (!m || /переможець|winner/i.test(m))
    return `${p} — перемога${long ? " в матчі" : ""}`;
  return `${p} — ${m.charAt(0).toLowerCase()}${m.slice(1)}`;
}
function meta(b: Bet) {
  const d = new Date(tsOf(b));
  const date =
    b.result === "Pending" ? whenOf(b) : d.toLocaleDateString("uk-UA");
  return [
    b.game === "Dota2" ? "Dota 2" : b.game || "CS2",
    isExpress(b) ? "" : b.format,
    b.tournament,
    date,
  ]
    .filter(Boolean)
    .join(" · ");
}
function resultOf(b: Bet, amounts: boolean) {
  const c = curOf(b);
  const pr = profitOf(b);
  const st = toneOf(b);
  if (!amounts) return { label: "Результат", value: st.word };
  if (b.result === "Pending")
    return {
      label: "Можливий результат",
      value: money((Number(b.odds) - 1) * amountOf(b), c, true),
    };
  return { label: "Чистий результат", value: money(pr ?? 0, c, true) };
}

/** Punches the ticket notches out (transparent in the PNG). */
function notch(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHorizontal(
  ctx: CanvasRenderingContext2D,
  p: Prepared,
  amounts: boolean,
) {
  const { b, st } = p;
  const W = 600,
    H = 232,
    cut = 330;
  rr(ctx, 0, 0, W, H, 22);
  fill(ctx, "#fff");
  // left
  brand(ctx, 20, 20, 24);
  pill(ctx, st.word, cut - 20, 19, st.pill, st.pillFg);
  if (p.ex) {
    rr(ctx, 20, 64, 46, 40, 12);
    fill(ctx, "#3a6cf0");
    text(ctx, `×${eventsN(b)}`, 43, 90, {
      f: font(800, 14),
      c: "#fff",
      align: "center",
    });
  } else {
    pair(ctx, p, 40, 64, 84, 18, st.dot, true);
  }
  const title = p.ex
    ? `Експрес · ${eventsN(b)} ${eventsW(eventsN(b))}`
    : `${p.t1}${p.t2 ? ` — ${p.t2}` : ""}`;
  const y2 = wrap(
    ctx,
    title,
    94,
    80,
    cut - 114,
    19,
    2,
    font(600, 16),
    "#111318",
  );
  gameMark(ctx, b, 94, y2 + 8.5, 11);
  wrap(
    ctx,
    meta(b),
    94,
    y2 + 18,
    cut - 114,
    14,
    2,
    font(500, 11),
    "#7d8391",
    15,
  );
  rr(ctx, 20, 148, cut - 40, 34, 12);
  fill(ctx, "#eef2ff");
  text(ctx, forecast(b, true), 32, 170, {
    f: font(700, 12.5),
    c: "#2f5ed8",
    max: cut - 64,
  });
  text(
    ctx,
    `Записано в MatchIQ · ${p.ex ? "експрес" : "ординар"} · ${p.ex ? eventsN(b) : 1} ${eventsW(p.ex ? eventsN(b) : 1)}`,
    20,
    210,
    {
      f: font(500, 10.5),
      c: "#9aa0ad",
      max: cut - 40,
    },
  );
  // perforation
  ctx.save();
  ctx.setLineDash([4, 5]);
  ctx.strokeStyle = "#dfe2e8";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cut, 14);
  ctx.lineTo(cut, H - 14);
  ctx.stroke();
  ctx.restore();
  // right
  const c = curOf(b);
  const R = W - 20,
    L = cut + 26;
  const rows: [string, string][] = amounts
    ? [
        ["Сума", money(amountOf(b), c)],
        ["Коефіцієнт", odds2(Number(b.odds))],
        [
          b.result === "Pending" ? "Можлива виплата" : "Виплата",
          money(payoutOf(b), c),
        ],
      ]
    : [["Коефіцієнт", odds2(Number(b.odds))]];
  rows.forEach(([k, v], i) => {
    const y = 48 + i * 26;
    text(ctx, k, L, y, { f: font(500, 12), c: "#6b7180" });
    text(ctx, v, R, y, { f: font(700, 14), c: "#111318", align: "right" });
  });
  const r = resultOf(b, amounts);
  const by = amounts ? 124 : 80;
  rr(ctx, L, by, R - L, amounts ? 78 : 96, 18);
  fill(ctx, st.box);
  text(ctx, r.label, L + 16, by + 24, { f: font(700, 12), c: st.fg });
  text(ctx, r.value, L + 16, by + (amounts ? 60 : 70), {
    f: font(600, amounts ? 30 : 32),
    c: st.v,
    max: R - L - 32,
  });
  notch(ctx, cut, 0, 11);
  notch(ctx, cut, H, 11);
  return { W, H };
}

function drawSquare(
  ctx: CanvasRenderingContext2D,
  p: Prepared,
  amounts: boolean,
) {
  const { b, st } = p;
  const W = 340,
    H = 300,
    cut = 146;
  rr(ctx, 0, 0, W, H, 26);
  fill(ctx, "#fff");
  brand(ctx, 22, 22, 26);
  pill(ctx, st.word, W - 22, 22, st.pill, st.pillFg);
  if (p.ex) {
    rr(ctx, 22, 72, 46, 40, 12);
    fill(ctx, "#3a6cf0");
    text(ctx, `×${eventsN(b)}`, 45, 98, {
      f: font(800, 14),
      c: "#fff",
      align: "center",
    });
  } else {
    pair(ctx, p, 42, 66, 92, 18, st.dot, true);
  }
  const title = p.ex
    ? `Експрес · ${eventsN(b)} ${eventsW(eventsN(b))}`
    : `${p.t1}${p.t2 ? ` — ${p.t2}` : ""}`;
  text(ctx, title, 98, 88, { f: font(600, 16), c: "#111318", max: W - 120 });
  gameMark(ctx, b, 98, 97, 13);
  text(ctx, forecast(b), 116, 108, {
    f: font(700, 12.5),
    c: "#2f5ed8",
    max: W - 138,
  });
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = "#d6d9df";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(22, cut);
  ctx.lineTo(W - 22, cut);
  ctx.stroke();
  ctx.restore();
  const c = curOf(b);
  if (amounts) {
    text(ctx, "Сума × коеф.", 22, 186, { f: font(500, 13), c: "#6b7180" });
    text(
      ctx,
      `${money(amountOf(b), c)} × ${odds2(Number(b.odds))}`,
      W - 22,
      186,
      { f: font(700, 15), c: "#111318", align: "right" },
    );
  } else {
    text(ctx, "Коефіцієнт", 22, 186, { f: font(500, 13), c: "#6b7180" });
    text(ctx, odds2(Number(b.odds)), W - 22, 186, {
      f: font(700, 15),
      c: "#111318",
      align: "right",
    });
  }
  const r = resultOf(b, amounts);
  rr(ctx, 22, 204, W - 44, 74, 18);
  fill(ctx, st.box);
  text(ctx, r.label, 40, 230, { f: font(700, 12), c: st.fg });
  text(ctx, r.value, 40, 263, { f: font(600, 28), c: st.v, max: W - 80 });
  notch(ctx, 0, cut, 12);
  notch(ctx, W, cut, 12);
  return { W, H };
}

function drawRow(ctx: CanvasRenderingContext2D, p: Prepared, amounts: boolean) {
  const { b, st } = p;
  const W = 640,
    H = 112;
  const c = curOf(b);
  const pr = profitOf(b);
  rr(ctx, 0, 0, W, H, 22);
  fill(ctx, "#eef0f3");
  rr(ctx, 10, 10, W - 20, 56, 28);
  fill(ctx, "#fff");
  ctx.beginPath();
  ctx.arc(40, 38, 11, 0, Math.PI * 2);
  fill(ctx, st.dot);
  if (b.result !== "Pending") {
    // ✓ for a win, ✕ for a loss — same marks as in the compact list
    ctx.beginPath();
    if (cashedOut(b)) {
      backArrow(ctx, 40, 38, 1.45);
    } else if (b.result === "Win") {
      ctx.moveTo(35, 38.4);
      ctx.lineTo(38.6, 42);
      ctx.lineTo(45, 34.6);
    } else {
      ctx.moveTo(36, 34);
      ctx.lineTo(44, 42);
      ctx.moveTo(44, 34);
      ctx.lineTo(36, 42);
    }
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#fff";
    ctx.stroke();
  }
  let x = 62;
  x +=
    text(ctx, `КФ: ×${odds2(Number(b.odds))}`, x, 44, {
      f: font(800, 16),
      c: "#111318",
    }) + 12;
  x +=
    text(ctx, st.word.toLowerCase(), x, 44, { f: font(700, 14), c: st.dot }) +
    16;
  const right =
    b.result === "Pending"
      ? amounts
        ? money(amountOf(b), c)
        : whenOf(b)
      : amounts && pr != null
        ? money(pr, c, true)
        : st.word.toLowerCase();
  ctx.font = font(800, 16);
  const rw = ctx.measureText(right).width;
  if (p.ex) {
    rr(ctx, x, 24, 36, 28, 9);
    fill(ctx, "#3a6cf0");
    text(ctx, `×${eventsN(b)}`, x + 18, 43, {
      f: font(800, 12),
      c: "#fff",
      align: "center",
    });
    x += 46;
    text(ctx, `Експрес · ${eventsN(b)} ${eventsW(eventsN(b))}`, x, 44, {
      f: font(700, 15),
      c: "#111318",
      max: W - 50 - rw - x,
    });
  } else {
    pair(ctx, p, x + 14, x + 38, 38, 13, st.dot, false);
    x += 62;
    const max = W - 50 - rw - x;
    const w1 = text(ctx, p.t1, x, 44, {
      f: font(700, 15),
      c: "#111318",
      max: max * 0.5,
    });
    const w2 = text(ctx, "vs", x + w1 + 8, 44, {
      f: font(500, 13),
      c: "#8f95a3",
    });
    text(ctx, p.t2, x + w1 + w2 + 16, 44, {
      f: font(700, 15),
      c: "#111318",
      max: max - w1 - w2 - 16,
    });
  }
  text(ctx, right, W - 28, 44, {
    f: font(800, 16),
    c: b.result === "Pending" ? "#111318" : st.v,
    align: "right",
  });
  const date = new Date(tsOf(b)).toLocaleDateString("uk-UA");
  gameMark(ctx, b, 22, 81.5, 12);
  text(
    ctx,
    ["MatchIQ", b.tournament, date].filter(Boolean).join(" · "),
    39,
    92,
    { f: font(500, 12), c: "#7d8391", max: 363 },
  );
  if (amounts)
    text(
      ctx,
      b.result === "Pending"
        ? `можлива виплата ${money(payoutOf(b), c)}`
        : `${money(amountOf(b), c)} × ${odds2(Number(b.odds))}`,
      W - 22,
      92,
      { f: font(500, 12), c: "#7d8391", align: "right" },
    );
  return { W, H };
}

const SIZE: Record<ShareKind, [number, number]> = {
  horizontal: [600, 232],
  square: [340, 300],
  row: [640, 112],
};

/** Draws the share image at `scale`× (3 → crisp on phones and in chats). */
export async function drawShare(
  b: Bet,
  kind: ShareKind,
  amounts: boolean,
  scale = 3,
): Promise<HTMLCanvasElement> {
  try {
    await document.fonts?.ready;
  } catch {
    /* ignore */
  }
  const [t1, t2] = teamsOf(b);
  const ex = isExpress(b);
  const [img1, img2] = ex
    ? [null, null]
    : await Promise.all([
        firstImg([
          knownLogo(t1, b.game),
          proxyLogoUrl(ownLogo(t1, b.logoTeam1), b.game),
        ]),
        firstImg([
          knownLogo(t2, b.game),
          proxyLogoUrl(ownLogo(t2, b.logoTeam2), b.game),
        ]),
      ]);
  const p: Prepared = {
    b,
    st: toneOf(b),
    t1,
    t2,
    ex,
    img1,
    img2,
  };
  const [W, H] = SIZE[kind];
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.scale(scale, scale);
  if (kind === "horizontal") drawHorizontal(ctx, p, amounts);
  else if (kind === "square") drawSquare(ctx, p, amounts);
  else drawRow(ctx, p, amounts);
  // a logo from another site without CORS would block export: redraw without it
  try {
    ctx.getImageData(0, 0, 1, 1);
  } catch {
    p.img1 = p.img2 = null;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    if (kind === "horizontal") drawHorizontal(ctx, p, amounts);
    else if (kind === "square") drawSquare(ctx, p, amounts);
    else drawRow(ctx, p, amounts);
  }
  return canvas;
}

export const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((res, rej) =>
    canvas.toBlob((v) => (v ? res(v) : rej(new Error("png"))), "image/png"),
  );
