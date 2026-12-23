import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

type Pair = [number | null, number | null];
type RecordData = {
  geo: string | null;
  coverage: number;
  split?: number[];
} & Record<string, Pair>;
const {
  profiles,
  period,
}: { profiles: Record<string, RecordData>; period: string } = JSON.parse(
  readFileSync("data/population.json", "utf8"),
);
// Only the six ACS series used by Explore. Profiles retain the full published detail.
export function comparisonData(keys: string[]) {
  return Object.fromEntries(
    keys.map((key) => [
      key,
      Object.fromEntries(
        ["population", "income", "age", "college", "poverty", "renter"].map(
          (field) => {
            const pair = profiles[key][field];
            assert(Number.isFinite(pair[0]), key + " " + field);
            return [field, pair];
          },
        ),
      ),
    ]),
  );
}
const groups: [string, string, string[][]][] = [
  [
    "Age",
    "Residents",
    [
      ["under18", "Under 18"],
      ["young", "18–34"],
      ["middle", "35–64"],
      ["older", "65+"],
    ],
  ],
  [
    "Education",
    "Adults 25+ · cumulative",
    [
      ["highschool", "High school or higher"],
      ["college", "Bachelor’s or higher"],
      ["graduate", "Graduate or professional degree"],
    ],
  ],
  [
    "Household income",
    "Households · 2024 dollars",
    [
      ["low", "Under $30k"],
      ["lower", "$30k to &lt; $50k"],
      ["mid", "$50k to &lt; $100k"],
      ["upper", "$100k to &lt; $200k"],
      ["top", "$200k or more"],
    ],
  ],
  [
    "Housing",
    "Occupied units by tenure · occupancy of all units",
    [
      ["renter", "Renter occupied"],
      ["owner", "Owner occupied"],
      ["occupied", "Occupancy rate"],
    ],
  ],
  [
    "Race & ethnicity",
    "Residents · non-Hispanic unless labeled Hispanic",
    [
      ["latino", "Hispanic or Latino, any race"],
      ["white", "White alone"],
      ["black", "Black alone"],
      ["asian", "Asian alone"],
      ["native", "American Indian or Alaska Native alone"],
      ["pacific", "Native Hawaiian or Pacific Islander alone"],
      ["other", "Other race alone"],
      ["multiple", "Two or more races"],
    ],
  ],
  [
    "Population & housing",
    "Estimate totals",
    [
      ["population", "Residents"],
      ["adults", "Adults 25+"],
      ["assessed", "Poverty universe"],
      ["households", "Households"],
      ["units", "Housing units"],
    ],
  ],
];
const highlights = [
  ["population", "Population"],
  ["age", "Median age"],
  ["income", "Median household income"],
  ["mean", "Mean household income"],
];
const amounts = new Set([
  "population",
  "households",
  "units",
  "adults",
  "assessed",
]);
function format(
  k: string,
  x: number | null,
  estimated = false,
  margin = false,
) {
  if (x === null) return "—";
  const usd = k === "income" || k === "mean";
  if (usd || amounts.has(k)) {
    const step = estimated ? (usd ? 1000 : 100) : 1;
    return (
      (usd ? "$" : "") + (Math.round(x / step) * step).toLocaleString("en-US")
    );
  }
  return (
    (x > 0 && x < 0.05 ? "&lt;0.1" : x.toFixed(1)) +
    (k === "age" ? "" : margin ? " pp" : "%")
  );
}
function statistic(d: RecordData, k: string) {
  const [v, m] = d[k];
  return (
    format(k, v, !d.geo) +
    `<small class="moe">${m === null ? "MOE n/a" : "±" + format(k, m, false, true)}</small>`
  );
}
export function districtPage(
  key: string,
  slug: string,
  name: string,
  office: string,
  boroughs: number[],
  names: string[],
  map: string,
  inventory: string,
) {
  const d = profiles[key],
    refs = [profiles.city, ...boroughs.map((i) => profiles["b" + i])],
    titles = ["NYC", ...boroughs.map((i) => names[i])];
  assert(d && refs.every(Boolean));
  const choices = (render: (p: RecordData, i: number) => string) =>
    refs
      .map(
        (p, i) =>
          `<span data-ref="${i}" ${i ? "hidden" : ""}>${render(p, i)}</span>`,
      )
      .join("");
  const baseline = choices((_, i) => titles[i]);
  const summary = highlights
    .map(
      ([k, title]) =>
        `<div><dt>${title}</dt><dd>${statistic(d, k)}</dd><dd>${choices((p, i) => titles[i] + " · " + statistic(p, k))}</dd></div>`,
    )
    .join("");
  function table(title: string, universe: string, rows: string[][]) {
    return `<table><caption>${title}<small>${universe}</small></caption><thead><tr><th scope="col">Measure</th><th scope="col">District</th><th scope="col">${baseline}</th></tr></thead><tbody>${rows.map(([k, label]) => `<tr data-stat="${k}"><th scope="row">${label}${amounts.has(k) ? "" : `<div class="track" aria-hidden="true"><i style="width:${d[k][0]}%"></i>${choices((p) => `<b style="left:${p[k][0]}%"></b>`)}</div>`}</th><td>${statistic(d, k)}</td><td>${choices((p) => statistic(p, k))}</td></tr>`).join("")}</tbody></table>`;
  }
  const cards = groups.map((g) => table(...g));
  const method = d.split
    ? `This district draws ${d.split[0].toFixed(1)}% of residents and ${d.split[1].toFixed(1)}% of households from split block groups. Within those groups, 2020 block population allocates people and housing units allocate households and homes. Where a base is zero we use the other weight. This assumes similar distributions within each group. Medians interpolate grouped counts. Counts and income round to hundreds and thousands respectively. No district margin captures this modeling uncertainty. <a href="https://www.nyc.gov/site/districting/maps/maps.page">Council plan</a>`
    : `Census geography ${d.geo}. ${d.geo?.startsWith("510") || d.geo?.startsWith("612") ? "Only the published NYC county portion is included." : "The full district falls within NYC."} Age and income medians are published estimates.`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name} · District profile · Tree Pit Atlas</title><link rel="icon" href="../../tree.svg"><link rel="stylesheet" href="../../representatives/directory.css"><link rel="stylesheet" href="../district.css"></head>
 <body><header><nav aria-label="Atlas"><a class="brand" href="../../"><img src="../../tree.svg" alt="" width="34" height="34">Tree Pit Atlas</a><div class="atlasLinks"><a href="../../?district=${slug}">Map</a><a href="../../explore.html?office=${office}&amp;ids=${key.split("-")[1]}&amp;scope=${key}">Explore</a><a href="../../representatives/?office=${office}">Rankings</a></div></nav></header>
 <main><div class="mast"><div><div class="kicker">District profile · NYC portion</div><h1>${name}</h1><p>${titles.slice(1).join(" + ")}</p><div class="contact"><a class="primary" href="../../?district=${slug}">Explore map →</a><a href="../../representatives/${slug}/">Representative →</a><a href="#trees">Tree records ↓</a><a href="../../explore.html?view=compare&amp;office=${office}&amp;ids=${slug.split("-")[1]}&amp;scope=${key}">Compare →</a></div></div>
 <div class="locator">${map}</div></div>
 <div class="controls"><div>${d.split ? "Modeled ACS estimates" : "ACS estimates"} · ${period} · 2024 dollars</div><a href="#method" id="learn">Method</a>
 <label hidden><input type="checkbox" id="margins"> 90% margins</label>
 <label hidden>Compare with <select id="reference">${titles.map((n, i) => `<option value="${i}">${n}</option>`).join("")}</select></label></div>
 <dl>${summary}</dl>
 <div class="legend"><i></i> District share <b></b> ${baseline} share · 0–100%</div>
 <div class="panels"><section>${cards[0]}</section><section>${cards[1]}</section><section>${cards[2]}</section><section>${cards[3]}${table("Poverty", "Residents with poverty status determined", [["poverty", "Below poverty line"]])}</section><section>${cards[4]}</section><section>${cards[5]}<p class="note">Median age is in years. Education includes equivalency credentials. Household income uses inflation-adjusted 2024 dollars. The mean covers ${d.coverage}% of district households.</p></section></div>
 <details id="method"><summary>Sources, geography & uncertainty</summary><p>U.S. Census Bureau · <a href="https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/">${period} American Community Survey</a> · five-year estimates. ${method}</p>
 <p>References cover all of NYC or an entire borough. The household mean divides aggregate income by households with aggregate data available. Small differences may reflect sampling or rounding. Margins are 90% margins of error, in percentage points (pp) for shares. Derived shares use approximate subset margins. Unavailable margins include modeled values, means and controlled estimates.</p>
 <p>Age B01001–3 · race and ethnicity B03002 · attainment B15003 · income B19001, B19013, B19025 · housing B25001, B25003 · poverty C17002. Demographic estimates and tree records cover different periods and populations.</p></details>
 <section id="trees"><h2>Street tree records</h2>${inventory}</section></main>
 <footer>Independent project · <a href="../../representatives/#method">Inventory method & credits</a></footer>
 <script type="module" src="../district.js"></script></body></html>`;
}
