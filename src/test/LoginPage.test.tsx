import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  act,
} from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LoginPage from "@/pages/LoginPage";

const { login } = vi.hoisted(() => ({ login: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ login }) }));
vi.mock("@/components/SEO", () => ({ SEO: () => null }));
beforeEach(() => {
  login.mockReset();
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function setup(demo = false) {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route path="/login" element={<LoginPage demo={demo} />} />
        <Route path="/app/analytics" element={<h1>Особиста аналітика</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}
function fill() {
  fireEvent.change(screen.getByLabelText("Логін або email"), {
    target: { value: "sample" },
  });
  fireEvent.change(screen.getByLabelText("Пароль", { exact: true }), {
    target: { value: "test-password" },
  });
}
describe("Login page", () => {
  it("toggles password visibility without submitting", () => {
    setup();
    fill();
    const password = screen.getByLabelText("Пароль", { exact: true });
    expect(password).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Показати пароль" }));
    expect(password).toHaveAttribute("type", "text");
    expect(password).toHaveValue("test-password");
    fireEvent.click(screen.getByRole("button", { name: "Приховати пароль" }));
    expect(password).toHaveAttribute("type", "password");
    expect(login).not.toHaveBeenCalled();
  });
  it("preserves login credentials and successful navigation", async () => {
    login.mockResolvedValue({ success: true });
    setup();
    fill();
    fireEvent.submit(screen.getByRole("form", { name: "Вхід до MatchIQ" }));
    expect(
      await screen.findByRole("heading", { name: "Особиста аналітика" }),
    ).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith("sample", "test-password");
  });
  it("disables controls while loading and announces a rejected login", async () => {
    let finish!: (result: { success: boolean; error: string }) => void;
    login.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    setup();
    fill();
    fireEvent.submit(screen.getByRole("form", { name: "Вхід до MatchIQ" }));
    expect(screen.getByRole("button", { name: "Входимо…" })).toBeDisabled();
    expect(screen.getByLabelText("Логін або email")).toBeDisabled();
    // two live regions now: the Caps Lock note and the login status
    expect(
      screen
        .getAllByRole("status")
        .some((el) => /Перевіряємо/.test(el.textContent || "")),
    ).toBe(true);
    await act(async () =>
      finish({ success: false, reason: "credentials", error: "x" } as never),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Неправильний логін або пароль",
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Увійти", exact: true }),
      ).not.toBeDisabled(),
    );
  });
  it("explains demo credentials and provides real navigation links", () => {
    const { container } = setup(true);
    expect(
      screen.getByText(/логін і пароль демо-облікового запису/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Увійти в демо" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Переглянути приклади/ }),
    ).toHaveAttribute("href", "/#possibilities");
    expect(
      screen.getByRole("link", { name: "Вхід у власний акаунт" }),
    ).toHaveAttribute("href", "/login");
    expect(container.querySelector('a[href="#"]')).toBeNull();
    expect(
      container.querySelector('img[src="/assets/landing-arena.png"]'),
    ).toBeNull();
  });
  it("highlights both empty fields instead of calling the server", () => {
    setup();
    fireEvent.submit(screen.getByRole("form", { name: "Вхід до MatchIQ" }));
    expect(screen.getByText("Введіть логін або email")).toBeInTheDocument();
    expect(screen.getByText("Введіть пароль")).toBeInTheDocument();
    expect(screen.getByLabelText("Логін або email")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(login).not.toHaveBeenCalled();
  });

  it("keeps the login, clears the password and counts attempts after a wrong password", async () => {
    login.mockResolvedValue({ success: false, reason: "credentials" });
    setup();
    for (let i = 0; i < 3; i++) {
      fill();
      fireEvent.submit(screen.getByRole("form", { name: "Вхід до MatchIQ" }));
      await screen.findByRole("alert");
    }
    expect(screen.getByRole("alert")).toHaveTextContent("Залишилось 2 спроби");
    expect(screen.getByLabelText("Логін або email")).toHaveValue("sample");
    expect(screen.getByLabelText("Пароль", { exact: true })).toHaveValue("");
  });

  it("pauses the form after five wrong passwords", async () => {
    login.mockResolvedValue({ success: false, reason: "credentials" });
    setup();
    for (let i = 0; i < 5; i++) {
      fill();
      fireEvent.submit(screen.getByRole("form", { name: "Вхід до MatchIQ" }));
      await waitFor(() => expect(login).toHaveBeenCalledTimes(i + 1));
    }
    expect(await screen.findByText(/Забагато спроб/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Увійти · 10:00|Увійти · 9:5/ }),
    ).toBeDisabled();
  });

  it("offers a retry when the network is down", async () => {
    login.mockResolvedValue({
      success: false,
      reason: "network",
      error: "Немає з’єднання з інтернетом.",
    });
    setup();
    fill();
    fireEvent.submit(screen.getByRole("form", { name: "Вхід до MatchIQ" }));
    expect(
      await screen.findByRole("button", { name: "Спробувати ще раз" }),
    ).toBeEnabled();
    expect(screen.getByLabelText("Пароль", { exact: true })).toHaveValue(
      "test-password",
    );
  });

  it("returns to the section after an expired session", async () => {
    sessionStorage.setItem("mqSessionExpired", "/app/my-bets");
    login.mockResolvedValue({ success: true });
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/app/my-bets" element={<h1>Журнал записів</h1>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText(/Повернемо вас на «Журнал»/)).toBeInTheDocument();
    fill();
    fireEvent.submit(screen.getByRole("form", { name: "Вхід до MatchIQ" }));
    expect(
      await screen.findByRole("heading", { name: "Журнал записів" }),
    ).toBeInTheDocument();
  });
});
