/**
 * The MatchIQ «iQ» mark: white letters with a mint dot and Q tail, drawn on
 * a 256 grid so it fills the blue rounded tile it sits in. `small` is the
 * heavier cut for 16–32 px. Source files: the logo kit (matchiq-symbol*.svg).
 */

const PARTS: [string, string, string][] = [
  [
    "iq-st",
    "#fff",
    "M53 96H53A15 15 0 0 1 68 111V175A15 15 0 0 1 53 190H53A15 15 0 0 1 38 175V111A15 15 0 0 1 53 96z",
  ],
  [
    "iq-rn",
    "#fff",
    "M80 128a64 64 0 1 0 128 0a64 64 0 1 0 -128 0zM110 128a34 34 0 1 0 68 0a34 34 0 1 0 -68 0z",
  ],
  [
    "iq-tl",
    "#3ddc84",
    "M153.39 162.61L193.39 202.61A15 15 0 0 0 214.61 181.39L174.61 141.39A15 15 0 0 0 153.39 162.61z",
  ],
  ["iq-dt", "#3ddc84", "M36 64a17 17 0 1 0 34 0a17 17 0 1 0 -34 0z"],
];
const PARTS_S: [string, string, string][] = [
  [
    "iq-st",
    "#fff",
    "M53 96H53A18 18 0 0 1 71 114V172A18 18 0 0 1 53 190H53A18 18 0 0 1 35 172V114A18 18 0 0 1 53 96z",
  ],
  [
    "iq-rn",
    "#fff",
    "M79 128a65 65 0 1 0 130 0a65 65 0 1 0 -130 0zM115 128a29 29 0 1 0 58 0a29 29 0 1 0 -58 0z",
  ],
  [
    "iq-tl",
    "#3ddc84",
    "M151.27 164.73L191.27 204.73A18 18 0 0 0 216.73 179.27L176.73 139.27A18 18 0 0 0 151.27 164.73z",
  ],
  ["iq-dt", "#3ddc84", "M32 62a21 21 0 1 0 42 0a21 21 0 1 0 -42 0z"],
];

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
      {/* four parts, so the splash can animate each one («Збірка») */}
      {(small ? PARTS_S : PARTS).map(([cls, fill, d]) => (
        <path key={cls} className={cls} fill={fill} fillRule="evenodd" d={d} />
      ))}
    </svg>
  );
}
