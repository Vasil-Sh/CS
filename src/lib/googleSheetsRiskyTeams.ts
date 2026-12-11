// ═══════════════════════════════════════════
// Risky Teams — через backend API + fallback на Google Sheets CSV
// ═══════════════════════════════════════════

import { readRiskStatuses } from "@/components/risk/v4/riskModel";
import { api } from "./apiClient";

export interface RiskyTeamFromSheet {
  name: string;
  game: string;
  status: string;
  notes: string;
  _apiId?: number;
}

interface ApiRiskyTeam {
  id: number;
  name: string;
  game?: string;
  status?: string;
  notes?: string;
}

const STATUS_EMOJIS: Record<string, string> = {
  "🟥": "БАН",
  "🟨": "Під питанням",
  "🟩": "Надійна",
  "🟧": "Ризиковані",
  "🟦": "Стабільні",
  "⬜": "Неоцінена",
};

const GAMES = ["CS", "CS2", "CS:GO", "Dota2", "Дота", "Dota"];

/** Why a Google Sheets table could not be read. */
export class SheetError extends Error {
  constructor(public reason: "closed" | "missing" | "empty" | "network") {
    super(reason);
  }
}

/** Normalize game name from API/CSV to internal format: Dota2/Dota → Дота, CS2/CS:GO → CS */
function normalizeGame(game?: string): string {
  if (!game) return "CS";
  const g = game.toLowerCase().trim();
  if (g === "dota2" || g === "dota" || g === "дота") return "Дота";
  if (g === "cs2" || g === "cs:go" || g === "csgo" || g === "cs") return "CS";
  return game;
}

class GoogleSheetsRiskyTeamsService {
  /**
   * Fetch risky teams: try backend API first, fall back to Google Sheets CSV.
   */
  async fetchRiskyTeams(
    customSheetId?: string,
    sheetGid?: string,
  ): Promise<RiskyTeamFromSheet[]> {
    // 1. Try backend API
    if (!customSheetId) {
      try {
        const teams =
          await api.get<(ApiRiskyTeam & { id: number })[]>("/risky-teams");
        return teams.map((t) => ({
          name: t.name,
          game: normalizeGame(t.game),
          status: t.status || "Неоцінена",
          notes: t.notes || "",
          _apiId: t.id,
        }));
      } catch (err: unknown) {
        console.error(
          "[RiskyTeams] Failed to fetch from API:",
          (err as Error).message,
        );
      }
    }

    // 2. A user's own table: read its public CSV straight from Google Sheets.
    if (customSheetId) {
      try {
        const gidParam = sheetGid ? `&gid=${sheetGid}` : "";
        const url = `https://docs.google.com/spreadsheets/d/${customSheetId}/gviz/tq?tqx=out:csv${gidParam}`;
        let response: Response;
        try {
          response = await fetch(url, { credentials: "omit" });
        } catch {
          throw new SheetError("network");
        }
        const text = await response.text();
        // A closed table answers with Google's sign-in page (HTML), not CSV.
        if (!response.ok || /^\s*<(!doctype|html)/i.test(text))
          throw new SheetError(response.status === 404 ? "missing" : "closed");
        if (!text.trim()) throw new SheetError("empty");

        const rows = text.split("\n").filter((r) => r.trim());
        const parsed: RiskyTeamFromSheet[] = [];

        for (let i = 0; i < rows.length; i++) {
          // Skip header row if it looks like a header
          if (i === 0) {
            const firstCell = rows[i]
              .split(",")[0]
              ?.replace(/"/g, "")
              .trim()
              .toLowerCase();
            if (
              firstCell === "назва" ||
              firstCell === "команда" ||
              firstCell === "team" ||
              firstCell === "name"
            ) {
              continue;
            }
          }

          const columns = parseCSVRow(rows[i]);
          if (columns.length < 2) continue;

          const teamName = columns[0]?.replace(/"/g, "").trim();
          const statusCell = columns[1]?.replace(/"/g, "").trim();

          if (!teamName) continue;

          const { status, game, notes } = parseStatusCell(statusCell);

          parsed.push({
            name: teamName,
            game: normalizeGame(game),
            status,
            notes,
          });
        }

        if (import.meta.env.DEV)
          console.log(
            "[RiskyTeams] Loaded from Google Sheets:",
            parsed.length,
            "teams",
          );
        return parsed;
      } catch (err: unknown) {
        if (err instanceof SheetError) throw err;
        console.error(
          "[RiskyTeams] Failed to fetch from Google Sheets:",
          (err as Error).message,
        );
        throw new SheetError("network");
      }
    }

    return [];
  }

  /** Update a team (admin only) */
  async updateTeam(
    id: number,
    data: { name?: string; game?: string; status?: string; notes?: string },
  ): Promise<void> {
    try {
      await api.put(`/risky-teams/${id}`, {
        name: data.name,
        game: data.game ? normalizeGame(data.game) : undefined,
        status: data.status,
        notes: data.notes,
      });
    } catch {
      // API unavailable — ignore
    }
  }

  /** Add a team (admin only) — returns void */
  async addTeam(
    name: string,
    game?: string,
    status?: string,
    notes?: string,
  ): Promise<void> {
    await this.addTeamAndGet(name, game, status, notes);
  }

  /** Add a team (admin only) — returns the created team with id */
  async addTeamAndGet(
    name: string,
    game?: string,
    status?: string,
    notes?: string,
  ): Promise<{ id: number } | null> {
    try {
      const data = await api.post<{ id: number }>("/risky-teams", {
        name,
        game: normalizeGame(game),
        status: status || "",
        notes: notes || "",
      });
      return data;
    } catch {
      // API unavailable — ignore
      return null;
    }
  }

  /** Remove a team (admin only) */
  async removeTeam(id: number): Promise<void> {
    try {
      await api.delete(`/risky-teams/${id}`);
    } catch {
      // API unavailable — ignore
    }
  }

  /** Resolve a team logo URL by name + game via the backend logo fallback */
  async resolveLogo(name: string, game?: string): Promise<string | null> {
    const prefix =
      (game || "").toLowerCase().includes("dota") || game === "Дота"
        ? "dota2"
        : "cs2";
    try {
      const data = await api.get<{ url: string | null }>(
        `/risky-teams/logo?name=${encodeURIComponent(name)}&game=${prefix}`,
      );
      return data?.url ?? null;
    } catch {
      return null;
    }
  }

  /** Batch-resolve team logos (one request) → map keyed by name */
  async resolveLogos(
    items: { name: string; game?: string }[],
  ): Promise<Record<string, string | null>> {
    const map: Record<string, string | null> = {};
    const isDota = (g?: string) => /dota|дота/i.test(g || "");
    // The backend expects cs2 / dota2; ask in parts of 300 like the admin panel.
    for (let i = 0; i < items.length; i += 300) {
      const part = items.slice(i, i + 300).map((it) => ({
        name: it.name.trim(),
        game: isDota(it.game) ? "dota2" : "cs2",
      }));
      try {
        const data = await api.post<
          { name: string; game: string; url: string | null }[]
        >("/risky-teams/logos", part);
        for (const it of Array.isArray(data) ? data : []) {
          const src = items.find((x) => x.name.trim() === it.name);
          if (src) map[src.name] = it.url ?? null;
        }
      } catch {
        // API unavailable — keep what we have
      }
    }
    return map;
  }
}

/** Parse a CSV row that may contain quoted strings with commas */
function parseCSVRow(row: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/** Parse the B-column (status) cell: extract emoji→status, game, notes */
function parseStatusCell(cell: string): {
  status: string;
  game: string;
  notes: string;
} {
  let status = "";
  let game = "";
  let notes = cell;

  // Detect status from emoji
  for (const [emoji, label] of Object.entries(STATUS_EMOJIS)) {
    if (cell.startsWith(emoji) || cell.includes(emoji)) {
      status = label;
      notes = notes.replace(emoji, "").trim();
      break;
    }
  }

  // A registry status written as text: «Тільки LAN: …», «Не ставити, CS: …»
  if (!status) {
    const names = readRiskStatuses()
      .map((x) => x.name)
      .sort((a, b) => b.length - a.length);
    const lower = cell.toLowerCase();
    const hit = names.find((n) => lower.startsWith(n.toLowerCase()));
    if (hit) {
      status = hit;
      notes = notes
        .slice(hit.length)
        .replace(/^[\s:,·—-]+/, "")
        .trim();
    }
  }
  // If no emoji found, try text-based status
  if (!status) {
    const lower = cell.toLowerCase();
    if (lower.startsWith("бан")) status = "БАН";
    else if (lower.startsWith("ризиковані")) status = "Ризиковані";
    else if (lower.startsWith("під питанням")) status = "Під питанням";
    else if (lower.startsWith("стабільні")) status = "Стабільні";
    else if (lower.startsWith("нестабільні")) status = "Ризиковані";
    else if (lower.startsWith("обережно")) status = "Під питанням";
  }

  // Detect game
  for (const g of GAMES) {
    const idx = notes.toLowerCase().indexOf(g.toLowerCase());
    if (idx >= 0) {
      game =
        g === "CS:GO" ? "CS" : g === "Дота" ? "Дота" : g === "CS2" ? "CS" : g;
      // Remove game from notes
      notes = (
        notes.substring(0, idx) + notes.substring(idx + g.length)
      ).trim();
      // Clean up colons
      notes = notes.replace(/^[:\s]+/, "").trim();
      break;
    }
  }

  // Default game
  if (!game) game = "";

  return { status: status || "", game, notes };
}

export const googleSheetsRiskyTeamsService =
  new GoogleSheetsRiskyTeamsService();
