// «Поділитися записом» — JournalShare / JournalMobileShare / JournalMobileShareStyles.
// Зображення малюється на canvas (shareCanvas.ts): прев'ю — це і є PNG.
import { useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import type { Bet } from "@/types/betting";
import { curOf, isExpress, keyOf, teamsOf } from "./journalV4Model";
import { useLogoVersion } from "./teamLogos";
import { drawShare, toPng, type ShareKind } from "./shareCanvas";

type Style = "ticket" | "row";
type Format = "horizontal" | "square";
const BASE: Record<ShareKind, number> = {
  horizontal: 600,
  square: 340,
  row: 640,
};
const startWidth = (k: ShareKind) => (k === "square" ? 420 : 600);
const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iP(hone|ad|od)/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export function JournalShareDialog({
  b,
  phone,
  onClose,
}: {
  b: Bet | null;
  phone?: boolean;
  onClose: () => void;
}) {
  const [style, setStyle] = useState<Style>("ticket");
  const [format, setFormat] = useState<Format>(phone ? "square" : "horizontal");
  const [amounts, setAmounts] = useState(true);
  const [width, setWidth] = useState(600);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"copy" | "download" | null>(null);
  const [err, setErr] = useState("");
  const [png, setPng] = useState<{ url: string; w: number; h: number } | null>(
    null,
  );
  const [full, setFull] = useState(false);
  const blobRef = useRef<Blob | null>(null);
  const kind: ShareKind = style === "row" ? "row" : format;
  const scale = phone
    ? 3
    : Math.max(2, Math.min(4, Math.round((width / BASE[kind]) * 24) / 10));

  useEffect(() => {
    setDone(null);
    setErr("");
  }, [b, style, format, amounts, width]);
  useEffect(() => {
    setWidth(startWidth(kind));
  }, [kind]);
  // the image: preview and export are the same PNG. The shown URL is only
  // revoked once a newer image has replaced it (Safari re-reads <img> blobs).
  const bRef = useRef(b);
  bRef.current = b;
  const shownUrl = useRef("");
  const sig = b
    ? `${keyOf(b)}|${b.result}|${b.profit}|${b.amount}|${b.odds}|${b.logoTeam1}|${b.logoTeam2}`
    : "";
  const logoV = useLogoVersion();
  useEffect(() => {
    const cur = bRef.current;
    if (!cur) return;
    let alive = true;
    blobRef.current = null; // copy/save draw afresh until the new PNG is ready
    (async () => {
      try {
        const canvas = await drawShare(cur, kind, amounts, scale);
        const blob = await toPng(canvas);
        if (!alive) return;
        blobRef.current = blob;
        const url = URL.createObjectURL(blob);
        const prev = shownUrl.current;
        shownUrl.current = url;
        setPng({ url, w: canvas.width, h: canvas.height });
        if (prev) window.setTimeout(() => URL.revokeObjectURL(prev), 4000);
      } catch (e) {
        if (import.meta.env.DEV) console.warn("[share draw]", e);
        if (alive) setErr("Не вдалося підготувати зображення.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [sig, kind, amounts, scale, logoV]);
  useEffect(
    () => () => {
      const u = shownUrl.current;
      if (u) window.setTimeout(() => URL.revokeObjectURL(u), 4000);
      shownUrl.current = "";
    },
    [],
  );
  // a blob that the browser won't show: fall back to a data: URL
  const onImgError = () => {
    const blob = blobRef.current;
    if (!blob || !png || png.url.startsWith("data:")) return;
    const fr = new FileReader();
    fr.onload = () =>
      typeof fr.result === "string" &&
      setPng((p) => (p ? { ...p, url: fr.result as string } : p));
    fr.readAsDataURL(blob);
  };

  if (!b)
    return (
      <Dialog open={false}>
        <span />
      </Dialog>
    );
  const [t1, t2] = teamsOf(b);
  const name = `matchiq-${kind}-${b.result.toLowerCase()}.png`;
  const blobNow = async () =>
    blobRef.current || toPng(await drawShare(b, kind, amounts, 3));

  const copy = async () => {
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined")
        throw new Error("clipboard");
      // Safari wants write() in the same tap: the PNG is already prepared.
      const ready = blobRef.current;
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": ready || blobNow() }),
      ]);
      setDone("copy");
    } catch (e) {
      if (import.meta.env.DEV) console.warn("[share copy]", e);
      // the full-screen image can be copied with a long press
      if (phone || isIOS()) setFull(true);
      else setErr("Не вдалося скопіювати. Спробуйте завантажити PNG.");
    } finally {
      setBusy(false);
    }
  };
  const download = async () => {
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const blob = await blobNow();
      const file = new File([blob], name, { type: "image/png" });
      const nav = navigator as Navigator & {
        canShare?: (d: { files: File[] }) => boolean;
      };
      if (
        (phone || isIOS()) &&
        nav.share &&
        nav.canShare?.({ files: [file] })
      ) {
        try {
          await nav.share({ files: [file], title: "MatchIQ" });
          setDone("download");
        } catch (e) {
          if ((e as Error)?.name !== "AbortError") setFull(true);
        }
      } else if (isIOS()) {
        setFull(true);
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.download = name;
        a.href = url;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 10000);
        setDone("download");
      }
    } catch (e) {
      if (import.meta.env.DEV) console.warn("[share download]", e);
      setErr(
        "Не вдалося зберегти. Відкрийте зображення на весь екран і збережіть звідти.",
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
  const shownW = phone
    ? kind === "square"
      ? "80%"
      : "100%"
    : Math.min(kind === "square" ? Math.min(width, 520) : width, 860);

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
            <div className="mq4j-sh-prev">
              {png ? (
                <button
                  type="button"
                  className="mq4j-sh-img"
                  style={{ width: shownW }}
                  aria-label="Відкрити зображення на весь екран"
                  onClick={() => setFull(true)}
                >
                  <img
                    src={png.url}
                    alt="Прев’ю квитка"
                    draggable={false}
                    onError={onImgError}
                  />
                  <span className="mq4j-sh-zoom" aria-hidden="true">
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    >
                      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                    </svg>
                  </span>
                </button>
              ) : (
                <span className="mq4j-sh-wait" aria-busy="true" />
              )}
            </div>
            <div className="mq4j-sh-ctl">
              <span className={phone ? "mq4j-sh-two" : "mq4j-sh-col"}>
                {seg("Стиль", style, setStyle, [
                  ["ticket", "Квиток"],
                  ["row", "Рядок"],
                ])}
                {seg("Формат", format, setFormat, [
                  [
                    "horizontal",
                    phone ? "Гориз." : "Горизонтальний",
                    style === "row",
                  ],
                  ["square", "Квадрат", style === "row"],
                ])}
              </span>
              {!phone && (
                <span className="mq4j-sh-f">
                  <span className="mq4j-row">
                    <span className="mq4j-lab">Розмір квитка</span>
                    <span className="mq4j-sh-px">
                      <b>{width} px</b>
                      <button
                        type="button"
                        onClick={() => setWidth(startWidth(kind))}
                      >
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
                    {amounts
                      ? `Сума ставки й прибуток у ${curOf(b) === "USD" ? "доларах" : "гривнях"}`
                      : "Суми приховано — лишаються коефіцієнт і результат"}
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
            <span className="mq4j-mut">
              PNG · {png ? `${png.w} × ${png.h}` : "…"} · без особистих даних
            </span>
          )}
          <button
            type="button"
            className="mq4p-btn is-outline"
            disabled={busy || !png}
            onClick={() => void copy()}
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
            disabled={busy || !png}
            onClick={() => void download()}
          >
            {busy
              ? "Готуємо PNG…"
              : done === "download"
                ? phone
                  ? "Готово"
                  : "Завантажено"
                : phone
                  ? "Зберегти PNG"
                  : "Завантажити PNG"}
          </button>
        </div>
      </SwipeSheet>
      <DialogPrimitive.Root open={full && !!png} onOpenChange={setFull}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="mq4j-fs-ov" />
          <DialogPrimitive.Content className="mq4j-fs">
            <DialogPrimitive.Title className="mq4t-sr">
              Зображення запису
            </DialogPrimitive.Title>
            {png && (
              <img src={png.url} alt="Квиток MatchIQ" onError={onImgError} />
            )}
            <DialogPrimitive.Description className="mq4j-fs-hint">
              {phone || isIOS()
                ? "Натисніть і утримуйте зображення — «Зберегти в Фото» або «Скопіювати»"
                : "Клацніть правою кнопкою, щоб зберегти або скопіювати"}
            </DialogPrimitive.Description>
            <DialogPrimitive.Close className="mq4j-fs-x" aria-label="Закрити">
              ✕
            </DialogPrimitive.Close>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </Dialog>
  );
}
