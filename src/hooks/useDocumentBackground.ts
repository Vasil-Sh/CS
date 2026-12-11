import { useLayoutEffect } from "react";

/**
 * Dark v4 screens: <html> gets the base colour and <body> a fixed glow layer
 * (body.mq-dark-bg::before), so scrolling, iOS overscroll and the area under
 * the status bar all show one continuous background with no seams.
 *
 * Runs before paint (layout effect) and counts users, so swapping one dark
 * screen for another (splash → profile) never shows a white frame in between.
 */
let users = 0;
export function useDocumentBackground(color: string | null) {
  useLayoutEffect(() => {
    if (!color) return;
    const html = document.documentElement;
    const body = document.body;
    users += 1;
    html.style.backgroundColor = color;
    body.style.backgroundColor = "transparent";
    body.classList.add("mq-dark-bg");
    return () => {
      users -= 1;
      // Let the next dark screen (mounting in the same commit) keep the background.
      // a short delay: a lazy screen may take a moment to mount its own background
      window.setTimeout(() => {
        if (users > 0) return;
        html.style.backgroundColor = "";
        body.style.backgroundColor = "";
        body.classList.remove("mq-dark-bg");
      }, 250);
    };
  }, [color]);
}
