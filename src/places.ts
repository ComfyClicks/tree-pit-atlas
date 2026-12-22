export type Choice = {
  column?: number;
  name: string;
  borough: number;
  members: number[];
};
export type Geography = {
  areas: {
    name: string;
    code: string;
    borough: number;
    boroughs?: number[];
    abbr: string;
    kind: string;
  }[];
  groups: { name: string; alias: string; members: number[] }[];
  coverage: { crossBorough?: number };
  totals: number[][];
};
const clean = (s: string) =>
  s
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
export function choices(geo: Geography, query: string, borough: number) {
  const q = clean(query);
  const results: (Choice & { rank: number })[] = [];
  for (const { alias, name, members } of geo.groups) {
    const b = geo.areas[members[0]].borough;
    if (borough && borough !== b) continue;
    if (clean(alias).includes(q) || clean(name).includes(q))
      results.push({
        name,
        borough: b,
        members,
        rank: !q || clean(alias) === q || clean(name) === q ? 0 : 2,
      });
  }
  geo.areas.forEach(({ code, name, abbr, borough: b }, i) => {
    if (borough && b && !geo.areas[i].boroughs?.includes(borough)) return;
    const key = clean(name);
    const aliases = geo.groups
      .filter((g) => g.members.includes(i))
      .map((g) => clean(g.alias));
    if (q === "les" && code !== "MN0302") return;
    if (code === "MN0302") aliases.push("les");
    const exact = q && [key, clean(code)].includes(q);
    if (
      !exact &&
      !key.includes(q) &&
      !aliases.includes(q) &&
      clean(abbr) !== q &&
      !clean(code).startsWith(q)
    )
      return;
    results.push({
      name,
      borough: b,
      members: [i],
      rank: exact ? 0 : key.startsWith(q) ? 1 : 3,
    });
  });
  return results.sort(
    (a, b) => a.rank - b.rank || a.name.localeCompare(b.name),
  );
}
