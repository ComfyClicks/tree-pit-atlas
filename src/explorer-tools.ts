import { quote } from "./csv";
export class InvalidSelection extends Error {}
export function requireChoice(ok: boolean) {
  if (!ok) throw new InvalidSelection();
}
import { offices, districtPath } from "./office";
import type { Geography } from "./places";
export const views = {
  map: "District map",
  scatter: "Scatterplot",
  compare: "Compare",
  activity: "Activity",
  species: "Species",
  gaps: "Street gaps",
  inspect: "Inspection",
  quality: "Data quality",
  health: "Health",
  changes: "Changes",
};
export type View = keyof typeof views;
export type Meta = {
  inventory: { mappedEmpty: number; mappedPopulated: number };
  sources: Record<string, { updated: string }>;
  boros: string[];
  neighborhoods: Geography;
  layers: { source: string; areas: Record<string, number[]> }[];
};
export type Summary = {
  cutoff: string;
  audit: Record<string, number>;
  conditions: string[];
  names: string[][];
  sizes: Record<string, number>;
  areas: Record<string, number>;
  districts: Record<string, number[]>;
  counts: Record<string, number>;
  annual: Record<string, Record<string, number>>;
  streets: number;
};
export const num = (x: number) =>
  x.toLocaleString("en-US", { maximumFractionDigits: 0 });
export const pct = (x: number) => x.toFixed(2) + "%";
export const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const el = (k: string) => document.getElementById(k)!;
export function options(values: [string, string][], value: string) {
  return values
    .map(
      ([id, n]) =>
        `<option value="${esc(id)}" ${id === value ? "selected" : ""}>${esc(n)}</option>`,
    )
    .join("");
}
export async function get<T>(path: string): Promise<T> {
  const r = await fetch(path);
  if (!r.ok) throw Error("Missing " + path);
  return r.json();
}
export async function packed(path: string) {
  const r = await fetch(path);
  if (!r.ok || !r.body) throw Error("Missing " + path);
  return new Response(r.body.pipeThrough(new DecompressionStream("gzip")));
}
export function csv(name: string, rows: (number | string)[][]) {
  const data = rows.map((r) => r.map(quote).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([data], { type: "text/csv;charset=utf-8" }),
  );
  link.download = name + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export function geographicOptions(m: Meta): [string, string][] {
  return [
    ["", "New York City"],
    ...m.boros.slice(1).map((k, i): [string, string] => ["11-" + (i + 1), k]),
    ...m.neighborhoods.groups.map((g, i): [string, string] => [
      "group-" + i,
      g.name + " · " + g.alias,
    ]),
    ...m.layers.flatMap((l, j) =>
      Object.keys(l.areas).map((k): [string, string] => [
        j + 13 + "-" + k,
        offices[j].label + " " + k,
      ]),
    ),
    ...m.neighborhoods.areas
      .map((n, i): [string, string] => ["12-" + i, n.name + " · " + n.code])
      .slice(1)
      .sort((a, b) => a[1].localeCompare(b[1])),
  ];
}
export function scope(m: Meta, value: string) {
  const [c, n] = value.split("-");
  const group = c === "group" ? m.neighborhoods.groups[Number(n)] : null;
  const column = group ? 12 : Number(c);
  const members = group ? group.members : [Number(n)];
  const profile = column >= 13 ? districtPath(column, Number(n)) : "";
  const boroughs =
    column === 11
      ? [Number(n)]
      : column >= 13
        ? m.layers[column - 13].areas[n]
        : column === 12
          ? [
              ...new Set(
                members.flatMap(
                  (i) =>
                    m.neighborhoods.areas[i].boroughs ?? [
                      m.neighborhoods.areas[i].borough,
                    ],
                ),
              ),
            ].filter(Boolean)
          : [];
  return {
    key: value,
    column,
    members,
    profile,
    boroughs: boroughs.length ? boroughs : [1, 2, 3, 4, 5],
    match: (r: number[]) => !column || members.includes(r[column - 11]),
  };
}
export type Area = ReturnType<typeof scope>;
export const profile = (slug: string) => "./districts/" + slug + "/" + year();
function year() {
  const y = new URLSearchParams(location.search).get("year");
  return y === "2026" || y === "2027" ? "?year=" + y : "";
}
export { bands, tier, picks } from "./distribution";
