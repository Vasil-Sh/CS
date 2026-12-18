/**
 * The MatchIQ «iQ» mark: white letters with a mint dot and Q tail, drawn on
 * a 256 grid so it fills the blue rounded tile it sits in. `small` is the
 * heavier cut for 16–32 px. Source files: the logo kit (matchiq-symbol*.svg).
 */
const WHITE =
  "M53 96H53A15 15 0 0 1 68 111V175A15 15 0 0 1 53 190H53A15 15 0 0 1 38 175V111A15 15 0 0 1 53 96zM80 128a64 64 0 1 0 128 0a64 64 0 1 0 -128 0zM110 128a34 34 0 1 0 68 0a34 34 0 1 0 -68 0z";
const MINT =
  "M153.39 162.61L193.39 202.61A15 15 0 0 0 214.61 181.39L174.61 141.39A15 15 0 0 0 153.39 162.61zM36 64a17 17 0 1 0 34 0a17 17 0 1 0 -34 0z";
const WHITE_S =
  "M53 96H53A18 18 0 0 1 71 114V172A18 18 0 0 1 53 190H53A18 18 0 0 1 35 172V114A18 18 0 0 1 53 96zM79 128a65 65 0 1 0 130 0a65 65 0 1 0 -130 0zM115 128a29 29 0 1 0 58 0a29 29 0 1 0 -58 0z";
const MINT_S =
  "M151.27 164.73L191.27 204.73A18 18 0 0 0 216.73 179.27L176.73 139.27A18 18 0 0 0 151.27 164.73zM32 62a21 21 0 1 0 42 0a21 21 0 1 0 -42 0z";

export function IqMark({
  small = false,
  className,
}: {
  small?: boolean;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width="100%"
      height="100%"
      viewBox="0 0 256 256"
      aria-hidden="true"
      focusable="false"
    >
      <path fill="#fff" fillRule="evenodd" d={small ? WHITE_S : WHITE} />
      <path fill="#3ddc84" d={small ? MINT_S : MINT} />
    </svg>
  );
}
