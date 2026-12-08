import { useEffect } from "react";

/**
 * Dark v4 screens: <html> gets the base colour and <body> a fixed glow layer
 * (body.mq-dark-bg::before), so scrolling, iOS overscroll and the area under
 * the status bar all show one continuous background with no seams.
 */
export function useDocumentBackground(color: string | null) {
  useEffect(() => {
    if (!color) return;
    const html = document.documentElement;
    const body = document.body;
    const prev = [html.style.backgroundColor, body.style.backgroundColor];
    html.style.backgroundColor = color;
    body.style.backgroundColor = "transparent";
    body.classList.add("mq-dark-bg");
    return () => {
      html.style.backgroundColor = prev[0];
      body.style.backgroundColor = prev[1];
      body.classList.remove("mq-dark-bg");
    };
  }, [color]);
}
