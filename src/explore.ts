import { districtPath, offices } from "./office";
import {
  views,
  InvalidSelection,
  requireChoice,
  num,
  pct,
  esc,
  options,
  el,
  get,
  packed,
  csv,
  profile,
  scope,
  geographicOptions,
  bands,
  tier,
  picks,
  type Meta,
  type Summary,
  type View,
} from "./explorer-tools";
import "./header.css";
import "./explore.css";
import "./field.css";

type Census = Record<string, [number, number | null]>;
type Measure = [string, string, (x: number) => string];
const dollars = (x: number) => "$" + num(x);
const measures: Measure[] = [
  ["density", "Residents / km²", num],
  ["income", "Median household income", dollars],
  ["age", "Median age", (x) => x.toFixed(1)],
  ["college", "Bachelor’s or higher · 25+", pct],
  ["poverty", "Below poverty line", pct],
  ["renter", "Renters · households", pct],
  ["population", "Population", num],
];
const all: Measure[] = [
  ["empty", "Recorded empty", num],
  ["total", "Street inventory", num],
  ["share", "Recorded-empty share", pct],
  ["living", "Recorded living trees", num],
  ...measures,
];
const palette = [
  "#e8eee6",
  "#b5a3ca",
  "#845690",
  "#95d3c0",
  "#799cac",
  "#5a568d",
  "#29a390",
  "#336f7e",
  "#26335e",
];
const params = new URLSearchParams(location.search);
const requested = params.get("view") || "map";
const view: View = Object.hasOwn(views, requested)
  ? (requested as View)
  : "map";
const districtScope = /^(13|14|15|16)-(\d+)$/.exec(params.get("scope") ?? "");
const level = params.has("office")
  ? Math.max(
      0,
      offices.findIndex((o) => o.slug === params.get("office")),
    )
  : districtScope
    ? Number(districtScope[1]) - 13
    : 0;
const office = offices[level];
const metric =
  measures.find((m) => m[0] === params.get("measure")) ?? measures[0];
let meta: Meta, s: Summary;
let population: Record<string, Census> = {};
let selected: number[] = [];
let localRegion = "";
const label = (id: number) => office.label + " " + id;
const link = (id: number) => profile(districtPath(level + 13, id));
const year = params.get("year");
const isDistrict = view === "map" || view === "scatter" || view === "compare";
function address(values: Record<string, string>) {
  const u = new URL(location.href);
  // Area-specific choices must never leak into a newly selected geography.
  if (
    values.scope !== undefined &&
    values.scope !== (u.searchParams.get("scope") ?? "")
  )
    u.searchParams.delete("taxon");
  for (const [k, v] of Object.entries(values))
    if (v) u.searchParams.set(k, v);
    else u.searchParams.delete(k);
  return u.pathname + u.search;
}
function nav() {
  const root = new URL("./", location.href),
    rankings = new URL("./representatives/", root);
  if (year === "2026" || year === "2027") {
    root.searchParams.set("year", year);
    rankings.searchParams.set("year", year);
    el("home").setAttribute("href", "./?year=" + year);
  }
  const region = localRegion;
  if (meta) {
    const district =
      isDistrict && selected.length
        ? districtPath(13 + level, selected[0])
        : scope(meta, region).profile;
    if (district) {
      root.searchParams.set("district", district);
      rankings.searchParams.set("office", district.split("-")[0]);
    } else if (region) root.searchParams.set("scope", region);
  }
  el("mapLink").setAttribute("href", root.href);
  el("rankings").setAttribute("href", rankings.href);
  el("views").innerHTML = Object.entries(views)
    .map(
      ([k, v]) =>
        `<a class="${["inspect", "quality", "health", "changes"].includes(k) ? "fieldTab" : "chartTab"}" href="${esc(address({ view: k, ...(k !== "changes" ? { area: "" } : {}), ...(isDistrict && params.has("ids") && selected.length && !localRegion ? { scope: level + 13 + "-" + selected[0] } : {}) }))}" ${view === k ? 'aria-current="page"' : ""}>${v}</a>`,
    )
    .join("");
}
function update(values: Record<string, string>) {
  if (values.scope !== undefined) localRegion = values.scope;
  history.replaceState(null, "", address(values));
  nav();
}
function change(id: string, fn: (v: string) => void) {
  const e = el(id) as HTMLSelectElement;
  e.onchange = () => fn(e.value);
}
function select(k: string, n: string, o: [string, string][], v: string) {
  return `<label>${n}<select id="${k}">${options(o, v)}</select></label>`;
}
type District = {
  id: number;
  data: Record<string, number>;
  moe: Record<string, number | null>;
};
function district(id: number): District {
  const k = level + 13 + "-" + id;
  const [living, empty, total] = s.districts[k];
  const p = population[k];
  const data: Record<string, number> = {
    living,
    empty,
    total,
    share: (100 * empty) / total,
    density: p.population[0] / s.areas[k],
  };
  const moe: Record<string, number | null> = {};
  for (const [k] of measures.slice(1)) {
    data[k] = p[k][0];
    moe[k] = p[k][1];
  }
  if (level === 0) {
    data.income = Math.round(data.income / 1000) * 1000;
    data.population = Math.round(data.population / 100) * 100;
  }
  return { id, data, moe };
}
function table(headers: string[], body: string[][], caption: string) {
  return `<div class="scroll" tabindex="0" role="region" aria-label="${caption}"><table><caption>${caption}</caption><thead><tr>${headers.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${body
    .map(
      (c) =>
        `<tr><th scope="row">${c[0]}</th>${c
          .slice(1)
          .map((x) => `<td>${x}</td>`)
          .join("")}</tr>`,
    )
    .join("")}</tbody></table></div>`;
}
function download(h: string[], r: (string | number)[][]) {
  el("download").onclick = () => csv("atlas-" + view, [h, ...r]);
}
function cards(d: District) {
  const v = d.data,
    [key, n, f] = metric;
  return `<div class="cardActions"><a href="${link(d.id)}">District profile →</a><a class="pill" href="${esc(address({ view: "compare", scope: level + 13 + "-" + d.id, ids: [d.id, ...selected.filter((i) => i !== d.id)].slice(0, 4).join(",") }))}">Compare →</a></div>
 <dl>${[
   [n, f(v[key])],
   ["Recorded empty", num(v.empty)],
   ["Street inventory", num(v.total)],
   ["Empty share", pct(v.share)],
   ["Living trees", num(v.living)],
 ]
   .map(([l, x]) => `<div><dt>${l}</dt><dd>${x}</dd></div>`)
   .join("")}</dl>`;
}
function plot(rows: District[]) {
  const [k, n, f] = metric;
  const xs = rows.map((r) => r.data[k]),
    ys = rows.map((r) => r.data.share);
  const xMax = Math.max(...xs),
    xMin = Math.min(...xs),
    yMax = Math.ceil(Math.max(...ys) / 5) * 5;
  const X = (x: number) => 84 + (565 * (x - xMin)) / (xMax - xMin),
    Y = (y: number) => 421 - (361 * y) / yMax;
  const grid = Array.from({ length: 5 }, (_, i) => i / 4)
    .map((i) => {
      const x = xMin + (xMax - xMin) * i,
        y = yMax * i;
      return `<path d="M84 ${Y(y)}H650M${X(x)} 60V421" stroke="#d7e4df"/><text x="72" y="${Y(y) + 5}" text-anchor="end">${Number(y.toFixed(2))}%</text><text x="${X(x)}" y="450" text-anchor="middle">${f(x)}</text>`;
    })
    .join("");
  return `<svg viewBox="0 0 730 510" aria-label="Empty share against ${n}"><text x="84" y="30">Recorded-empty share</text>${grid}<text x="365" y="492" text-anchor="middle">${n}</text>${rows.map((d) => anchor(d, `<circle cx="${X(d.data[k])}" cy="${Y(d.data.share)}" r="8" fill="#087261" fill-opacity=".82"/>`)).join("")}</svg>`;
}
function anchor(d: District, graphic: string) {
  const title =
    label(d.id) +
    " · " +
    pct(d.data.share) +
    " empty · " +
    metric[1] +
    " " +
    metric[2](d.data[metric[0]]);
  return `<a href="${link(d.id)}" data-pick="${d.id}" aria-label="${title}" role="button" aria-pressed="false"><title>${title}</title>${graphic}</a>`;
}
async function graph(rows: District[]) {
  const [k, n, f] = metric;
  const x = bands(rows.map((r) => r.data[k])),
    y = bands(rows.map((r) => r.data.share));
  const index = (d: District) => tier(d.data.share, y) * 3 + tier(d.data[k], x);
  const map = view === "map";
  let svg = "";
  if (map) {
    const shapes = (await (
      await packed("./data/" + meta.layers[level].source + ".bin")
    ).json()) as Record<number, number[][][][]>;
    svg = `<svg class="city" viewBox="0 0 702 704" aria-label="District map of recorded-empty share and ${n}">${rows
      .map((d) => {
        const path = shapes[d.id]
          .flatMap((poly) =>
            poly.map(
              (r) =>
                "M" +
                r
                  .map(
                    ([a, b]) =>
                      Math.round((a + 74.27) * 1180) +
                      "," +
                      Math.round((40.93 - b) * 1550),
                  )
                  .join(" ") +
                "Z",
            ),
          )
          .join("");
        return anchor(
          d,
          `<path fill="${palette[index(d)]}" fill-rule="evenodd" d="${path}"/>`,
        );
      })
      .join("")}</svg>`;
  } else svg = plot(rows);
  const group = (d: District) =>
    ["Low", "Mid", "High"][tier(d.data[k], x)] +
    " / " +
    ["Low", "Mid", "High"][tier(d.data.share, y)];
  const legend = map
    ? `<div class="matrix"><strong>Empty share ↑</strong><div>${[6, 7, 8, 3, 4, 5, 0, 1, 2].map((i) => `<i data-band="${i}" style="background:${palette[i]};color:${[2, 5, 7, 8].includes(i) ? "white" : "#0d221f"}">${["L", "M", "H"][i % 3]}/${["L", "M", "H"][Math.floor(i / 3)]}</i>`).join("")}</div><strong>${n} →</strong><p>Horizontal / vertical thirds<br>Low · mid · high</p><p>Upper limits for low and mid<br>${n} · ${x.map(f).join(" / ")}<br>Empty share · ${y.map(pct).join(" / ")}</p></div>`
    : `<p>One point per district. Select a point to inspect it.</p>`;
  el("display").innerHTML =
    `<div class="duo"><div class="graphic"><a class="skip" href="#inspect">Use district selector</a>${svg}<div id="selection"></div></div><aside><label>Inspect district<select id="inspect">${options(
      rows.map((r) => [String(r.id), label(r.id)]),
      "",
    )}</select></label><div id="inspectCard" aria-live="polite"></div>${legend}</aside></div>`;
  function inspect(id: number, setScope = true) {
    const d = rows.find((r) => r.id === id)!;
    selected = [id, ...selected.filter((i) => i !== id)].slice(0, 4);
    (el("inspect") as HTMLSelectElement).value = String(id);
    el("inspectCard").innerHTML = cards(d);
    const [horizontal, vertical] = group(d).split(" / ");
    el("selection").innerHTML =
      `<strong>${label(id)}</strong><span>${n} ${f(d.data[k])}${map ? " (" + horizontal + ")" : ""}</span><span>${pct(d.data.share)} empty${map ? " (" + vertical + ")" : ""}</span>`;
    for (const cell of document.querySelectorAll<HTMLElement>("[data-band]"))
      cell.classList.toggle("current", Number(cell.dataset.band) === index(d));
    for (const a of document.querySelectorAll<SVGAElement>("[data-pick]"))
      a.setAttribute("aria-pressed", String(Number(a.dataset.pick) === id));
    if (setScope)
      update({ ids: selected.join(","), scope: 13 + level + "-" + id });
  }
  for (const a of document.querySelectorAll<SVGAElement>("[data-pick]")) {
    a.onclick = (e) => {
      e.preventDefault();
      inspect(Number(a.dataset.pick));
    };
    a.onkeydown = (e) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        inspect(Number(a.dataset.pick));
      }
    };
  }
  change("inspect", (s) => inspect(+s));
  inspect(selected[0], false);
  const h = [
    "District",
    n,
    "Empty share",
    "Empty",
    "Inventory",
    "Living",
    ...(map ? ["X / Y bands"] : []),
  ];
  const data = rows.map((d) => [
    label(d.id),
    f(d.data[k]),
    pct(d.data.share),
    num(d.data.empty),
    num(d.data.total),
    num(d.data.living),
    ...(map ? [group(d)] : []),
  ]);
  el("values").innerHTML = table(
    h,
    data.map((r, i) => [
      `<a href="${link(rows[i].id)}">${r[0]}</a>`,
      ...r.slice(1),
    ]),
    "District values · NYC portions",
  );
  download(h, data);
}
function compare(rows: District[]) {
  el("controls").insertAdjacentHTML(
    "beforeend",
    select(
      "add",
      "Select up to four",
      [
        ["", "Add district…"],
        ...rows
          .filter((d) => !selected.includes(d.id))
          .map((d): [string, string] => [String(d.id), label(d.id)]),
      ],
      "",
    ),
  );
  (el("add") as HTMLSelectElement).disabled = selected.length >= 4;
  const updateRows = (ids: number[]) => {
    selected = ids;
    update({ ids: ids.join(","), scope: level + 13 + "-" + ids[0] });
    el("add").parentElement!.remove();
    compare(rows);
    (ids.length === 4
      ? el("display").querySelector("button")!
      : el("add")
    ).focus();
  };
  change("add", (v) => {
    if (v) updateRows([...selected, +v]);
  });
  const ds = selected.map((i) => rows.find((r) => r.id === i)!);
  const headers = ds.map((d) => label(d.id));
  const names = ds.map(
    (d) =>
      `<a href="${link(d.id)}"><span>${office.label} </span>${d.id} →</a> <button aria-label="Remove ${label(d.id)}" data-remove="${d.id}" ${ds.length === 1 ? "disabled" : ""}>×</button>`,
  );
  const data = all.map(([key, n, f]) => [
    n,
    ...ds.map((d) => {
      const value = d.data[key],
        scale = ["college", "poverty", "renter", "share"].includes(key)
          ? 100
          : Math.max(...ds.map((r) => r.data[key]));
      const margin = d.moe[key];
      return `<strong>${f(value)}</strong>${margin != null ? `<small>± ${key === "income" ? dollars(margin) : key === "age" ? margin.toFixed(1) : key === "population" ? num(margin) : margin.toFixed(1) + " pp"}</small>` : ""}<i class="meter"><b style="width:${(value * 100) / (scale || 1)}%"></b></i>`;
    }),
  ]);
  el("display").innerHTML =
    `<div id="comparison">${table(["Measure", ...names], data, "NYC portions · " + office.label)}</div><p>Percentage bars use 0–100%. Other rows start at zero and end at the largest selected value. ± shows available 90% margins.</p>`;
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "[data-remove]",
  ))
    button.onclick = () =>
      updateRows(selected.filter((id) => id !== Number(button.dataset.remove)));
  download(
    ["Measure", ...headers],
    all.flatMap(([k, n]) => [
      [n, ...ds.map((d) => d.data[k])],
      ...(ds.some((d) => d.moe[k] != null)
        ? [[n + " margin", ...ds.map((d) => d.moe[k] ?? "")]]
        : []),
    ]),
  );
}
async function activity(area: ReturnType<typeof scope>) {
  const events: number[][] = await (await packed("forest/activity.bin")).json();
  const last = Number(s.cutoff.slice(0, 4));
  const data = Array.from({ length: last - 2015 + 1 }, (_, i) => [
    2015 + i,
    0,
    0,
    0,
    0,
  ]);
  for (const r of events)
    if (area.match(r) && r[6] >= 2015 && r[6] <= last) {
      const v = data[r[6] - 2015];
      v[1 + r[7]] += r[9];
      if (r[8]) v[3 + r[7]] += r[9];
    }
  function bars(i: number, title: string, color: string) {
    const max = Math.max(...data.map((r) => r[i]));
    return `<section><div class="chartTitle"><h2>${title}</h2><span>${num(data.reduce((a, r) => a + r[i], 0))} records</span></div>
 <div class="timeline">${data.map((r) => `<div><span>${r[i] ? num(r[i]) : "—"}</span><i style="--size:${(r[i] * 100) / (max || 1)}%;height:${(r[i] * 88) / (max || 1)}%;background:${color}"></i><b>${r[0]}${r[0] === last ? "*" : ""}</b></div>`).join("")}</div></section>`;
  }
  el("display").innerHTML =
    `<div class="events">${bars(1, "Recorded plantings", "#087968")}${bars(2, "Completed removals", "#855187")}</div><p>Separate scales · — no qualifying record · * through ${s.cutoff}. Sparse finish dates, especially before 2025, limit comparisons. No net-change or survival estimate.</p>`;
  const headers = [
    "Year",
    "Planted",
    "Removed",
    "Approx. planted",
    "Approx. removed",
  ];
  el("values").innerHTML = table(
    headers,
    data.map((r) => [
      String(r[0]),
      ...r.slice(1).map((n) => (n ? num(n) : "—")),
    ]),
    "Dated tree records",
  );
  download(
    headers,
    data.map((r) => r.map((n) => n || "")),
  );
}
async function start() {
  nav();
  [meta, s, population] = await Promise.all([
    get<Meta>("data/manifest.json"),
    get<Summary>("forest/summary.json"),
    isDistrict
      ? get<Record<string, Census>>("districts/" + office.slug + ".json")
      : {},
  ]);
  const places = geographicOptions(meta);
  const region = params.get("scope") ?? "";
  const resolved = places.find(([key]) => key === region);
  const accepted = new Set(
    "view scope office ids measure year area outcome cd street density taxon records issue inspectPrecision qualityPrecision minimum cover hvi inspected follow observation".split(
      " ",
    ),
  );
  for (const key of params.keys())
    requireChoice(accepted.has(key) && params.getAll(key).length === 1);
  requireChoice(!!resolved && Object.hasOwn(views, requested));
  if (params.has("office")) requireChoice(params.get("office") === office.slug);
  if (params.has("measure")) requireChoice(metric[0] === params.get("measure"));
  if (params.has("year")) requireChoice(year === "2026" || year === "2027");
  if (districtScope && params.has("office"))
    requireChoice(Number(districtScope[1]) === level + 13);
  if (params.has("ids")) {
    if (!isDistrict && view !== "changes" && view !== "health")
      requireChoice(!!districtScope);
    const ids = params.get("ids")!.split(",");
    requireChoice(
      ids.length <= 4 &&
        new Set(ids).size === ids.length &&
        ids.every((k) => Object.hasOwn(meta.layers[level].areas, k)),
    );
    if (districtScope)
      requireChoice(
        districtScope[2] === ids[0] && +districtScope[1] === level + 13,
      );
  }
  if (params.has("area") && view !== "changes")
    requireChoice(
      (params.get("area") === "-1" && !region) ||
        region === "12-" + params.get("area"),
    );
  // Health accepts legacy links with a validated legislative selection but
  // displays community districts. Carry the first political ID on exit only.
  if (view === "health" && params.has("ids") && !districtScope) {
    if (region) update({ ids: "", scope: region });
    else update({ scope: 13 + level + "-" + params.get("ids")!.split(",")[0] });
  } else localRegion = region;
  const titles = {
    map: "District patterns",
    scatter: "Empty share by district",
    compare: "District comparison",
    activity: "Planting & removal records",
    species: "Street tree species",
    gaps: "Street tree gaps",
    inspect: "Inspection candidates",
    quality: "Record quality",
    health: "Canopy & emergency visits",
    changes: "Inventory changes",
  };
  el("title").textContent = titles[view];
  document.title = titles[view] + " · Tree Pit Atlas";
  if (view === "health" || view === "changes") {
    const m = await import("./context");
    await m.context(view, meta, params, update);
  } else if (isDistrict) {
    const rows = Object.keys(meta.layers[level].areas).map((k) =>
      district(Number(k)),
    );
    selected = picks(
      rows.map((d) => d.id),
      params.get("ids") ??
        (districtScope && Number(districtScope[1]) === 13 + level
          ? districtScope[2]
          : level === 0
            ? "6,50"
            : null),
    );
    el("controls").innerHTML = select(
      "office",
      "Office",
      offices.map((o) => [o.slug, o.label]),
      office.slug,
    );
    change("office", (office) =>
      location.assign(address({ office, ids: "", scope: "", area: "" })),
    );
    el("context").textContent =
      "NYC portions · " +
      (level ? "ACS estimates" : "Modeled ACS estimates") +
      " 2020–24" +
      (view === "compare" || metric[0] === "income" ? " · 2024 dollars" : "") +
      ` · Spaces ${meta.sources["82zj-84is"].updated} · Trees ${s.cutoff}`;
    if (view === "compare") compare(rows);
    else {
      el("controls").insertAdjacentHTML(
        "beforeend",
        select(
          "measure",
          "Compare empty share with",
          measures.map(([k, n]) => [k, n]),
          metric[0],
        ),
      );
      change("measure", (measure) => location.assign(address({ measure })));
      await graph(rows);
    }
  } else {
    const area = scope(meta, region);
    el("controls").innerHTML =
      select("scope", "Geography", places, region) +
      (area.profile
        ? `<a class="toProfile" href="${profile(area.profile)}">District profile →</a>`
        : "");
    change("scope", (scope) => {
      const [k, n] = scope.split("-");
      location.assign(
        address({
          scope,
          office: "",
          ids: "",
          area: "",
          taxon: "",
          ...(Number(k) >= 13 ? { office: offices[+k - 13].slug, ids: n } : {}),
        }),
      );
    });
    el("context").textContent =
      `NYC Parks · ${s.cutoff} · Street spaces ${meta.sources["82zj-84is"].updated}` +
      (view === "gaps"
        ? " · Centerline " + meta.sources["inkn-q76z"].updated
        : "");
    if (view === "quality" || view === "inspect") {
      const { review } = await import("./review");
      await review(view, meta, area, params, update, resolved![1]);
    } else if (view === "activity") await activity(area);
    else {
      const module = await import("./street-map");
      await module.streetMap(view, area, s, params, update);
    }
  }
  nav();
  if (!el("sources").dataset.custom)
    el("sources").innerHTML = `<summary>Definitions & sources</summary>
 <p>${num(meta.inventory.mappedEmpty)} Empty street spaces ÷ ${num(meta.inventory.mappedEmpty + meta.inventory.mappedPopulated)} comparable records (Empty + Populated) citywide. This fixed record status cannot establish physical vacancy, plantability or a plan. Assignment uses space coordinates including approximate fallbacks.</p>
 <p>${num(s.counts.living)} distinct linked Full trees in Excellent through Critical condition, excluding Dead, Unknown and later qualifying removals. ${num(s.counts.approxLiving)} approximate locations. ${num(s.counts.sharedSpaces)} Empty spaces also have a living tree record. The layers count different things. Conditions can be stale.</p>
 <p>Species groups use recorded scientific names, pooling cultivars and separating unresolved labels. Richness counts distinct resolved labels. Street density counts living records on selected constructed street segments at least 60 m long with four or more linked spaces. Unshown streets lack sufficient evidence. This does not measure canopy.</p>
 <p>Activity uses Tree Points’ PlantedDate or one uncancelled Closed tree removal with ActualFinishDate linked by tree ID directly or through inspection. Both series use trees linked to the current comparable street inventory. Missing dates, retirements and reporting changes limit coverage. Only ${num(s.audit.finished)} of ${num(s.audit.closed)} closed removal orders have finish dates citywide across all sites.</p>
 <p>ACS 2020–24 population per km² of DCP 26c mapped district area within NYC. Council estimates use block-group population and housing weights. See individual profiles for precision and coverage. District associations cannot explain causes or individual outcomes.</p>
 <p>${[
   ["82zj-84is", "Planting spaces"],
   ["hn5i-inap", "Tree Points"],
   ["bdjm-n7q4", "Work orders"],
   ["4pt5-3vv4", "Inspections"],
   ["inkn-q76z", "Centerline · " + meta.sources["inkn-q76z"].updated],
   [meta.layers[level].source, "DCP districts"],
 ]
   .map(([k, n]) => `<a href="https://data.cityofnewyork.us/d/${k}">${n}</a>`)
   .join(
     " · ",
   )} · <a href="https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/">US Census Bureau</a></p>`;
  if (el("download").onclick) el("download").removeAttribute("disabled");
  el("loading").hidden = true;
  document.body.dataset.ready = view;
}
start().catch((e) => {
  if (e instanceof InvalidSelection) {
    el("controls").replaceChildren();
    el("display").replaceChildren();
    el("values").replaceChildren();
    el("download").setAttribute("disabled", "");
    el("download").onclick = null;
    el("sources").hidden = true;
    el("loading").innerHTML =
      `This link has an invalid or conflicting selection. No records were exported. <a href="./explore.html?view=${view}">${isDistrict || view === "health" ? "Open default view" : "Use New York City"}</a>`;
    document.body.dataset.ready = "invalid";
    return;
  }
  console.error(e);
  for (const id of ["display", "controls", "values", "sources"])
    el(id).hidden = true;
  el("loading").innerHTML =
    'This view couldn’t load. <button id="retry">Retry</button>';
  el("retry").onclick = () => location.reload();
});
