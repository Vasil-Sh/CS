import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { Bet } from "@/types/betting";
import {
  DEFAULT_STATUSES,
  checkBet,
  migrateStatus,
  sideOf,
  teamStats,
} from "@/components/risk/v4/riskModel";
import RiskV4 from "@/components/risk/v4/RiskV4";

const bets: Bet[] = [
  {
    id: "1",
    match: "NAVI vs Liquid",
    betType: "Match Winner - Liquid",
    odds: 2.1,
    amount: 100,
    date: "2026-11-01",
    result: "Loss",
    profit: -100,
  },
  {
    id: "2",
    match: "Liquid vs FaZe",
    betType: "Match Winner - FaZe",
    odds: 1.8,
    amount: 100,
    date: "2026-11-02",
    result: "Win",
    profit: 80,
  },
  {
    id: "3",
    match: "Liquid vs G2",
    betType: "Match Winner - Liquid",
    odds: 2.4,
    amount: 100,
    date: "2026-12-20",
    result: "Pending",
    profit: 0,
  },
];

vi.mock("@/contexts/DataContext", () => ({ useData: () => ({ bets }) }));
vi.mock("@/lib/userDataService", () => ({
  UserDataService: {
    saveUserPrefs: vi.fn(() => Promise.resolve({})),
    fetchUserPrefs: vi.fn(() => Promise.resolve({ preferences: {} })),
  },
}));
vi.mock("@/lib/csApi", () => ({
  fetchTodaysAndUpcomingMatches: vi.fn(() => Promise.resolve([])),
}));
vi.mock("@/lib/dota2Api", () => ({
  fetchDota2Matches: vi.fn(() => Promise.resolve([])),
}));
vi.mock("@/lib/googleSheetsRiskyTeams", () => ({
  googleSheetsRiskyTeamsService: {
    fetchRiskyTeams: vi.fn(() => Promise.resolve([])),
    resolveLogos: vi.fn(() => Promise.resolve({})),
    addTeamAndGet: vi.fn(() => Promise.resolve(null)),
    removeTeam: vi.fn(() => Promise.resolve()),
  },
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("risk model", () => {
  it("moves the old 8-step scale to the new statuses", () => {
    expect(migrateStatus("БАН", DEFAULT_STATUSES)).toBe("Не ставити");
    expect(migrateStatus("Нестабільні", DEFAULT_STATUSES)).toBe("Обережно");
    expect(migrateStatus("Неоцінена", DEFAULT_STATUSES)).toBe("Перевірити");
    expect(migrateStatus("Надійна", DEFAULT_STATUSES)).toBe("Надійні");
    expect(migrateStatus("Тільки LAN", DEFAULT_STATUSES)).toBe("Тільки LAN");
  });
  it("tells a bet on the team from a bet against it", () => {
    expect(sideOf(bets[0], { name: "Liquid" })).toBe("on");
    expect(sideOf(bets[1], { name: "Liquid" })).toBe("against");
  });
  it("counts the team's bets and profit", () => {
    const s = teamStats(
      { name: "Liquid", game: "CS", status: "Не ставити", notes: "" },
      bets,
    );
    expect(s.n).toBe(3);
    expect(s.settled).toBe(2);
    expect(s.profit).toBe(-20);
    expect(s.on).toHaveLength(2);
  });
  it("checks a bet against the status rule", () => {
    const [block, , plus15] = DEFAULT_STATUSES;
    expect(checkBet(block, bets[2], { name: "Liquid" })).toBe("violate");
    expect(checkBet(block, bets[1], { name: "Liquid" })).toBe("na");
    expect(checkBet(plus15, bets[2], { name: "Liquid" })).toBe("violate");
    expect(
      checkBet(
        plus15,
        { ...bets[2], betType: "Handicap +1.5 - Liquid" },
        { name: "Liquid" },
      ),
    ).toBe("ok");
  });
});

describe("risk screen", () => {
  it("shows the status map with migrated teams and a rule breach", async () => {
    localStorage.setItem(
      "admin_risky_teams",
      JSON.stringify([
        { name: "Liquid", game: "CS", status: "БАН", notes: "Лише проти" },
        { name: "Vitality", game: "CS", status: "Надійна", notes: "" },
      ]),
    );
    render(
      <MemoryRouter>
        <RiskV4 />
      </MemoryRouter>,
    );
    const lane = await screen.findByRole("list", { name: "Не ставити" });
    expect(within(lane).getByText("Liquid")).toBeInTheDocument();
    expect(
      within(screen.getByRole("list", { name: "Надійні" })).getByText(
        "Vitality",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Відкрити запис" }),
    ).toBeInTheDocument();
  });
});
