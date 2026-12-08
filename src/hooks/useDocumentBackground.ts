import { useEffect } from "react";

/**
 * Paints <html> and <body> for a dark screen, so iOS overscroll, the area
 * under the status bar and short pages never show the light app background.
 */
export function useDocumentBackground(color: string | null) {
  useEffect(() => {
    if (!color) return;
    const html = document.documentElement;
    const body = document.body;
    const prev = [html.style.backgroundColor, body.style.backgroundColor];
    html.style.backgroundColor = color;
    body.style.backgroundColor = color;
    return () => {
      html.style.backgroundColor = prev[0];
      body.style.backgroundColor = prev[1];
    };
  }, [color]);
}
