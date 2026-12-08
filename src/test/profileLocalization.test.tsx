import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { toast } from "sonner";
import Profile from "@/pages/Profile";
import AppShellV4 from "@/components/shell/AppShellV4";
import { getLang, setLang } from "@/lib/i18n";
import { profileDate, recordSummary } from "@/components/profile/profileModel";
import type { Bet } from "@/types/betting";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { username: "locale-test", role: "user" } }),
}));
vi.mock("@/contexts/DataContext", () => ({
  useData: () => ({
    bets: [],
    isLoading: false,
    bankroll: { uah: { currentBank: 0 }, usd: { currentBank: 0 } },
  }),
}));
vi.mock("@/hooks/useTheme", () => ({
  useTheme: () => ({ preference: "light", setTheme: vi.fn() }),
}));
vi.mock("@/lib/userDataService", () => ({
  UserDataService: {
    getUserData: vi.fn((_u, _k, fallback) => fallback),
    setUserDataSync: vi.fn(),
    fetchUserPrefs: vi.fn().mockResolvedValue({ preferences: {} }),
    saveUserPrefs: vi.fn().mockResolvedValue({ preferences: {} }),
  },
}));
vi.mock("@/lib/apiClient", () => ({ api: { post: vi.fn() } }));
beforeEach(() => {
  localStorage.clear();
  setLang("uk");
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  setLang("uk");
});
const show = (entry = "/app/profile") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <AppShellV4 username="locale-test" onLogout={() => {}}>
        <Profile />
      </AppShellV4>
    </MemoryRouter>,
  );

it("profile v4 switches the app language from its settings and keeps the shell in step", () => {
  show();
  fireEvent.change(screen.getByRole("combobox", { name: "Мова" }), {
    target: { value: "en" },
  });
  expect(localStorage.getItem("matchiq_lang")).toBe("en");
  expect(
    screen.getByRole("navigation", { name: "Main navigation" }),
  ).toHaveTextContent("Journal");
  fireEvent.change(screen.getByRole("combobox", { name: "Мова" }), {
    target: { value: "uk" },
  });
  expect(getLang()).toBe("uk");
});

it("localizes backup errors and confirmation dialogs without executing destructive actions", () => {
  setLang("en");
  show("/app/profile?tab=backup");
  expect(
    screen.getByRole("region", { name: "Local data overview" }),
  ).toHaveTextContent("KB");
  const input = screen.getByLabelText("JSON backup file");
  fireEvent.change(input, {
    target: { files: [new File(["bad"], "bad.txt")] },
  });
  expect(toast.error).toHaveBeenCalledWith("Choose a JSON backup file");
  fireEvent.change(input, {
    target: {
      files: [new File(["{}"], "my-backup.json", { type: "application/json" })],
    },
  });
  fireEvent.click(screen.getByRole("button", { name: "Restore data" }));
  expect(screen.getByRole("dialog")).toHaveTextContent(
    "The file “my-backup.json”",
  );
  expect(screen.getByRole("dialog")).toHaveTextContent(
    "Server data will not be restored",
  );
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  fireEvent.click(screen.getByRole("button", { name: "Clear all data" }));
  expect(screen.getByRole("dialog")).toHaveTextContent(
    "A local JSON backup cannot restore server data",
  );
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("formats dates for the active locale while preserving user-entered match names", () => {
  const date = new Date("2026-10-24T12:00:00Z");
  const bet = {
    match: "Моя команда vs Falcons",
    team1: "Моя команда",
    team2: "Falcons",
    game: "CS2",
    betType: "Перемога - Falcons",
    odds: 1.75,
  } as Bet;
  setLang("en");
  expect(profileDate(date)).toContain("Oct");
  expect(recordSummary(bet).title).toBe(bet.match);
  expect(recordSummary(bet).description).toMatch(/^Single/);
  act(() => setLang("uk"));
  expect(profileDate(date)).toContain("жовт");
  expect(recordSummary(bet).description).toMatch(/^Одинар/);
  expect(getLang()).toBe("uk");
});
