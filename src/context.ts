import {
  get,
  requireChoice,
  el,
  num,
  pct,
  esc,
  options,
  csv,
  type Meta,
} from "./explorer-tools";
import "./context.css";
type Update = (state: Record<string, string>) => void;
type CD = {
  id: number;
  name: string;
  path: string;
  canopy: number;
  acres: number;
  land: number;
  heat: number | null;
  asthma: number;
};
type Snapshot = {
  codes: string[];
  totals: number[][];
  sources: Record<string, { updated: string }>;
  digest: string;
  ambiguous: { spaces: number; trees: number };
};
type Delta = Record<string, number>;
const select = (
  id: string,
  label: string,
  list: [string, string][],
  val: string,
) => `<label>${label}<select id="${id}">${options(list, val)}</select></label>`;
const control = (id: string) => el(id) as HTMLSelectElement;
function table(name: string, cols: string[], rows: string) {
  el("values").innerHTML =
    `<div class="scroll" role="region" aria-label="${name}" tabindex="0"><table><caption>${name}</caption><thead><tr>${cols.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
function sources(html: string) {
  el("sources").dataset.custom = "yes";
  el("sources").innerHTML =
    "<summary>Definitions &amp; sources</summary>" + html;
}
async function health(params: URLSearchParams, update: Update) {
  const { cd } = await get<{ cd: CD[] }>("field/context.json");
  if (params.has("cd"))
    requireChoice(cd.some((d) => String(d.id) === params.get("cd")));
  if (params.has("outcome"))
    requireChoice(["heat", "asthma"].includes(params.get("outcome")!));
  let chosen =
    cd.find((d) => String(d.id) === params.get("cd")) ??
    cd.find((d) => d.id === 301)!;
  el("controls").innerHTML =
    select(
      "outcome",
      "Emergency department visits",
      [
        ["heat", "Heat stress"],
        ["asthma", "Childhood asthma"],
      ],
      params.get("outcome") ?? "heat",
    ) +
    select(
      "cd",
      "Community district",
      cd.map((d) => [String(d.id), d.id + " · " + d.name]),
      String(chosen.id),
    );
  function draw() {
    const field = control("outcome").value === "asthma" ? "asthma" : "heat",
      heat = field === "heat";
    const period = heat
        ? "2018–22 · May–Sep annual average, age-adjusted"
        : "2023 · Ages 5–17",
      unit = heat ? "per 100,000 residents" : "per 10,000 children",
      name = heat ? "Heat stress" : "Asthma";
    const rate = (d: CD) => d[field]?.toFixed(1) ?? "Suppressed";
    const reported = cd.filter((d) => d[field] !== null);
    el("context").textContent =
      `${period} · ${unit} · ${reported.length}/59 districts reported · Canopy 2017–21`;
    const grid = Array.from(
      { length: 6 },
      (_, i) =>
        `<path stroke="#dde7e2" d="M50 ${355 - i * 61}h510 M${50 + 102 * i} 50v305"/><text x="38" y="${361 - i * 61}" text-anchor="end">${i * (heat ? 5 : 100)}</text><text x="${50 + i * 102}" y="386" text-anchor="middle">${i * 10}%</text>`,
    ).join("");
    const desc = (d: CD) =>
      esc(`${d.id} · ${d.name}, ${pct(d.canopy)} canopy, ${rate(d)} ${unit}`);
    el("display").innerHTML =
      `<div class="duo healthPanel"><div class="graphic">
<a class="skip" href="#values">Skip points to data table</a><svg viewBox="0 0 610 447" role="group" aria-label="Canopy and ${name.toLowerCase()} visits by community district">
<text x="50" y="26">${name} visits ${unit}</text>${grid}
<text x="305" y="431" text-anchor="middle">Land with tree canopy</text>
${reported.map((d) => `<a role="button" tabindex="0" data-cd="${d.id}" aria-label="${desc(d)}"><title>${desc(d)}</title><circle pointer-events="all" cx="${50 + d.canopy * 10.2}" cy="${355 - d[field]! * (heat ? 12.2 : 0.61)}" r="8" fill="#116456" fill-opacity=".8"/></a>`).join("")}</svg>
<p>Each point represents one community district. ${heat ? "Two suppressed rates are omitted from the plot. " : ""}Area-level patterns cannot establish causes or individual risk.</p></div>
<aside><div id="cdInfo" aria-live="polite"></div>
<svg class="cdMap" viewBox="0 0 702 704" aria-hidden="true">${cd.map((d) => `<path data-cd="${d.id}" fill-rule="evenodd" d="${d.path}"><title>${desc(d)}</title></path>`).join("")}</svg>
<p>Choose a district on either chart or in the table.</p></aside></div>`;
    table(
      "Community districts",
      ["District", "Canopy", name + " visits " + unit],
      cd
        .map(
          (d) =>
            `<tr><th scope="row"><button data-cd="${d.id}">${d.id} · ${esc(d.name)}</button></th><td>${pct(d.canopy)}</td><td>${rate(d)}</td></tr>`,
        )
        .join(""),
    );
    function mark(d: CD) {
      chosen = d;
      control("cd").value = String(d.id);
      el("cdInfo").innerHTML =
        `<span class="eyebrow">Community district ${d.id}</span><h2>${esc(d.name)}</h2>
<div class="cdRates"><div><b>${pct(d.canopy)}</b>Canopy</div><div><b>${rate(d)}</b>${name} · ${unit}</div></div>
<p>${num(d.acres)} canopy acres of ${num(d.land)} land acres</p>`;
      document.querySelectorAll("[data-cd]").forEach((e) => {
        const active = e.getAttribute("data-cd") === String(d.id);
        if (e.tagName === "path") e.classList.toggle("chosen", active);
        else e.setAttribute("aria-pressed", String(active));
      });
      update({ cd: String(chosen.id), outcome: field });
    }
    document.querySelectorAll<HTMLElement>("[data-cd]").forEach((e) => {
      const pick = () => mark(cd.find((d) => d.id === Number(e.dataset.cd))!);
      e.onclick = pick;
      if (e.tagName === "a")
        e.onkeydown = (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            pick();
          }
        };
    });
    control("cd").onchange = () =>
      mark(cd.find((d) => String(d.id) === control("cd").value)!);
    el("download").onclick = () =>
      csv("nyc-cd-" + field, [
        [
          "Community district",
          "Area",
          "Canopy % 2017-21",
          "Canopy acres",
          "Land acres",
          name + " ED visits " + unit,
          "Period",
          "NYC Health measure",
          "Canopy credit",
        ],
        ...cd.map((d) => [
          d.id,
          d.name,
          d.canopy,
          d.acres,
          d.land,
          rate(d),
          period,
          heat ? 1405 : 1196,
          "NYC Parks / UVM / TNC",
        ]),
      ]);
    mark(chosen);
  }
  control("outcome").onchange = draw;
  draw();
  sources(`<p>Tree canopy as a share of district land, from 2017–21 LiDAR. <a href="https://services3.arcgis.com/xJHn8F2NTtwCMFtX/ArcGIS/rest/services/StoryMapCanopy2021/FeatureServer/2">NYC Parks / UVM / TNC</a>. The 59 common community district codes have at least 97% polygon overlap relative to the larger outline. Special districts excluded. Boundaries and periods differ slightly.</p>
<p><a href="https://github.com/nychealth/EHDP-data/tree/production/indicators/data">NYC Health</a> · Heat stress 2443/1405, asthma 2379/1196. Rates count visits, not unique patients. No imputation. Geography adapted from NYC Health CD outlines under <a href="field/Health-LICENSE.txt">Apache 2.0</a>. <a href="field/context.json">Source digests &amp; data</a>.</p>`);
}

const labels: Record<string, string> = {
  toPopulated: "Empty → Populated",
  toEmpty: "Populated → Empty",
};
for (const [k, n] of [
  ["space", "Space"],
  ["tree", "Living tree"],
]) {
  for (const [action, label] of Object.entries({
    new: "new ID",
    missing: "ID absent",
    entered: "entered scope",
    left: "left scope",
    movedFrom: "moved out",
    movedTo: "moved in",
    ambiguous: "unresolved ID",
  }))
    labels[action + k] = n + " · " + label;
}
async function changes(meta: Meta, params: URLSearchParams, update: Update) {
  const { now, prior, delta } = await get<{
    now: Snapshot;
    prior: Snapshot | null;
    delta: Delta[] | null;
  }>("field/changes.json");
  const areas = meta.neighborhoods.areas;
  if (
    now.codes.length !== areas.length ||
    areas.some((a, i) => a.code !== now.codes[i]) ||
    !!prior !== !!delta
  )
    throw Error("Snapshot mismatch");
  const indices = areas
    .map((_, i) => i)
    .sort((a, b) => now.totals[b][0] - now.totals[a][0]);
  const title = (i: number) =>
    i < 0
      ? "New York City"
      : i === 0
        ? "Unassigned"
        : areas[i].name + " · " + areas[i].code;
  const opts: [string, string][] = [
    ["-1", "New York City"],
    ...indices
      .slice()
      .sort((a, b) => title(a).localeCompare(title(b)))
      .map((i): [string, string] => [String(i), title(i)]),
  ];
  const scope = params.get("scope") ?? "";
  const pre =
    params.get("area") ?? (/^12-\d+$/.test(scope) ? scope.slice(3) : "-1");
  requireChoice(opts.some(([k]) => k === pre));
  const dates = (s: Snapshot) =>
    `Spaces ${s.sources["82zj-84is"].updated} · Trees ${s.sources["hn5i-inap"].updated}`;
  el("context").textContent = (prior ? dates(prior) + " → " : "") + dates(now);
  el("controls").innerHTML = select(
    "area",
    "Neighborhood · NTA 2020",
    opts,
    pre,
  );
  const fields = ["Empty", "Populated", "Living trees"];
  const sum = (i: number, read: (j: number) => number) =>
    i >= 0 ? read(i) : indices.reduce((x, j) => x + read(j), 0);
  const totals = (s: Snapshot, i: number) =>
    fields.map((_, n) => sum(i, (j) => s.totals[j][n]));
  const diffs = (i: number) =>
    delta
      ? Object.keys(labels).map((k) => sum(i, (j) => delta[j][k] ?? 0))
      : [];
  function draw() {
    const i = Number(control("area").value);
    const city = i < 0,
      rows = city ? indices : [i],
      before = prior ? totals(prior, i) : null;
    const here = totals(now, i);
    el("display").innerHTML =
      `<div class="statusBoard" role="status"><div class="eyebrow">${prior ? "Two inventories" : "Baseline only"}</div><h2>${esc(title(i))}</h2><div class="totals">${fields.map((f, j) => `<div><b>${num(here[j])}</b>${f}${before ? `<small>Previously ${num(before[j])}</small>` : ""}</div>`).join("")}</div>
<p>${prior ? "Changes describe records. A missing ID does not establish removal or death." : "No later comparable inventory. Changes in status and missing tree IDs will appear after the next verified snapshot."}</p></div>
<p>Empty and Populated are street space statuses. Living trees can overlap Empty records. ${now.ambiguous.spaces} ambiguous space IDs citywide · ${now.ambiguous.trees} ambiguous tree IDs citywide.</p>`;
    if (delta)
      el("display").insertAdjacentHTML(
        "beforeend",
        `<div class="diffList">${diffs(i)
          .map(
            (n, j) => `<div>${Object.values(labels)[j]} <b>${num(n)}</b></div>`,
          )
          .join("")}</div>`,
      );
    const cols = [
      "Neighborhood",
      ...fields,
      ...(delta ? Object.values(labels).slice(0, 2) : []),
    ];
    table(
      city ? "Neighborhood inventories" : "Neighborhood inventory",
      cols,
      rows
        .map(
          (j) =>
            `<tr><th scope="row">${city ? `<button data-area="${j}">${esc(title(j))}</button>` : esc(title(j))}</th>${[...now.totals[j], ...diffs(j).slice(0, 2)].map((v) => `<td>${num(v)}</td>`).join("")}</tr>`,
        )
        .join(""),
    );
    document.querySelectorAll<HTMLButtonElement>("[data-area]").forEach(
      (e) =>
        (e.onclick = () => {
          control("area").value = e.dataset.area!;
          draw();
          control("area").focus();
        }),
    );
    el("download").onclick = () =>
      csv("nta-inventory", [
        [
          "NTA",
          "Neighborhood",
          "Latest",
          ...fields,
          "Archive SHA256",
          ...(prior
            ? [
                "Prior",
                ...fields.map((n) => "Prior " + n),
                "Prior SHA256",
                ...Object.values(labels),
              ]
            : []),
        ],
        ...rows.map((j) => [
          now.codes[j],
          areas[j].name,
          dates(now),
          ...now.totals[j],
          now.digest,
          ...(prior
            ? [dates(prior), ...prior.totals[j], prior.digest, ...diffs(j)]
            : []),
        ]),
      ]);
    update({
      area: String(i),
      scope: i > 0 ? "12-" + i : "",
      office: "",
      ids: "",
      taxon: "",
    });
  }
  control("area").onchange = draw;
  draw();
  sources(`<p>Street-space and linked Full living-tree records are compared by stable GlobalID. New and absent IDs differ from records entering or leaving the eligible group. Reassigned neighborhoods are counted as moves, separately from same-area status transitions. Ambiguous IDs stay unassigned. Coordinates can be approximate. Changes can reflect corrections or reporting lag.</p>
<p>Only later source versions with distinct digests qualify. Dates reflect dataset updates, not site visits. <a href="field/changes.json">Snapshot dates, counts &amp; hashes</a> · NYC Parks <a href="https://data.cityofnewyork.us/d/82zj-84is">Planting spaces</a> · <a href="https://data.cityofnewyork.us/d/hn5i-inap">Tree points</a> · <a href="https://data.cityofnewyork.us/d/4pt5-3vv4">Inspections</a> · <a href="https://data.cityofnewyork.us/d/bdjm-n7q4">Work orders</a>.</p>`);
}
export async function context(
  view: "health" | "changes",
  meta: Meta,
  params: URLSearchParams,
  update: Update,
) {
  if (view === "health") await health(params, update);
  else await changes(meta, params, update);
}
