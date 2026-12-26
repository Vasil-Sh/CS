import { finishedTooEarly } from "@/lib/matchTypes";
// CS2 API Service
// Fetches match data from MatchIQ backend proxy (tips.gg scraper).

import type { BaseApiMatch } from "./matchTypes";
import { absoluteApiUrl, ownLogo } from "./logoProxy";
export { ApiError } from "./matchTypes";

export type ApiMatch = BaseApiMatch;

const API_BASE = import.meta.env.VITE_API_URL || "/api";

const MATCHES_CACHE_KEY = "cs2_matches_cache_v13";
const MATCHES_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

/** Rewrite external logo URLs — backend already proxies all logos.
 *  Backend returns /api/v1/cs2-matches/logo/external/{b64} for ALL sources.
 *  Just pass through (already proxied) or return null for invalid. */
function proxyLogoUrl(url: string | null): string | null {
  if (!url) return null;
  // Already proxied by backend — but «/api/…» must point at the backend's
  // host: on the deployed site a relative path lands on the frontend
  if (url.startsWith("/api/")) return absoluteApiUrl(url);
  // Fallback: encode as base64url if somehow unprocessed
  const prefix = import.meta.env.VITE_API_URL || "/api";
  const encoded = btoa(url)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${prefix}/v1/cs2-matches/logo/external/${encoded}`;
}

/** Simple string hash for stable IDs across reloads */
function stringHash(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = ((hash << 5) - hash + s.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/**
 * Convert tips.gg CS2 match format (TipsGgMatch) to unified ApiMatch format.
 * Backend returns tips.gg JSON-LD fields; frontend expects BaseApiMatch shape.
 */
function tipsGgToApiMatch(m: Record<string, unknown>): ApiMatch {
  // Use backend `id` directly as the slug for live-score matching.
  // Backend now sends slugs (team1-vs-team2) for both cstest and tips.gg sources,
  // which exactly matches tips.gg live-score IDs.
  const csSlug = String(m.id || "");
  const link = String(m.link || "");

  const raw1 = (m.logoTeam1 as string | null) ?? null;
  const logo1 = ownLogo(String(m.nameTeam1 || ""), raw1);
  const strange1 = !!raw1 && !logo1;
  const raw2 = (m.logoTeam2 as string | null) ?? null;
  const logo2 = ownLogo(String(m.nameTeam2 || ""), raw2);
  const strange2 = !!raw2 && !logo2;
  return {
    id: stringHash(String(m.id || m.link || "")),
    date: String(m.startDate || String(m.date) || ""),
    link,
    type: String(m.type || "BO3"),
    score1: (m.score1 as number | null) ?? null,
    score2: (m.score2 as number | null) ?? null,
    stars: (m.tipsCount as number) || 0,
    nameTeam1: String(m.nameTeam1 || ""),
    nameTeam2: String(m.nameTeam2 || ""),
    lastChangeDateTeam1: null,
    lastChangeDateTeam2: null,
    // the rank comes from the same file as the logo
    positionTeam1: strange1
      ? null
      : ((m.positionTeam1 as number | null) ?? null),
    // the rank comes from the same file as the logo
    positionTeam2: strange2
      ? null
      : ((m.positionTeam2 as number | null) ?? null),
    logoTeam1: proxyLogoUrl(logo1),
    logoTeam2: proxyLogoUrl(logo2),
    tournamentLogo: proxyLogoUrl(m.tournamentLogo as string | null),
    predictionPercentTeam1: (m.pred1 as number) ?? null,
    predictionPercentTeam2: (m.pred2 as number) ?? null,
    predictionSource:
      m.predictionSource === "hltv-votes" ? "hltv-votes" : undefined,
    bettingCoefficientTeam1: (m.coeff1 as number | null) ?? null,
    bettingCoefficientTeam2: (m.coeff2 as number | null) ?? null,
    tournament: String(m.tournament || ""),
    stage: String(m.stage || ""),
    status: (m.status as "upcoming" | "live" | "finished") || "upcoming",
    cs2Slug: csSlug,
    isCustom: (m.isCustom as boolean) ?? false,
    formTeam1: m.formTeam1 as string | undefined,
    formTeam2: m.formTeam2 as string | undefined,
    formWins1: m.formWins1 as number | undefined,
    formLosses1: m.formLosses1 as number | undefined,
    formStreak1: m.formStreak1 as number | undefined,
    formLast1: m.formLast1 as string | undefined,
    formWins2: m.formWins2 as number | undefined,
    formLosses2: m.formLosses2 as number | undefined,
    formStreak2: m.formStreak2 as number | undefined,
    formLast2: m.formLast2 as string | undefined,
  };
}

/** Stale-while-revalidate: return cached data instantly, fetch fresh in background */
export async function fetchTodaysAndUpcomingMatches(
  forceRefresh = false,
  onUpdate?: (matches: ApiMatch[]) => void,
): Promise<ApiMatch[]> {
  // Serve cache instantly (stale-while-revalidate)
  // Guard: treat empty array as no-cache ([] is truthy in JS!)
  if (!forceRefresh) {
    const cached = getCache();
    if (cached && cached.length > 0) {
      // Background refresh
      (async () => {
        try {
          const fresh = await fetchFreshMatches();
          if (fresh.length > 0) {
            setCache(fresh);
            onUpdate?.(fresh);
          }
        } catch {
          /* silent */
        }
      })();
      return cached;
    }
  }

  // No cache or forced refresh — retry on empty (backend cold start)
  const maxRetries = 4;
  const retryDelays = [3000, 6000, 12000, 24000]; // 3s, 6s, 12s, 24s

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const fresh = await fetchFreshMatches(forceRefresh);
      if (fresh.length > 0) {
        setCache(fresh);
        onUpdate?.(fresh);
        return fresh;
      }
      // Empty response — backend may still be warming up
      if (attempt < maxRetries) {
        console.log(
          `csApi: empty response, retrying in ${retryDelays[attempt] / 1000}s (${attempt + 1}/${maxRetries})`,
        );
        await new Promise((r) => setTimeout(r, retryDelays[attempt]));
      }
    } catch {
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, retryDelays[attempt]));
      }
    }
  }

  // All retries exhausted — serve stale cache or empty
  return getStaleCache();
}

function getCache(): ApiMatch[] | null {
  try {
    const cached = localStorage.getItem(MATCHES_CACHE_KEY);
    if (cached) {
      const { data, ts } = JSON.parse(cached);
      if (Date.now() - ts < MATCHES_CACHE_TTL) return data as ApiMatch[];
    }
  } catch {
    /* ignore */
  }
  return null;
}

function getStaleCache(): ApiMatch[] {
  try {
    const cached = localStorage.getItem(MATCHES_CACHE_KEY);
    if (cached) return JSON.parse(cached).data as ApiMatch[];
  } catch {
    /* ignore */
  }
  return [];
}

function setCache(data: ApiMatch[]): void {
  try {
    localStorage.setItem(
      MATCHES_CACHE_KEY,
      JSON.stringify({ data, ts: Date.now() }),
    );
  } catch {
    /* ignore */
  }
}

async function fetchFreshMatches(forceRefresh = false): Promise<ApiMatch[]> {
  const path = forceRefresh
    ? `${API_BASE}/v1/cs2-matches?refresh=true`
    : `${API_BASE}/v1/cs2-matches`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  const response = await fetch(path, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal: controller.signal,
    cache: "no-store",
  });
  clearTimeout(timeout);

  if (!response.ok) {
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }

  const raw: Record<string, unknown>[] = await response.json();
  if (!Array.isArray(raw)) {
    console.warn("csApi: expected array, got", typeof raw);
    return [];
  }

  // Convert backend TipsGgMatch format to unified ApiMatch format
  return raw.map(tipsGgToApiMatch);
}

/**
 * Determine match format from the API type field
 * e.g. "bo3", "bo3 (Online)", "bo3 (LAN)", "def" -> Bo3, Bo1, etc.
 */
export function parseMatchType(type: string): "Bo1" | "Bo2" | "Bo3" | "Bo5" {
  const lower = type.toLowerCase();
  if (lower.includes("bo5")) return "Bo5";
  if (lower.includes("bo3")) return "Bo3";
  if (lower.includes("bo2")) return "Bo2";
  if (lower.includes("bo1")) return "Bo1";
  if (lower === "def") return "Bo1";
  return "Bo3";
}

/**
 * Extract context info (Online/LAN) from type field
 */
export function parseMatchContext(type: string, link: string): string {
  // Extract tournament name from link
  // e.g. "/matches/2391036/3dmax-vs-astralis-esl-pro-league-season-23-stage-1"
  const parts = link.split("/");
  const slug = parts[parts.length - 1] || "";

  // Find the part after team names (after second team name)
  // Format: team1-vs-team2-tournament-name
  const vsIndex = slug.indexOf("-vs-");
  let tournamentSlug = "";
  if (vsIndex !== -1) {
    const afterVs = slug.substring(vsIndex + 4);
    // Skip team2 name - find the first segment that looks like a tournament
    const segments = afterVs.split("-");
    // Skip first few segments (team2 name), find where tournament starts
    // Heuristic: tournament names usually have keywords like "esl", "blast", "iem", "cct", etc.
    const tournamentKeywords = [
      "esl",
      "blast",
      "iem",
      "cct",
      "betboom",
      "nodwin",
      "izi",
      "stake",
      "exort",
      "european",
    ];
    let startIdx = 0;
    for (let i = 0; i < segments.length; i++) {
      if (
        tournamentKeywords.some((kw) => segments[i].toLowerCase().includes(kw))
      ) {
        startIdx = i;
        break;
      }
      // If we've gone past 3 segments without finding a keyword, assume the rest is tournament
      if (i >= 2) {
        startIdx = i;
        break;
      }
    }
    tournamentSlug = segments.slice(startIdx).join(" ");
  }

  // Capitalize first letters
  const tournament = tournamentSlug
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  // Add Online/LAN tag
  const lower = type.toLowerCase();
  let mode = "";
  if (lower.includes("lan")) mode = "LAN";
  else if (lower.includes("online")) mode = "Online";

  if (tournament && mode) return `${tournament} — ${mode}`;
  if (tournament) return tournament;
  if (mode) return mode;
  return type;
}

/**
 * Determine tier based on tournament name (fallback when no ranking data).
 * Recognizes major/premier tournaments vs smaller/regional events.
 */
const T1_TOURNAMENTS = [
  /major/i,
  /blast/i,
  /iem\s/i,
  /esl\spro\sleague/i,
  /pgl/i,
  /thunderpick\sworld/i,
  /cct\sglobal/i,
  /pinnacle\scup/i,
  /yalla\scompass/i,
  /skyesports\schampionship/i,
];
const T2_TOURNAMENTS = [
  /cct\s/i,
  /cct\s(?!global)/i,
  /esl\schallenger/i,
  /esea\sadvanced/i,
  /esea\smain/i,
  /elite\sseries/i,
  /hellcase\scup/i,
  /tipsport/i,
  /frag/i,
  /dust2/i,
  /esportal/i,
  /ace\sx/i,
  /united\s/i,
  /european\spro\sleague/i,
  /paragon/i,
];

export function determineTierFromTournament(
  tournament: string | null | undefined,
): "tier1" | "tier2" | "tier3" | null {
  if (!tournament) return null;
  if (T1_TOURNAMENTS.some((r) => r.test(tournament))) return "tier1";
  if (T2_TOURNAMENTS.some((r) => r.test(tournament))) return "tier2";
  return "tier3";
}

/**
 * Determine tier based on team positions, with tournament name fallback.
 */
export function determineTier(
  pos1: number | null | undefined,
  pos2: number | null | undefined,
  tournament?: string | null,
): "tier1" | "tier2" | "tier3" | null {
  if (pos1 == null && pos2 == null) {
    return determineTierFromTournament(tournament);
  }
  const bestPos = Math.min(pos1 ?? 999, pos2 ?? 999);
  if (bestPos <= 20) return "tier1";
  if (bestPos <= 50) return "tier2";
  // Fallback to tournament name if positions are high (tier3 teams but could be in a T1 event)
  if (tournament && bestPos >= 999)
    return determineTierFromTournament(tournament);
  return "tier3";
}

/**
 * Determine which team is the favorite based on positions (lower = better)
 */
export function determineFavorite(
  team1: string,
  team2: string,
  pos1: number | null,
  pos2: number | null,
): string {
  const p1 = pos1 ?? 999;
  const p2 = pos2 ?? 999;
  return p1 <= p2 ? team1 : team2;
}

/**
 * Check if a match is live (has started but not finished)
 */
export function isMatchLive(match: ApiMatch): boolean {
  const matchDate = new Date(match.date);
  const now = new Date();
  if (matchDate > now) return false;
  const totalNeeded = getTotalMapsNeeded(match.type);
  // BO2: if both maps played (sum=2), it's done (either 2-0 win or 1-1 draw)
  // BO1/BO3/BO5: if score sum reached total maps, it's done
  const score1 = match.score1 ?? 0;
  const score2 = match.score2 ?? 0;
  return score1 + score2 < totalNeeded;
}

/**
 * Check if match is finished
 */
export function isMatchFinished(match: ApiMatch): boolean {
  const totalNeeded = getTotalMapsNeeded(match.type);
  const winsNeeded = Math.ceil(totalNeeded / 2);
  const score1 = match.score1 ?? 0;
  const score2 = match.score2 ?? 0;
  // BO2: win=2 maps, or draw=1-1 when both maps played
  if (totalNeeded === 2) {
    return score1 >= 2 || score2 >= 2 || score1 + score2 >= 2;
  }
  return score1 >= winsNeeded || score2 >= winsNeeded;
}

function getTotalMapsNeeded(type: string): number {
  const lower = type.toLowerCase();
  if (lower.includes("bo5")) return 5;
  if (lower.includes("bo3")) return 3;
  if (lower.includes("bo2")) return 2;
  return 1;
}

/**
 * Get match status
 */
export function getMatchStatus(
  match: ApiMatch,
): "upcoming" | "live" | "finished" {
  if (finishedTooEarly(match)) return "upcoming";
  // Prefer backend-reported status (tips.gg knows better)
  if (match.status === "live" || match.status === "finished")
    return match.status;
  if (isMatchFinished(match)) return "finished";
  const matchDate = new Date(match.date);
  const now = new Date();
  if (matchDate <= now) return "live";
  return "upcoming";
}

const HLTV_BASE_URL = "https://www.hltv.org";

/** Build a full HLTV URL from an API link (may be relative or absolute). */
export function buildHltvUrl(
  link: string,
  team1?: string,
  team2?: string,
): string {
  if (!link) return "";
  if (link.startsWith("http://") || link.startsWith("https://")) {
    return link;
  }
  const path = link.startsWith("/") ? link : `/${link}`;
  // Relative match path → prepend HLTV base (numeric-ID links are direct matches)
  if (/^\/matches\/\d+/.test(path)) {
    return `${HLTV_BASE_URL}${path}`;
  }
  // Otherwise use search fallback from team names
  if (team1 && team2) {
    const q = encodeURIComponent(`${team1}+vs+${team2}`);
    return `${HLTV_BASE_URL}/search?query=${q}`;
  }
  return `${HLTV_BASE_URL}${path}`;
}
