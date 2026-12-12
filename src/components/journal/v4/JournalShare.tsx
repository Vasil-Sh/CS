// «Поділитися записом» — JournalShare / JournalMobileShare / JournalMobileShareStyles.
import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import type { Bet } from "@/types/betting";
import BetShareCard from "@/components/BetShareCard";
import { renderShareCard } from "@/components/renderShareCard";
import {
  amountOf,
  curOf,
  eventsN,
  eventsW,
  isExpress,
  money,
  marketOf,
  odds2,
  pickOf,
  profitOf,
  teamsOf,
  tsOf,
  whenOf,
} from "./journalV4Model";

type Style = "ticket" | "row";
type Format = "horizontal" | "square";

const ini = (s: string) =>
  (s || "?")
    .replace(/^team\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** «Рядок»: one line like in Telegram channels — drawn as SVG so the PNG matches. */
function RowArtwork({ b, amounts }: { b: Bet; amounts: boolean }) {
  const c = curOf(b);
  const pr = profitOf(b);
  const ex = isExpress(b);
  const [t1, t2] = teamsOf(b);
  const col =
    b.result === "Win"
      ? "#0a9a43"
      : b.result === "Loss"
        ? "#d0402c"
        : "#3a6cf0";
  const word =
    b.result === "Win" ? "виграш" : b.result === "Loss" ? "програш" : "очікує";
  const right =
    b.result === "Pending"
      ? amounts
        ? money(amountOf(b), c)
        : whenOf(b)
      : amounts && pr != null
        ? money(pr, c, true)
        : word;
  const date = new Date(tsOf(b)).toLocaleDateString("uk-UA");
  const sub = ["MatchIQ", b.tournament, date].filter(Boolean).join(" · ");
  const subR = amounts
    ? b.result === "Pending"
      ? `можлива виплата ${money(Number(b.odds) * amountOf(b), c)}`
      : `${money(amountOf(b), c)} × ${odds2(Number(b.odds))}`
    : "";
  const F = "Manrope, Arial, sans-serif";
  return (
    <svg
      data-share-artwork
      viewBox="0 0 640 112"
      width="100%"
      role="img"
      aria-label={`${t1} ${t2} ${word}`}
    >
      <rect x="0" y="0" width="640" height="112" rx="22" fill="#eef0f3" />
      <rect x="10" y="10" width="620" height="56" rx="28" fill="#fff" />
      <circle cx="40" cy="38" r="11" fill={col} />
      <text
        x="62"
        y="44"
        fontFamily={F}
        fontSize="16"
        fontWeight="800"
        fill="#111318"
      >
        КФ: ×{odds2(Number(b.odds))}
      </text>
      <text
        x="152"
        y="44"
        fontFamily={F}
        fontSize="14"
        fontWeight="700"
        fill={col}
      >
        {word}
      </text>
      {ex ? (
        <>
          <rect x="226" y="24" width="36" height="28" rx="9" fill="#3a6cf0" />
          <text
            x="244"
            y="43"
            textAnchor="middle"
            fontFamily={F}
            fontSize="12"
            fontWeight="800"
            fill="#fff"
          >
            ×{eventsN(b)}
          </text>
          <text
            x="272"
            y="44"
            fontFamily={F}
            fontSize="15"
            fontWeight="700"
            fill="#111318"
          >
            Експрес · {eventsN(b)} {eventsW(eventsN(b))}
          </text>
        </>
      ) : (
        <>
          <circle
            cx="240"
            cy="38"
            r="14"
            fill="#fff"
            stroke={col}
            strokeWidth="2"
          />
          <text
            x="240"
            y="42"
            textAnchor="middle"
            fontFamily={F}
            fontSize="9"
            fontWeight="800"
            fill="#111318"
          >
            {ini(t1)}
          </text>
          <circle cx="262" cy="38" r="13" fill="#f1f2f4" />
          <text
            x="262"
            y="42"
            textAnchor="middle"
            fontFamily={F}
            fontSize="9"
            fontWeight="800"
            fill="#111318"
          >
            {ini(t2)}
          </text>
          <text
            x="286"
            y="44"
            fontFamily={F}
            fontSize="15"
            fontWeight="700"
            fill="#111318"
          >
            {t1}
            <tspan fill="#8f95a3" fontWeight="500">
              {"  vs  "}
            </tspan>
            {t2}
          </text>
        </>
      )}
      <text
        x="612"
        y="44"
        textAnchor="end"
        fontFamily={F}
        fontSize="16"
        fontWeight="800"
        fill={b.result === "Pending" ? "#111318" : col}
      >
        {right}
      </text>
      <text x="22" y="92" fontFamily={F} fontSize="12" fill="#7d8391">
        {sub}
      </text>
      {subR && (
        <text
          x="618"
          y="92"
          textAnchor="end"
          fontFamily={F}
          fontSize="12"
          fill="#7d8391"
        >
          {subR}
        </text>
      )}
    </svg>
  );
}

/** «Квадрат»: compact ticket (JournalMobileShare) — SVG, so the PNG matches. */
function SquareTicket({ b, amounts }: { b: Bet; amounts: boolean }) {
  const c = curOf(b);
  const pr = profitOf(b);
  const ex = isExpress(b);
  const [t1, t2] = teamsOf(b);
  const F = "Manrope, Arial, sans-serif";
  const st =
    b.result === "Win"
      ? {
          l: "Виграш",
          bg: "#d9f5e4",
          fg: "#0a6b30",
          box: "#e3f6ea",
          v: "#0a8a3c",
        }
      : b.result === "Loss"
        ? {
            l: "Програш",
            bg: "#ffe1db",
            fg: "#9b2a1b",
            box: "#ffe9e4",
            v: "#d0402c",
          }
        : {
            l: "Очікує",
            bg: "#fdf3d3",
            fg: "#6b4f05",
            box: "#fdf3d3",
            v: "#8a6510",
          };
  const pickLine = ex
    ? `${eventsN(b)} ${eventsW(eventsN(b))} · коеф. ${odds2(Number(b.odds))}`
    : `${pickOf(b)}${/переможець|winner/i.test(marketOf(b) || "") ? " — перемога" : marketOf(b) ? ` — ${(marketOf(b) || "").toLowerCase()}` : ""}`;
  const title = ex ? "Експрес" : `${t1}${t2 ? ` — ${t2}` : ""}`;
  const short = (x: string, n: number) =>
    x.length > n ? x.slice(0, n - 1) + "…" : x;
  const H = amounts ? 300 : 254;
  const resLabel =
    b.result === "Pending"
      ? amounts
        ? "Якщо зайде"
        : "Результат"
      : amounts
        ? "Чистий результат"
        : "Результат";
  const resVal =
    b.result === "Pending"
      ? amounts
        ? money((Number(b.odds) - 1) * amountOf(b), c, true)
        : "очікує"
      : amounts && pr != null
        ? money(pr, c, true)
        : st.l.toLowerCase();
  return (
    <svg
      data-share-artwork
      viewBox={`0 0 340 ${H}`}
      width="100%"
      role="img"
      aria-label={title}
    >
      <defs>
        <mask id="mq4j-perf">
          <rect x="0" y="0" width="340" height={H} rx="26" fill="#fff" />
          <circle cx="0" cy="146" r="12" fill="#000" />
          <circle cx="340" cy="146" r="12" fill="#000" />
        </mask>
      </defs>
      <rect
        x="0"
        y="0"
        width="340"
        height={H}
        rx="26"
        fill="#fff"
        mask="url(#mq4j-perf)"
      />
      <rect x="22" y="22" width="26" height="26" rx="7" fill="#3a6cf0" />
      <text
        x="58"
        y="41"
        fontFamily={F}
        fontSize="15"
        fontWeight="800"
        fill="#111318"
      >
        MatchIQ
      </text>
      <rect
        x={318 - st.l.length * 8 - 20}
        y="20"
        width={st.l.length * 8 + 20}
        height="28"
        rx="14"
        fill={st.bg}
      />
      <text
        x={318 - (st.l.length * 8 + 20) / 2}
        y="39"
        textAnchor="middle"
        fontFamily={F}
        fontSize="12"
        fontWeight="700"
        fill={st.fg}
      >
        {st.l}
      </text>
      {ex ? (
        <>
          <rect x="22" y="72" width="44" height="40" rx="12" fill="#3a6cf0" />
          <text
            x="44"
            y="97"
            textAnchor="middle"
            fontFamily={F}
            fontSize="13"
            fontWeight="800"
            fill="#fff"
          >
            ×{eventsN(b)}
          </text>
        </>
      ) : (
        <>
          <circle
            cx="42"
            cy="92"
            r="20"
            fill="#eef0f4"
            stroke="#fff"
            strokeWidth="3"
          />
          <text
            x="42"
            y="96"
            textAnchor="middle"
            fontFamily={F}
            fontSize="11"
            fontWeight="800"
            fill="#111318"
          >
            {ini(t1)}
          </text>
          <circle
            cx="68"
            cy="92"
            r="20"
            fill="#1c212d"
            stroke="#fff"
            strokeWidth="3"
          />
          <text
            x="68"
            y="96"
            textAnchor="middle"
            fontFamily={F}
            fontSize="11"
            fontWeight="800"
            fill="#fff"
          >
            {ini(t2)}
          </text>
        </>
      )}
      <text
        x="100"
        y="88"
        fontFamily={F}
        fontSize="15"
        fontWeight="700"
        fill="#111318"
      >
        {short(title, 24)}
      </text>
      <text
        x="100"
        y="108"
        fontFamily={F}
        fontSize="12"
        fontWeight="700"
        fill="#2f5ed8"
      >
        {short(pickLine, 30)}
      </text>
      <line
        x1="22"
        y1="146"
        x2="318"
        y2="146"
        stroke="#d6d9df"
        strokeWidth="1.5"
        strokeDasharray="6 6"
      />
      {amounts && (
        <>
          <text x="22" y="186" fontFamily={F} fontSize="13" fill="#6b7180">
            Сума × коеф.
          </text>
          <text
            x="318"
            y="186"
            textAnchor="end"
            fontFamily={F}
            fontSize="14"
            fontWeight="700"
            fill="#111318"
          >
            {money(amountOf(b), c)} × {odds2(Number(b.odds))}
          </text>
        </>
      )}
      <rect
        x="22"
        y={amounts ? 204 : 164}
        width="296"
        height="74"
        rx="18"
        fill={st.box}
      />
      <text
        x="40"
        y={amounts ? 230 : 190}
        fontFamily={F}
        fontSize="12"
        fontWeight="600"
        fill={st.fg}
      >
        {resLabel}
      </text>
      <text
        x="40"
        y={amounts ? 262 : 222}
        fontFamily={F}
        fontSize="26"
        fontWeight="600"
        fill={st.v}
      >
        {resVal}
      </text>
    </svg>
  );
}

export function JournalShareDialog({
  b,
  phone,
  onClose,
}: {
  b: Bet | null;
  phone?: boolean;
  onClose: () => void;
}) {
  const preview = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<Style>("ticket");
  const [format, setFormat] = useState<Format>("horizontal");
  const [amounts, setAmounts] = useState(true);
  const [width, setWidth] = useState(600);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"copy" | "download" | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (b) {
      setDone(null);
      setErr("");
    }
  }, [b, style, format, amounts, width]);
  useEffect(() => {
    if (phone) setFormat("square");
  }, [phone]);
  if (!b)
    return (
      <Dialog open={false}>
        <span />
      </Dialog>
    );
  const sq = style === "ticket" && format === "square";
  const base = sq ? 420 : 600;
  const out =
    style === "row" ? "1280 × 224" : sq ? "1080 × 1080" : "1200 × 640";

  const makeBlob = async () => {
    const card = preview.current?.querySelector<HTMLElement>(".mi-share");
    if (!card) throw new Error("no preview");
    const canvas = await renderShareCard(card);
    return new Promise<Blob>((res, rej) =>
      canvas.toBlob((v) => (v ? res(v) : rej(new Error("png"))), "image/png"),
    );
  };
  const run = async (action: "copy" | "download") => {
    if (busy) return;
    setBusy(true);
    setErr("");
    const name = `matchiq-${style}-${b.result.toLowerCase()}-${Date.now()}.png`;
    try {
      if (action === "copy") {
        if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined")
          throw new Error("clipboard");
        // Safari needs write() inside the tap: hand it a promise of the PNG.
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": makeBlob() }),
        ]);
      } else {
        const blob = await makeBlob();
        const file = new File([blob], name, { type: "image/png" });
        const nav = navigator as Navigator & {
          canShare?: (d: { files: File[] }) => boolean;
        };
        if (phone && nav.share && nav.canShare?.({ files: [file] })) {
          try {
            await nav.share({ files: [file], title: "MatchIQ" });
          } catch (e) {
            if ((e as Error)?.name === "AbortError") {
              setBusy(false);
              return;
            }
            throw e;
          }
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.download = name;
          a.href = url;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 10000);
        }
      }
      setDone(action);
    } catch (e) {
      if (import.meta.env.DEV) console.warn("[share]", e);
      setErr(
        action === "copy"
          ? "Не вдалося скопіювати. Спробуйте завантажити PNG."
          : "Не вдалося зберегти зображення. Спробуйте ще раз.",
      );
    } finally {
      setBusy(false);
    }
  };

  const seg = <T extends string>(
    label: string,
    value: T,
    set: (v: T) => void,
    opts: [T, string, boolean?][],
  ) => (
    <span className="mq4j-sh-f">
      <span className="mq4j-lab">{label}</span>
      <span className="mq4j-c-seg" role="radiogroup" aria-label={label}>
        {opts.map(([k, l, dis]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={value === k}
            disabled={dis}
            onClick={() => set(k)}
          >
            {l}
          </button>
        ))}
      </span>
    </span>
  );
  const [t1, t2] = teamsOf(b);

  return (
    <Dialog open={!!b} onOpenChange={(o) => !o && onClose()}>
      <SwipeSheet
        className="mq4p-dialog mq4t-dlg mq4j-dlg mq4j-shdlg"
        onClose={onClose}
      >
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head">
            {!phone && <span className="mq4t-dlg-ico" aria-hidden="true" />}
            <span>
              <span className="mq4t-lab is-xs">
                Запис ·{" "}
                {isExpress(b) ? "Експрес" : `${t1}${t2 ? ` vs ${t2}` : ""}`}
              </span>
              <DialogTitle>Поділитися записом</DialogTitle>
            </span>
            <DialogClose className="mq4p-round" aria-label="Закрити">
              ✕
            </DialogClose>
          </div>
          <DialogDescription className="mq4t-sr">
            Квиток або рядок із записом — завантажте PNG чи скопіюйте зображення
          </DialogDescription>
          <div className="mq4j-sh">
            <div
              className="mq4j-sh-prev"
              ref={preview}
              data-format={sq ? "square" : "horizontal"}
            >
              <div
                className="mq4j-sh-frame"
                style={{
                  width: phone
                    ? sq
                      ? "78%"
                      : "100%"
                    : Math.min(sq ? Math.min(width, 520) : width, 860),
                }}
              >
                {style === "ticket" && sq ? (
                  <div className="mi-share mq4j-sh-sq">
                    <SquareTicket b={b} amounts={amounts} />
                  </div>
                ) : style === "ticket" ? (
                  <BetShareCard
                    bet={b}
                    format={format}
                    showAmounts={amounts}
                    compact={phone || width < 420}
                  />
                ) : (
                  <div className="mi-share mq4j-sh-row">
                    <RowArtwork b={b} amounts={amounts} />
                  </div>
                )}
              </div>
            </div>
            <div className="mq4j-sh-ctl">
              <span className={phone ? "mq4j-sh-two" : "mq4j-sh-col"}>
                {seg("Стиль", style, setStyle, [
                  ["ticket", "Квиток"],
                  ["row", "Рядок"],
                ])}
                {seg(
                  "Формат",
                  format,
                  (v) => {
                    setFormat(v);
                    setWidth(v === "square" ? 420 : 600);
                  },
                  [
                    [
                      "horizontal",
                      phone ? "Гориз." : "Горизонтальний",
                      style === "row",
                    ],
                    ["square", "Квадрат", style === "row"],
                  ],
                )}
              </span>
              {!phone && (
                <span className="mq4j-sh-f">
                  <span className="mq4j-row">
                    <span className="mq4j-lab">Розмір квитка</span>
                    <span className="mq4j-sh-px">
                      <b>{width} px</b>
                      <button type="button" onClick={() => setWidth(base)}>
                        Скинути
                      </button>
                    </span>
                  </span>
                  <input
                    type="range"
                    min={320}
                    max={860}
                    step={10}
                    value={width}
                    aria-label="Розмір квитка"
                    onChange={(e) => setWidth(Number(e.target.value))}
                  />
                </span>
              )}
              <button
                type="button"
                role="switch"
                aria-checked={amounts}
                className="mq4j-sh-tog"
                onClick={() => setAmounts(!amounts)}
              >
                <span className={`mq4j-sw${amounts ? " is-on" : ""}`}>
                  <i />
                </span>
                <span>
                  <b>Показувати суми</b>
                  <span className="mq4j-mut">
                    Сума ставки й прибуток у{" "}
                    {curOf(b) === "USD" ? "доларах" : "гривнях"}
                  </span>
                </span>
              </button>
              {!phone && (
                <span className="mq4j-sh-note">
                  {style === "ticket"
                    ? "У квитку — команди, турнір, ваш прогноз, коефіцієнт і результат. Банк, цілі та нотатки не потрапляють."
                    : "Рядок — як у Telegram-каналах: КФ, тип, команда, результат. Той самий формат, що й у «Стислому списку»."}
                </span>
              )}
              {err && (
                <span className="mq4t-err" role="alert">
                  {err}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="mq4t-dlg-foot">
          {!phone && (
            <span className="mq4j-mut">PNG · {out} · без особистих даних</span>
          )}
          <button
            type="button"
            className="mq4p-btn is-outline"
            disabled={busy}
            onClick={() => void run("copy")}
          >
            {done === "copy"
              ? "Скопійовано"
              : phone
                ? "Копіювати"
                : "Копіювати зображення"}
          </button>
          <button
            type="button"
            className="mq4p-btn is-green"
            disabled={busy}
            onClick={() => void run("download")}
          >
            {busy
              ? "Готуємо PNG…"
              : done === "download"
                ? "Завантажено"
                : "Завантажити PNG"}
          </button>
        </div>
      </SwipeSheet>
    </Dialog>
  );
}
