/* iOS збільшує сторінку при фокусі на полі з шрифтом < 16px.
       maximum-scale=1 це прибирає, а щипок для збільшення в iOS лишається. */
if (
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
) {
  document
    .querySelector('meta[name="viewport"]')
    .setAttribute(
      "content",
      "width=device-width, initial-scale=1.0, maximum-scale=1, viewport-fit=cover",
    );
}
