import {
  SheetError,
  googleSheetsRiskyTeamsService,
} from "@/lib/googleSheetsRiskyTeams";

const reply = (body: string, status = 200) =>
  vi.fn(() => Promise.resolve(new Response(body, { status })));

afterEach(() => vi.unstubAllGlobals());

describe("Google Sheets import", () => {
  it("reads a public table with emoji and text statuses", async () => {
    vi.stubGlobal(
      "fetch",
      reply(
        '"Команда","Статус"\n"Vitality","🟩 CS: У фіналах вимикаються"\n"BetBoom","Тільки LAN: Dota2: онлайн — пропускати"\n',
      ),
    );
    const list = await googleSheetsRiskyTeamsService.fetchRiskyTeams(
      "abc",
      "0",
    );
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({
      name: "Vitality",
      status: "Надійна",
      game: "CS",
    });
    expect(list[1]).toMatchObject({
      name: "BetBoom",
      status: "Тільки LAN",
      game: "Дота",
    });
  });
  it("says the table is closed when Google answers with a sign-in page", async () => {
    vi.stubGlobal("fetch", reply("<!DOCTYPE html><html>sign in</html>"));
    await expect(
      googleSheetsRiskyTeamsService.fetchRiskyTeams("abc"),
    ).rejects.toMatchObject({ reason: "closed" });
  });
  it("tells a network failure apart", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
    );
    const err = await googleSheetsRiskyTeamsService
      .fetchRiskyTeams("abc")
      .catch((e) => e);
    expect(err).toBeInstanceOf(SheetError);
    expect(err.reason).toBe("network");
  });
});
