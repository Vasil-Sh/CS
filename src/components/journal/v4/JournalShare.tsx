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
  odds2,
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

  const run = async (action: "copy" | "download") => {
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const card = preview.current?.querySelector<HTMLElement>(".mi-share");
      if (!card) throw new Error("no preview");
      const canvas = await renderShareCard(card);
      const blob = await new Promise<Blob>((res, rej) =>
        canvas.toBlob((v) => (v ? res(v) : rej(new Error("png"))), "image/png"),
      );
      if (action === "copy") {
        if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined")
          throw new Error("clipboard");
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]);
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.download = `matchiq-${style}-${b.result.toLowerCase()}-${Date.now()}.png`;
        a.href = url;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      }
      setDone(action);
    } catch {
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
                style={{ width: phone ? "100%" : Math.min(width, 860) }}
              >
                {style === "ticket" ? (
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
