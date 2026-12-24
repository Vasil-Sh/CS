import { getMatchStatus } from "@/lib/csApi";
import { getDota2MatchStatus } from "@/lib/dota2Api";

const at = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();
const match = (h: number, score1: number | null, score2: number | null) =>
  ({ type: "BO3", status: "finished", date: at(h), score1, score2 }) as never;

describe("a match marked finished before its start", () => {
  it("stays upcoming when there is no score", () => {
    expect(getDota2MatchStatus(match(24, 0, 0))).toBe("upcoming");
    expect(getMatchStatus(match(24, null, null))).toBe("upcoming");
  });
  it("is finished when it has a score or its time has come", () => {
    expect(getDota2MatchStatus(match(24, 2, 0))).toBe("finished");
    expect(getDota2MatchStatus(match(-5, 0, 0))).toBe("finished");
    expect(getMatchStatus(match(-5, 0, 0))).toBe("finished");
  });
});
