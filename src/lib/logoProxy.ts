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
