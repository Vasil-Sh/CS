// Is the logo pack's team the team of the match? Names are compared by whole
// words: «OG» is in «OG Esports», but not in «frOGlings» or «Stariy bOG Club».

/** Words that do not tell teams apart. */
const ORG = new Set(
  "team the esports esport e sports sport gaming clan club org gg ex".split(
    " ",
  ),
);
/** A side squad of the same club carries the club's logo. */
const SQUAD = new Set(
  "academy junior juniors youth young prospects prospect talent next nxt fe female ua eu na br kz latam sa asia seed".split(
    " ",
  ),
);
/** Short names that no rule can derive. */
const ALIAS: Record<string, string> = {
  navi: "natusvincere",
  vp: "virtuspro",
  nip: "ninjasinpyjamas",
  col: "complexity",
  eg: "evilgeniuses",
};

const words = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

const core = (name: string) => {
  const all = words(name);
  const own = all.filter((w) => !ORG.has(w));
  return own.length ? own : all;
};

const joined = (list: string[]) => {
  const s = list
    .join("")
    .replace(/^(team|the)(?=.{3})/, "")
    .replace(/^(.{3,}?)(?:esports?|gaming|clan|club)$/, "$1");
  return ALIAS[s] || s;
};

/** 2 — the same team, 1 — a side squad or a longer name of it, 0 — another team. */
export function sameTeam(name: string, packName: string): 0 | 1 | 2 {
  const a = core(name);
  const b = core(packName);
  if (!a.length || !b.length) return 0;
  // «V (team)» and «V-Gaming»: one letter is not enough without the rest
  if (joined(a).length < 2)
    return words(name).join() === words(packName).join() ? 2 : 0;
  if (joined(a) === joined(b)) return 2;
  if (b.length >= a.length || !b.every((w, i) => w === a[i])) return 0;
  // «Inner Circle x Insanity» starts with the two words of «Inner Circle»;
  // after a single word only the name of a squad may follow
  return b.length > 1 || a.slice(1).every((w) => SQUAD.has(w)) ? 1 : 0;
}
