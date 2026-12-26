import { ownLogo } from "@/lib/logoProxy";
import { sameTeam } from "@/lib/teamNameMatch";

describe("team logos by whole words", () => {
  it.each([
    ["Froglings", "OG"],
    ["Stariy Bog Club", "OG"],
    ["Zero Tenacity", "Zero"],
    ["Zero", "Zero Tenacity"],
    ["Fire Flux Esports", "Fire"],
    ["Yellow Submarine", "Yellow"],
    ["Royal Foxes", "Þór"],
    ["V (team)", "V-Gaming"],
    ["V (team)", "VTE"],
  ])("%s is not %s", (name, pack) => expect(sameTeam(name, pack)).toBe(0));
  it.each([
    ["OG Esports", "OG"],
    ["Team Spirit", "Spirit"],
    ["Liquid", "Team Liquid"],
    ["TeamSpirit", "Team Spirit"],
    ["SINNERS Esports", "SINNERS"],
    ["Virtus.pro", "VirtusPro"],
    ["NAVI", "Natus Vincere"],
    ["The MongolZ", "MongolZ"],
    ["LEGION (team)", "Legion"],
    ["FaZe Clan", "FaZe"],
  ])("%s is %s", (name, pack) => expect(sameTeam(name, pack)).toBe(2));
  it("a side squad takes the club's logo", () => {
    expect(sameTeam("Spirit Academy", "Team Spirit")).toBe(1);
    expect(sameTeam("Inner Circle x Insanity", "Inner Circle")).toBe(1);
  });
  it("drops another team's file and keeps every other address", () => {
    const og = "/api/v1/dota2-matches/logo/local/067_OG.png";
    expect(ownLogo("Froglings", og)).toBeNull();
    expect(ownLogo("Froglings", `https://api.test${og}`)).toBeNull();
    expect(ownLogo("OG", og)).toBe(og);
    const nv = "/api/v1/cs2-matches/logo/local/005_Natus%20Vincere.svg";
    expect(ownLogo("Natus Vincere", nv)).toBe(nv);
    const ext = "/api/v1/cs2-matches/logo/external/aHR0cHM6";
    expect(ownLogo("Froglings", ext)).toBe(ext);
    expect(ownLogo("Froglings", null)).toBeNull();
  });
});
