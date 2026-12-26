import { sameTeam } from "./teamNameMatch";

/**
 * Shared logo URL proxy helper.
 *
 * The backend proxies external CDN logos at:
 *   /api/v1/{game}-matches/logo/external/{base64url}
 * where {game} is "cs2" or "dota2".
 *
 * Any URL already starting with /api/ is passed through untouched.
 * Raw external URLs are base64url-encoded and routed through the backend
 * (which avoids CORS + hotlink protection on tips.gg / HLTV CDNs).
 */

/** Normalize a game label ("CS2"/"Dota2"/"cs2"/"dota2"/"Дота"…) to "cs2"|"dota2". */
export function normalizeGameForLogo(game?: string | null): "cs2" | "dota2" {
  const g = (game || "").toLowerCase();
  if (g === "dota2" || g === "dota" || g === "дота") return "dota2";
  return "cs2";
}

/** The backend's origin when the API lives on another host (VITE_API_URL), else "". */
function apiOrigin(): string {
  const base = import.meta.env.VITE_API_URL as string | undefined;
  if (!base || !/^https?:\/\//i.test(base)) return "";
  try {
    return new URL(base).origin;
  } catch {
    return "";
  }
}

/** «/api/…» paths from the backend point at the backend, not at this site. */
export function absoluteApiUrl(url: string): string {
  return url.startsWith("/api/") ? `${apiOrigin()}${url}` : url;
}

export function proxyLogoUrl(
  url: string | null | undefined,
  game?: string | null,
): string | null {
  if (!url) return null;
  if (url.startsWith("/api/")) return absoluteApiUrl(url);
  const prefix = normalizeGameForLogo(game);
  const encoded = btoa(url)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return absoluteApiUrl(`/api/v1/${prefix}-matches/logo/external/${encoded}`);
}

/** The original address behind a proxied «…/logo/external/{base64url}» path. */
export function logoOrigin(url: string): string {
  const m = url.match(/\/logo\/external\/([A-Za-z0-9_-]+)/);
  if (!m) return url;
  try {
    const b = m[1].replace(/-/g, "+").replace(/_/g, "/");
    return atob(b + "=".repeat((4 - (b.length % 4)) % 4));
  } catch {
    return url;
  }
}

/** Source placeholders («?» squares, «filler» logos) are no logo at all. */
export function isFillerLogo(url: string | null | undefined): boolean {
  if (!url) return true;
  if (url.startsWith("data:")) return false;
  const o = logoOrigin(url).toLowerCase();
  return /filler|placeholder|no[-_]?logo|noimage|default[-_]?logo|unknown|question|\/logo_?\.png|team[-_]?logo[-_]?default/.test(
    o,
  );
}

/** Addresses that already failed to load in this tab: never try them again
 * (a retried broken image shows the browser's «?» square on iPhone). */
export const deadLogos = new Set<string>();

/** The logo unless it is another team's file from the logo pack: the backend
 *  used to find files by any part of the name («frOGlings» got the logo of OG),
 *  and such addresses are saved in records too. */
export function ownLogo(
  name: string | null | undefined,
  url: string | null | undefined,
): string | null {
  if (!url) return null;
  const m = url.match(/\/logo\/(?:local|dota2local)\/([^/?#]+)/);
  if (!m || !name) return url;
  let file = m[1];
  try {
    file = decodeURIComponent(file);
  } catch {
    /* not encoded */
  }
  const pack = file
    .replace(/\.\w+$/, "")
    .replace(/^\d+_/, "")
    .replace(/_/g, " ");
  return sameTeam(name, pack) ? url : null;
}
