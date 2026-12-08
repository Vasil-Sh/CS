import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ProfileV4, {
  type ProfileV4Props,
} from "@/components/profile/v4/ProfileV4";
import type { Bet } from "@/types/betting";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));

const bets: Bet[] = [
  {
    id: "1",
    match: "NAVI vs G2",
    betType: "П1",
    odds: 1.7,
    amount: 300,
    date: "2026-11-02",
    result: "Win",
    profit: 210,
    currency: "UAH",
  },
  {
    id: "2",
    match: "FaZe vs Liquid",
    betType: "П1",
    odds: 1.6,
    amount: 250,
    date: "2026-11-03",
    result: "Pending",
    profit: 0,
    currency: "UAH",
  },
];
vi.mock("@/contexts/DataContext", () => ({
  useData: () => ({ bets, isLoading: false }),
}));

const store = new Map<string, unknown>();
vi.mock("@/lib/userDataService", () => ({
  UserDataService: {
    getUserData: vi.fn((u: string, k: string, fallback: unknown) =>
      store.has(`${u}:${k}`) ? store.get(`${u}:${k}`) : fallback,
    ),
    setUserDataSync: vi.fn((u: string, k: string, v: unknown) =>
      store.set(`${u}:${k}`, v),
    ),
    fetchUserPrefs: vi
      .fn()
      .mockResolvedValue({ maxStakePercent: 5, preferences: {} }),
    saveUserPrefs: vi.fn().mockResolvedValue({}),
  },
}));

const props = (): ProfileV4Props => ({
  username: "u",
  language: "uk",
  onLanguageChange: vi.fn(),
  exchangeRate: 41.5,
  onExchangeRateChange: vi.fn(),
  onFetchRate: vi.fn(),
  isFetchingRate: false,
  lastBackupDate: null,
  storageSize: "3.0",
  isExporting: false,
  isImporting: false,
  isClearing: false,
  onExport: vi.fn(),
  onImport: vi.fn(),
  onClear: vi.fn(),
  onOpenBackups: vi.fn(),
});

beforeEach(() => {
  store.clear();
  store.set("u:bankroll_data", {
    initialBank: 10000,
    initialBankUAH: 10000,
    initialBankUSD: 0,
    exchangeRate: 0,
    manualAdjustments: 0,
    lastUpdated: "",
  });
});

it("shows the bank, the stake in play and records a deposit into the bank", () => {
  render(
    <MemoryRouter>
      <ProfileV4 {...props()} />
    </MemoryRouter>,
  );
  const bank = screen.getByRole("region", { name: "Банк і рух коштів" });
  expect(bank).toHaveTextContent("10 210 ₴");
  expect(bank).toHaveTextContent("у грі 250 ₴");
  fireEvent.click(
    within(bank).getByRole("button", { name: "± Відмітити рух коштів" }),
  );
  const dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: /^\+1\s000$/ }));
  expect(dialog).toHaveTextContent("10 210 ₴ → 11 210 ₴");
  fireEvent.click(
    within(dialog).getByRole("button", { name: /Записати \+1\s000/ }),
  );
  expect(bank).toHaveTextContent("11 210 ₴");
  expect(bank).toHaveTextContent("Поклали у букмекера");
  expect(
    (store.get("u:bankroll_data") as { manualAdjustments: number })
      .manualAdjustments,
  ).toBe(1000);
});

it("blocks a withdrawal bigger than the free bank and saves limits and the record pause", () => {
  const p = props();
  render(
    <MemoryRouter>
      <ProfileV4 {...p} />
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "± Відмітити рух коштів" }),
  );
  const dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("radio", { name: "Зняли" }));
  fireEvent.change(within(dialog).getByLabelText("Сума, ₴"), {
    target: { value: "10100" },
  });
  expect(within(dialog).getByRole("alert")).toHaveTextContent(
    "Вільно лише 9 960 ₴",
  );
  fireEvent.click(within(dialog).getByRole("button", { name: /Записати/ }));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Скасувати" }));

  fireEvent.click(
    screen.getByRole("button", { name: "Ліміт програшу · сьогодні: змінити" }),
  );
  const input = screen.getByLabelText("Ліміт програшу · сьогодні");
  fireEvent.change(input, { target: { value: "600" } });
  fireEvent.keyDown(input, { key: "Enter" });
  fireEvent.click(screen.getByRole("radio", { name: "7 днів" }));
  const prefs = store.get("u:profile_prefs") as {
    dailyLossLimit: number;
    recordPauseUntil: number;
  };
  expect(prefs.dailyLossLimit).toBe(600);
  expect(prefs.recordPauseUntil).toBeGreaterThan(Date.now() + 6 * 86_400_000);
  fireEvent.click(screen.getByRole("button", { name: "Усі бекапи" }));
  expect(p.onOpenBackups).toHaveBeenCalled();
});

it("shows the first steps for a new account and saves the start bank and the recommended limits", async () => {
  bets.splice(0, bets.length);
  store.clear();
  const { BankrollService } = await import("@/lib/bankrollService");
  const spy = vi.spyOn(BankrollService, "setInitialBank").mockResolvedValue();
  render(
    <MemoryRouter>
      <ProfileV4 {...props()} />
    </MemoryRouter>,
  );
  const steps = screen.getByRole("region", { name: "Перші кроки" });
  expect(steps).toHaveTextContent("0 з 4");
  fireEvent.change(within(steps).getByLabelText("Стартовий банк"), {
    target: { value: "8000" },
  });
  fireEvent.click(within(steps).getByRole("button", { name: "Зберегти" }));
  await vi.waitFor(() =>
    expect(spy).toHaveBeenCalledWith("u", 8000, "UAH", 41.5),
  );
  fireEvent.click(
    within(steps).getByRole("button", { name: "Прийняти рекомендовані" }),
  );
  expect(
    (store.get("u:profile_prefs") as { dailyLossLimit: number }).dailyLossLimit,
  ).toBe(600);
});
