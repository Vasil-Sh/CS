// A logo that never shows a broken image: the initials stay underneath and the
// picture appears only once it has really loaded. An address that failed once
// is not tried again in this tab, the next one is tried instead.
import { useState, type ReactNode } from "react";
import { deadLogos, isFillerLogo } from "@/lib/logoProxy";

const okLogos = new Set<string>();

export function LogoImg({
  urls,
  fallback,
  className,
}: {
  urls: (string | null | undefined)[];
  fallback: ReactNode;
  className?: string;
}) {
  const [, redraw] = useState(0);
  const cur = urls.find(
    (u): u is string => !!u && !isFillerLogo(u) && !deadLogos.has(u),
  );
  const shown = !!cur && okLogos.has(cur);
  return (
    <>
      {!shown && fallback}
      {cur && (
        <img
          key={cur}
          className={className}
          src={cur}
          alt=""
          aria-hidden="true"
          style={shown ? undefined : { position: "absolute", opacity: 0 }}
          onLoad={(e) => {
            const img = e.currentTarget;
            // a 1-pixel or empty answer is no logo either
            if (img.naturalWidth < 8 || img.naturalHeight < 8)
              deadLogos.add(cur);
            else okLogos.add(cur);
            redraw((n) => n + 1);
          }}
          onError={() => {
            deadLogos.add(cur);
            redraw((n) => n + 1);
          }}
        />
      )}
    </>
  );
}
