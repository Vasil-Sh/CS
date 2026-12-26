// Team logos for the journal: the same source as «Ризики» — the backend's
// /risky-teams/logos (a logo uploaded in the admin panel first, then the
// local stores). The record's own logo URL is the fallback.
import { createContext, useContext, useEffect, useState } from "react";
import type { Bet } from "@/types/betting";
import { googleSheetsRiskyTeamsService } from "@/lib/googleSheetsRiskyTeams";
import { normalizeGameForLogo, ownLogo, proxyLogoUrl } from "@/lib/logoProxy";
import { isExpress, teamsOf } from "./journalV4Model";

const STORE = "mq_team_logos_v1";
const TTL = 3 * 24 * 3600_000;
type Entry = { u: string | null; t: number };

const key = (name: string, game?: string | null) =>
  `${normalizeGameForLogo(game)}:${name.trim().toLowerCase()}`;

let cache: Record<string, Entry> | null = null;
const load = (): Record<string, Entry> => {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) || "{}");
    cache = raw && typeof raw === "object" ? raw : {};
  } catch {
    cache = {};
  }
  return cache!;
};
const save = () => {
  try {
    localStorage.setItem(STORE, JSON.stringify(load()));
  } catch {
    /* storage full or off */
  }
};
const inFlight = new Set<string>();

/** The admin/store logo for a team, proxied; undefined while unknown. */
export function knownLogo(
  name: string,
  game?: string | null,
): string | null | undefined {
  if (!name) return null;
  const e = load()[key(name, game)];
  if (!e) return undefined;
  return e.u ? proxyLogoUrl(ownLogo(name, e.u), game) : null;
}

type Want = { name: string; game?: string | null };
/** Resolve the logos of these teams once (cached for 3 days). */
export function useLogosFor(items: Want[]): number {
  const [version, setVersion] = useState(0);
  const sig = items.map((i) => key(i.name, i.game)).join("|");
  useEffect(() => {
    const now = Date.now();
    const store = load();
    const want = new Map<string, { name: string; game: string }>();
    items.forEach(({ name, game }) => {
      if (!name) return;
      const k = key(name, game);
      const e = store[k];
      if ((e && now - e.t < TTL) || inFlight.has(k) || want.has(k)) return;
      want.set(k, { name: name.trim(), game: normalizeGameForLogo(game) });
    });
    if (!want.size) return;
    const list = [...want.values()];
    want.forEach((_, k) => inFlight.add(k));
    Promise.all(
      (["cs2", "dota2"] as const).map((g) => {
        const part = list.filter((i) => i.game === g);
        return part.length
          ? googleSheetsRiskyTeamsService
              .resolveLogos(part)
              .then((map) => ({ g, part, map }))
          : null;
      }),
    )
      .then((res) => {
        const t = Date.now();
        let got = false;
        res.forEach((r) => {
          if (!r) return;
          r.part.forEach((i) => {
            if (!(i.name in r.map)) return; // the request failed: ask later
            store[key(i.name, r.g)] = { u: r.map[i.name] ?? null, t };
            got = true;
          });
        });
        if (got) {
          save();
          setVersion((v) => v + 1);
        }
      })
      .catch(() => {})
      .finally(() => want.forEach((_, k) => inFlight.delete(k)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return version;
}

/** Resolve the logos of every team in the records (cached for 3 days). */
export function useTeamLogos(bets: Bet[]): number {
  const items: Want[] = [];
  bets.forEach((b) => {
    if (isExpress(b)) return;
    teamsOf(b).forEach((name) => name && items.push({ name, game: b.game }));
  });
  return useLogosFor(items);
}

/** Bumps when logos arrive, so rows re-render with them. */
export const LogoVersion = createContext(0);
export const useLogoVersion = () => useContext(LogoVersion);
