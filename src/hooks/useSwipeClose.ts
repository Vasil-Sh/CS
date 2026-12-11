import { useCallback, useRef } from "react";

/**
 * Bottom sheets on phones: drag down to close (Анімації · навігація · 03).
 * Attach the returned ref to the sheet. The drag starts only when the sheet is
 * scrolled to the top and the finger moves down; past 90 px (or a quick flick)
 * the sheet closes, otherwise it springs back.
 */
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
    const isPhone = () => window.matchMedia("(max-width: 640px)").matches;

    const onStart = (e: TouchEvent) => {
      if (!isPhone() || e.touches.length !== 1) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [data-no-swipe]")) return;
      if (el.scrollTop > 0) return;
      startY = e.touches[0].clientY;
      startT = Date.now();
      dy = 0;
      active = true;
    };
    const onMove = (e: TouchEvent) => {
      if (!active) return;
      dy = e.touches[0].clientY - startY;
      if (dy <= 0) {
        el.style.transform = "";
        return;
      }
      if (e.cancelable) e.preventDefault();
      el.style.transition = "none";
      el.style.transform = `translateY(${dy}px)`;
    };
    const onEnd = () => {
      if (!active) return;
      active = false;
      const fast = dy > 40 && Date.now() - startT < 220;
      el.style.transition = "transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)";
      if (dy > 90 || fast) {
        el.style.transform = "translateY(100%)";
        window.setTimeout(() => close.current(), 160);
      } else {
        el.style.transform = "";
      }
    };
    // Клавіатура на iOS: шторка стоїть одразу над нею, без порожнечі між ними.
    el.setAttribute("data-kb", "");
    const vv = window.visualViewport;
    const onVV = () => {
      if (!vv) return;
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      el.style.setProperty("--kb", `${Math.round(kb)}px`);
    };
    vv?.addEventListener("resize", onVV);
    vv?.addEventListener("scroll", onVV);
    onVV();
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    cleanup.current = () => {
      vv?.removeEventListener("resize", onVV);
      vv?.removeEventListener("scroll", onVV);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, []);
}
