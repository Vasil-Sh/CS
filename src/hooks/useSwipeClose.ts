import { useCallback, useRef } from "react";

/**
 * Bottom sheets on phones (Анімації · навігація · 03):
 * - drag down to close — the sheet follows the finger; past 90 px (or a quick
 *   flick) it closes, otherwise it springs back;
 * - with the iOS keyboard open the sheet sits right above the keyboard
 *   (`--kb`), and tall sheets with a search field fill the visible area.
 *
 * The sheet styles fix `transform` with !important, so the drag moves the
 * sheet through `bottom` (CSS variables `--kb` and `--drag`, see index.css).
 */
/** Scroll the block with the focused field so that the field is in its middle. */
function showFocused(sheet: HTMLElement) {
  const field = document.activeElement as HTMLElement | null;
  if (!field?.matches("input, textarea, select") || !sheet.contains(field))
    return;
  for (
    let n = field.parentElement;
    n && n !== sheet.parentElement;
    n = n.parentElement
  ) {
    if (n.scrollHeight <= n.clientHeight + 1) continue;
    if (!/auto|scroll/.test(getComputedStyle(n).overflowY)) continue;
    const box = n.getBoundingClientRect();
    const f = field.getBoundingClientRect();
    n.scrollTop += f.top + f.height / 2 - (box.top + box.height / 2);
    return;
  }
}

export function useSwipeClose(onClose: () => void) {
  const cleanup = useRef<(() => void) | null>(null);
  const close = useRef(onClose);
  close.current = onClose;

  return useCallback((el: HTMLElement | null) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!el) return;
    let startY = 0;
    let startT = 0;
    let dy = 0;
    let active = false;
    let dragging = false;
    const isPhone = () => window.matchMedia("(max-width: 640px)").matches;
    const setDrag = (px: number, animate: boolean) => {
      el.style.transition = animate
        ? "bottom 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)"
        : "none";
      el.style.setProperty("--drag", `${Math.max(0, px)}px`);
    };

    // iOS keyboard
    el.setAttribute("data-kb", "");
    const vv = window.visualViewport;
    let lastKb = 0;
    let timer = 0;
    // after the sheet has shrunk to the space above the keyboard
    const reveal = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (el.hasAttribute("data-kb-open")) showFocused(el);
      }, 60);
    };
    const onVV = () => {
      if (!vv) return;
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      el.style.setProperty("--kb", `${Math.round(kb)}px`);
      el.style.setProperty("--vvt", `${Math.round(vv.offsetTop)}px`);
      el.toggleAttribute("data-kb-open", kb > 80);
      // only when the keyboard changes: the user may scroll away meanwhile
      if (Math.abs(kb - lastKb) > 20) reveal();
      lastKb = kb;
    };
    el.addEventListener("focusin", reveal);
    vv?.addEventListener("resize", onVV);
    vv?.addEventListener("scroll", onVV);
    onVV();

    const onStart = (e: TouchEvent) => {
      if (!isPhone() || e.touches.length !== 1) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [data-no-swipe]")) return;
      // inside a scrolled list: let it scroll; from the top or the handle: drag
      const onHandle = !!t.closest(".mq-grab");
      if (!onHandle) {
        // the sheet itself or a scrolling block inside it is scrolled down
        for (
          let n: HTMLElement | null = t;
          n && n !== el.parentElement;
          n = n.parentElement
        )
          if (n.scrollTop > 0) return;
      }
      startY = e.touches[0].clientY;
      startT = Date.now();
      dy = 0;
      active = true;
      dragging = false;
    };
    const onMove = (e: TouchEvent) => {
      if (!active) return;
      dy = e.touches[0].clientY - startY;
      if (!dragging) {
        if (dy < 6) {
          if (dy < -6) active = false; // scrolling up the content
          return;
        }
        dragging = true;
      }
      if (e.cancelable) e.preventDefault();
      setDrag(dy, false);
    };
    const onEnd = () => {
      if (!active) return;
      active = false;
      if (!dragging) return;
      const fast = dy > 40 && Date.now() - startT < 220;
      if (dy > 90 || fast) {
        setDrag(el.offsetHeight + 40, true);
        window.setTimeout(() => close.current(), 180);
      } else {
        setDrag(0, true);
      }
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    cleanup.current = () => {
      window.clearTimeout(timer);
      el.removeEventListener("focusin", reveal);
      vv?.removeEventListener("resize", onVV);
      vv?.removeEventListener("scroll", onVV);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, []);
}
