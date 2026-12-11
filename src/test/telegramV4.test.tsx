import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { Bet } from "@/types/betting";
import {
  gamesOf,
  handleOf,
  isInvite,
  reliability,
  statsOf,
  type TgGroup,
} from "@/components/telegram/v4/tgModel";
import TelegramV4 from "@/components/telegram/v4/TelegramV4";

const store: Record<string, string> = {};
const bets: Bet[] = [
  {
    id: "1",
    match: "NAVI vs G2",
    betType: "П1",
    odds: 2,
    amount: 100,
    date: "2026-12-01",
    result: "Win",
    profit: 100,
    game: "CS2",
  },
  {
    id: "2",
    match: "FaZe vs Liquid",
    betType: "Тотал карт більше 2.5",
    odds: 2,
    amount: 100,
    date: "2026-12-02",
    result: "Loss",
    profit: -100,
    game: "CS2",
  },
  {
    id: "3",
    match: "Spirit vs Tundra",
    betType: "П1",
    odds: 1.5,
    amount: 200,
    date: "2026-12-03",
    result: "Pending",
    profit: 0,
    game: "Dota 2",
  },
  {
    id: "4",
    match: "Vitality vs MOUZ",
    betType: "П2",
    odds: 1.8,
    amount: 100,
    date: "2026-12-04",
    result: "Win",
    profit: 80,
    game: "CS2",
  },
];
const groups: TgGroup[] = [
  {
    id: "g1",
    name: "Кіберпрогноз UA",
    link: "https://t.me/kiberprognoz_ua",
    hasChannel: true,
    comment: "",
    game: "CS2",
    createdAt: "2026-12-01",
  },
  {
    id: "g2",
    name: "Dota Picks Daily",
    link: "https://t.me/+AbCd",
    hasChannel: false,
    comment: "",
    game: "Dota 2",
    createdAt: "2026-12-02",
  },
];

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { username: "tg", role: "user" } }),
}));
vi.mock("@/contexts/DataContext", () => ({
  useData: () => ({ bets, deleteBet: vi.fn() }),
}));
vi.mock("@/lib/apiClient", () => ({
  api: {
    get: vi.fn((path: string) =>
      Promise.resolve(path === "/telegram-groups" ? groups : {}),
    ),
    post: vi.fn(() => Promise.resolve({})),
    put: vi.fn(() => Promise.resolve({})),
    delete: vi.fn(() => Promise.resolve({})),
  },
  apiUrl: (p: string) => `/api${p}`,
}));
vi.mock("@/lib/userDataService", () => ({
  UserDataService: {
    getUserData: vi.fn((_u: string, key: string, fallback: unknown) =>
      key in store ? JSON.parse(store[key]) : fallback,
    ),
    setUserDataSync: vi.fn((_u: string, key: string, v: unknown) => {
      store[key] = JSON.stringify(v);
    }),
    saveUserPrefs: vi.fn(() => Promise.resolve({})),
    fetchUserPrefs: vi.fn(() => Promise.resolve({ preferences: {} })),
  },
}));

afterEach(() => {
  cleanup();
  for (const k of Object.keys(store)) delete store[k];
});

describe("Telegram v4 model", () => {
  it("reads handles, invites and games", () => {
    expect(handleOf("https://t.me/kiberprognoz_ua")).toBe("kiberprognoz_ua");
    expect(handleOf("t.me/+AbCdEf")).toBe("");
    expect(isInvite("https://t.me/+AbCdEf")).toBe(true);
    expect(gamesOf({ ...groups[0], game: "CS2, Dota 2" })).toEqual([
      "cs2",
      "dota2",
    ]);
  });
  it("counts settled records, ROI and break-even", () => {
    const s = statsOf(bets);
    expect(s.settled).toBe(3);
    expect(s.pending).toBe(1);
    expect(Math.round(s.roi!)).toBe(27);
    expect(Math.round(s.winrate!)).toBe(67);
    expect(s.last5).toEqual(["W", "L", "P", "W"]);
    expect(s.drawdown).toBe(-100);
  });
  it("labels reliability by settled count", () => {
    expect(reliability(0)).toBe("none");
    expect(reliability(19)).toBe("low");
    expect(reliability(20)).toBe("early");
    expect(reliability(50)).toBe("solid");
  });
});

describe("Telegram v4 screen", () => {
  beforeEach(() => {
    store.bet_sources = JSON.stringify({ "1": "g1", "2": "g1", "4": "own" });
    store.tg_trust = JSON.stringify({ g1: "trust" });
  });

  it("shows groups with stats from records that name them", async () => {
    render(<TelegramV4 />);
    const row = (
      await screen.findAllByRole("button", { name: /Кіберпрогноз UA/ })
    ).find((b) => b.classList.contains("mq4t-grow"))!;
    expect(within(row).getByText("0%")).toBeInTheDocument();
    expect(within(row).getByText("2 розрах.")).toBeInTheDocument();
    expect(within(row).getByText("мало даних")).toBeInTheDocument();
    expect(screen.getAllByText("Довіряю").length).toBeGreaterThan(0);
    // one record left without a source (id 3)
    expect(screen.getByText(/запис без джерела/)).toBeInTheDocument();
    expect(
      screen.getByText("Стрічка з’явиться з парсером"),
    ).toBeInTheDocument();
  });

  it("changes trust from the detail panel and stores it", async () => {
    render(<TelegramV4 />);
    await screen.findAllByRole("button", { name: /Кіберпрогноз UA/ });
    fireEvent.click(screen.getByRole("button", { name: "Не беру" }));
    expect(JSON.parse(store.tg_trust).g1).toBe("skip");
  });

  it("requires a link", async () => {
    render(<TelegramV4 />);
    await screen.findAllByRole("button", { name: /Кіберпрогноз UA/ });
    fireEvent.click(screen.getAllByRole("button", { name: /Додати групу/ })[0]);
    const dlg = await screen.findByRole("dialog");
    fireEvent.click(within(dlg).getByRole("button", { name: "Додати групу" }));
    expect(
      within(dlg).getByText("Вкажіть посилання на групу або канал"),
    ).toBeInTheDocument();
  });

  it("validates the add-group form", async () => {
    render(<TelegramV4 />);
    await screen.findAllByRole("button", { name: /Кіберпрогноз UA/ });
    fireEvent.click(screen.getAllByRole("button", { name: /Додати групу/ })[0]);
    const dlg = await screen.findByRole("dialog");
    fireEvent.change(
      within(dlg).getByPlaceholderText("https://t.me/назва_групи"),
      {
        target: { value: "hello world" },
      },
    );
    fireEvent.click(within(dlg).getByRole("button", { name: "Додати групу" }));
    expect(within(dlg).getByText("Вкажіть назву групи")).toBeInTheDocument();
    expect(within(dlg).getByText("Оберіть гру")).toBeInTheDocument();
    expect(
      within(dlg).getByText(/не схоже на посилання Telegram/),
    ).toBeInTheDocument();
  });

  it("asks to confirm before deleting a group with records", async () => {
    render(<TelegramV4 />);
    await screen.findAllByRole("button", { name: /Кіберпрогноз UA/ });
    fireEvent.click(screen.getByRole("button", { name: "Видалити" }));
    const dlg = await screen.findByRole("dialog");
    const go = within(dlg).getByRole("button", { name: "Видалити групу" });
    expect(go).toBeDisabled();
    fireEvent.click(within(dlg).getByRole("checkbox"));
    expect(go).not.toBeDisabled();
  });
});
