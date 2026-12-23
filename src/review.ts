import {
  csv,
  requireChoice,
  el,
  esc,
  get,
  num,
  options,
  packed,
  type Area,
  type Meta,
} from "./explorer-tools";
import {
  frame,
  list,
  surface,
  extent,
  longitude,
  latitude,
  type XY,
} from "./street-map";
import type { Row } from "./analysis";
type Live = [number, string][];
type Observation = [number, string, string, string];
const observed = (b: Bed) =>
  b.facts.some((f) =>
    ["Full", "Shaft", "Shaft- Uprooted", "Stump", "Stump - Uprooted"].includes(
      f[2],
    ),
  );
const full = (b: Bed) =>
  b.facts.some(
    (f) =>
      f[2] === "Full" &&
      ["Excellent", "Good", "Fair", "Poor", "Critical"].includes(f[3]),
  );
const describe = (b: Bed) =>
  b.facts.map(
    ([id, kind, form, condition]) =>
      `#${id} · ${kind || "Type unknown"} · ${form || "Structure unreported"} / ${condition || "Condition unreported"}`,
  );
type Bed = {
  facts: Observation[];
  row: Row;
  inspection: string;
  trees: Live;
  point: XY;
  mx: number;
  my: number;
  cover: number | null;
  hvi: number | null;
  total: number;
};
const states = [
  "Empty",
  "Empty · Do Not Plant",
  "Retired",
  "Retired · Do Not Plant",
];
const minimum = [
  ["0", "Any count"],
  ["250", "250+"],
  ["500", "500+"],
  ["1000", "1,000+"],
  ["1500", "1,500+"],
];
const issues = [
  ["living", "Living tree link"],
  ["conflict", "All tree conflicts"],
  ["approx", "Approximate location"],
  ["stale", "Last inspection before 2022"],
  ["unknown", "No dated inspection"],
  ["closed", "DNP or retired"],
  ["all", "All Empty records"],
];
const flagText = (r: Row) =>
  [
    r[5] & 16 ? "Tree conflict" : "",
    r[5] & 1 ? "Open work" : "",
    r[5] & 256 ? "Open planting order" : "",
    r[5] & 2 ? "Planting evidence" : "",
    r[9] ? "Approximate" : "",
    r[5] & 32 ? "No linked history" : "",
  ]
    .filter(Boolean)
    .join(" · ") || "Other history";
const site = "https://data.cityofnewyork.us/d/";
const sources = `<summary>Methods & sources</summary><p>Each row is a street planting space. Candidates require literal Empty status. The initial screen uses source geometry, a dated closed inspection since 2022, and no linked Full tree, stump, shaft, open work or planting evidence. The date is the latest linked closed inspection’s inspection date, regardless of inspection type. It cannot verify current vacancy. All observations tied on that date are retained. Full, Shaft, uprooted Shaft or Stump are review flags. Full with a living condition means Excellent through Critical at inspection. A later edit, retirement or removal may supersede that observation. Missing structure does not establish vacancy. Shared coordinates can represent distinct IDs. The year cutoffs are adjustable review criteria, not Parks standards. No open order in these files does not rule out a plan.</p>
<p>Living links use distinct Full Tree Points in Excellent through Critical condition without a qualifying later completed removal. One space can have multiple trees. The broader conflict flag also includes shafts, stumps and Full records outside that definition. An approximate point uses an address fallback. Space and tree edits are separate from inspection dates. DNP means Do Not Plant. Retired and DNP records are shown separately and never enter candidate lists. Unmapped and ambiguous records are excluded.</p>
<p>Neighborhood counts use all mapped Empty street records across each whole 2020 NTA before other filters. Canopy is percent of land, from 2017–21 LiDAR. HVI is NYC Health’s 2023 Heat Vulnerability Index, 1–5. Green space contributes to HVI. The filters overlap and are never added into a score. 197 of 262 NTA codes have an HVI. Unknowns only pass an unrestricted filter. These area measures do not describe individual sites.</p><p>
<a href="${site}82zj-84is">Planting spaces</a> · <a href="${site}hn5i-inap">Tree Points</a> · <a href="${site}4pt5-3vv4">Inspections</a> · <a href="${site}bdjm-n7q4">Work orders</a> · <a href="${site}9nt8-h7nd">DCP areas</a> · <a href="https://www.arcgis.com/home/item.html?id=33f084d23bb540259f53e6c25d2cd4e7">NYC Parks, University of Vermont & The Nature Conservancy</a> · <a href="https://github.com/nychealth/EHDP-data/blob/production/indicators/data/2411.json">NYC Health HVI</a> · <a href="./field/Health-LICENSE.txt">License</a></p>`;
export async function review(
  view: "inspect" | "quality",
  meta: Meta,
  area: Area,
  params: URLSearchParams,
  update: (values: Record<string, string>) => void,
  geography: string,
) {
  const candidates = view === "inspect";
  const [context, audit, parts] = await Promise.all([
    get<{ nta: Record<string, [number | null, number | null]> }>(
      "field/context.json",
    ),
    get<{ totals: Record<number, number> }>("field/review.json"),
    Promise.all(
      area.boroughs.map(async (b) =>
        Promise.all([
          packed("data/" + b + ".bin").then((r) => r.json() as Promise<Row[]>),
          packed("field/review-" + b + ".bin").then(
            (r) => r.json() as Promise<[number, string, Live, Observation[]][]>,
          ),
        ]),
      ),
    ),
  ]);
  const beds: Bed[] = [];
  for (const [rows, extras] of parts) {
    let i = 0;
    for (const row of rows) {
      if (row[4] !== 0) continue;
      const [oid, inspection, trees, facts] = extras[i++];
      if (
        !facts ||
        Boolean(inspection) !== Boolean(facts.length) ||
        row[0] !== oid
      )
        throw Error("Evidence index mismatch");
      if (
        (candidates && row[3]) ||
        (area.column && !area.members.includes(Number(row[area.column])))
      )
        continue;
      const [cover, hvi] = context.nta[
        meta.neighborhoods.areas[row[12]].code
      ] ?? [null, null];
      beds.push({
        row,
        inspection,
        trees,
        facts,
        cover,
        hvi,
        total: audit.totals[row[12]] ?? 0,
        point: [row[1], row[2]],
        mx: longitude(row[1]),
        my: latitude(row[2]),
      });
    }
    if (i !== extras.length) throw Error("Extra evidence rows");
  }
  const controls = el("controls");
  const defaults: Record<string, string> = {};
  function field(
    key: string,
    title: string,
    values: string[][],
    initial: string,
  ) {
    defaults[key] = initial;
    const v = params.get(key === "precision" ? view + "Precision" : key);
    requireChoice(v === null || values.some(([k]) => k === v));
    controls.insertAdjacentHTML(
      "beforeend",
      `<label>${title}<select id="${key}">${options(values as [string, string][], values.some(([k]) => k === v) ? v! : initial)}</select></label>`,
    );
  }
  if (candidates) {
    field(
      "observation",
      "Observed structure",
      [
        ["all", "All observations"],
        ["structure", "Structure recorded"],
        ["full", "Full · living condition"],
        ["ties", "Multiple on same date"],
        ["clear", "No structure flag"],
      ],
      "all",
    );
    field("minimum", "Empty in whole NTA", minimum, "500");
    field(
      "cover",
      "Canopy · up to",
      [
        ["100", "Any cover"],
        ...["10", "15", "20", "25", "30", "40"].map((n) => [n, n + "%"]),
      ],
      "20",
    );
    field(
      "hvi",
      "HVI · at least",
      [
        ["0", "Any or unknown"],
        ["1", "1+ (known)"],
        ["2", "2+"],
        ["3", "3+"],
        ["4", "4+"],
        ["5", "5"],
      ],
      "4",
    );
    field(
      "inspected",
      "Closed inspection date",
      [
        ["2024", "Since 2024"],
        ["2022", "Since 2022"],
        ["2018", "Since 2018"],
        ["any", "Any or unknown"],
      ],
      "2022",
    );
    field(
      "follow",
      "Work & planting",
      [
        ["strict", "Exclude both"],
        ["open", "Exclude open work"],
        ["any", "Include all history"],
      ],
      "strict",
    );
  } else field("issue", "Review queue", issues, "living");
  field(
    "precision",
    "Coordinates",
    [
      ["all", "All points"],
      ["source", "Source geometry"],
      ["approx", "Approximate only"],
    ],
    candidates ? "source" : "all",
  );
  controls.insertAdjacentHTML(
    "beforeend",
    '<button id="restore">Reset</button>',
  );
  const value = (k: string) => (el(k) as HTMLSelectElement).value;
  el("context").textContent =
    `Spaces ${meta.sources["82zj-84is"].updated} · Trees, orders & inspections ${meta.sources["hn5i-inap"].updated}` +
    (candidates
      ? " · Canopy 2017–21 · HVI 2023"
      : " · Last dated closed inspection");
  el("sources").innerHTML = sources;
  el("sources").dataset.custom = "yes";
  frame();
  const warning = candidates
    ? "Field inspection only. Vacancy, plans and suitability are unverified."
    : "Review records only. Conflicts and old dates do not establish current conditions.";
  el("display").insertAdjacentHTML(
    "afterbegin",
    `<p class="caution"><strong role="status" id="compactCount"></strong>${warning} ${candidates ? "HVI already includes green space." : "Status, tree links and inspection dates can disagree."}</p>`,
  );
  let matches: Bed[] = [];
  const tone = (b: Bed) =>
    b.trees.length ? "#883569" : b.row[9] ? "#a64e0a" : "#006959";
  const map = await surface(
    extent(beds.map((b) => b.point)),
    (ctx, x, y, z) => {
      const radius = z < 11 ? 1.5 : z < 14 ? 2.3 : 4;
      ctx.globalAlpha = 0.83;
      for (const b of matches) {
        const px = x(b.mx),
          py = y(b.my);
        if (
          px < 0 ||
          py < 0 ||
          px > ctx.canvas.clientWidth ||
          py > ctx.canvas.clientHeight
        )
          continue;
        ctx.fillStyle = tone(b);
        if (b.row[9])
          ctx.fillRect(px - radius, py - radius, 2 * radius, 2 * radius);
        else {
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, 2 * Math.PI);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
    ([x, y]) => {
      let dist = Infinity,
        pick: Bed | undefined;
      for (const b of matches) {
        const d = ((x - b.row[1]) * 0.76) ** 2 + (y - b.row[2]) ** 2;
        if (d < dist) {
          dist = d;
          pick = b;
        }
      }
      if (pick) inspect(pick, false);
    },
  );
  const nta = (b: Bed) => meta.neighborhoods.areas[b.row[12]];
  const liveText = (b: Bed) =>
    b.trees
      .map(([id, date]) => "#" + id + " · edited " + (date || "unknown"))
      .join(", ");
  const duplicates = new Map<string, number>();
  const countAt = (b: Bed) => duplicates.get(b.point.join()) ?? 1;
  const cols = [
    "Address",
    "Space ID",
    "Status",
    "Neighborhood",
    "Inspection",
    "Latest observations",
    "Living links",
    "Location",
    "NTA empty",
    "Canopy %",
    "HVI",
    "Evidence",
  ];
  const row = (b: Bed) => [
    b.row[7],
    b.row[0],
    states[b.row[3]],
    nta(b).name,
    b.inspection || "Unknown",
    [
      observed(b)
        ? full(b)
          ? "Full · living condition"
          : "Structure recorded"
        : b.facts.length
          ? "No structure flag"
          : "Unknown",
      b.facts.length > 1 ? "Tied date" : "",
      countAt(b) > 1 ? countAt(b) + " at point" : "",
    ]
      .filter(Boolean)
      .join(" · "),
    b.trees.length,
    b.row[9] ? "Approximate" : "Source",
    b.total,
    b.cover ?? "Unknown",
    b.hvi ?? "Unknown",
    flagText(b.row),
  ];
  function inspect(b: Bed, zoom: boolean) {
    const r = b.row;
    el("picked").innerHTML =
      `<div class="eyebrow">Space #${r[0]} · ${states[r[3]]}</div><h2>${esc(r[7])}</h2><p>${esc(nta(b).name)} · ${r[9] ? "Approximate" : "Source geometry"}<br>${r[2]}, ${r[1]}</p>
 ${b.facts.length ? `<p><b>${b.facts.length > 1 ? "Tied inspections" : "Inspection"} · ${b.inspection}</b><br>${describe(b).map(esc).join("<br>")}<br>${observed(b) ? "Structure observed then. Verify current conditions." : ""}</p>` : ""}
 ${countAt(b) > 1 ? `<p>${countAt(b)} matches share this point. Check IDs before visiting.</p>` : ""}
 <p>${flagText(r)}<br>${liveText(b) || "No qualifying living link"}</p><dl>${[
   ["Space edit", r[6] || "Unknown"],
   ["Inspection", b.inspection || "Unknown"],
   ["Empty in NTA", num(b.total)],
   ["Canopy", b.cover == null ? "Unknown" : b.cover + "%"],
   ["HVI", b.hvi ?? "Unknown"],
 ]
   .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`)
   .join("")}</dl>`;
    map.focus(b.point, zoom);
  }
  function filter() {
    const state = Object.fromEntries(
      Object.keys(defaults).map((k) => [k, value(k)]),
    );
    const { precision: qualityPrecision, ...rest } = state;
    update({ ...rest, [view + "Precision"]: qualityPrecision });
    const { issue, precision, minimum, cover, hvi, inspected, follow } = state;
    matches = beds.filter((b) => {
      const r = b.row,
        f = r[5];
      if ((precision === "source" && r[9]) || (precision === "approx" && !r[9]))
        return false;
      if (candidates)
        return (
          (state.observation === "all" ||
            (state.observation === "ties"
              ? b.facts.length > 1
              : state.observation === "full"
                ? full(b)
                : state.observation === "structure"
                  ? observed(b)
                  : !observed(b))) &&
          !(f & 16) &&
          !b.trees.length &&
          b.total >= +minimum &&
          (+cover === 100 || (b.cover != null && b.cover <= +cover)) &&
          (!+hvi || (b.hvi != null && b.hvi >= +hvi)) &&
          (inspected === "any" || b.inspection >= inspected + "-01-01") &&
          (follow === "any" || !(f & 1)) &&
          (follow !== "strict" || !(f & 2))
        );
      if (issue === "closed") return !!r[3];
      if (r[3]) return false;
      switch (issue) {
        case "living":
          return !!b.trees.length;
        case "conflict":
          return !!(f & 16);
        case "approx":
          return !!r[9];
        case "unknown":
          return !b.inspection;
        case "stale":
          return !!b.inspection && b.inspection < "2022-01-01";
        default:
          return true;
      }
    });
    const areas = new Set(matches.map((b) => b.row[12])).size;
    duplicates.clear();
    let structures = 0,
      livingConditions = 0,
      ties = 0;
    let live = 0,
      approx = 0,
      missing = 0;
    for (const b of matches) {
      const point = b.point.join();
      duplicates.set(point, (duplicates.get(point) ?? 0) + 1);
      if (observed(b)) structures++;
      if (full(b)) livingConditions++;
      if (b.facts.length > 1) ties++;
      live += b.trees.length;
      approx += b.row[9];
      if (!b.inspection) missing++;
    }
    el("compactCount").textContent = matches.length
      ? `${num(matches.length)} ${candidates ? "candidates" : "spaces"} · ${num(areas)} neighborhoods${candidates && structures ? ` · ${num(structures)} with structure evidence` : ""}`
      : "No matches. Adjust the criteria or geography.";
    el("summary").innerHTML =
      `<div class="reviewCount"><strong>${num(matches.length)}</strong> ${candidates ? "candidates" : "spaces"}<small>${num(areas)} neighborhoods${candidates ? "" : " · " + num(live) + " living links"}</small></div>
 ${candidates ? `<p class="recheck"><b>${num(structures)} with structure evidence</b> on the latest inspection date, including ${num(livingConditions)} Full with a living condition. ${num(ties)} tied dates · ${num(duplicates.size)} unique points.</p>` : ""}
 <p>${matches.length ? "Select a point for the nearest matching record." : "No matches. Adjust the criteria or geography."}</p>
 <div class="keys"><span>● Source</span><span>■ Approximate</span></div>
 <p>${num(approx)} approximate · ${num(missing)} without a dated inspection${live ? "<br>Plum marks indicate a living link." : ""}</p>`;
    if (areas > 1) {
      const grouped = new Map<number, number>();
      for (const b of matches)
        grouped.set(b.row[12], (grouped.get(b.row[12]) ?? 0) + 1);
      const leaders = Array.from(grouped)
        .sort((a, b) => b[1] - a[1] || a[0] - b[0])
        .slice(0, 5);
      el("summary").insertAdjacentHTML(
        "beforeend",
        `<div class="queues"><div class="eyebrow">Most matches in selection</div>${leaders
          .map(([id, n]) => {
            const area = meta.neighborhoods.areas[id],
              [c, h] = context.nta[area.code] ?? [null, null];
            return `<div><span>${esc(area.name)}<small>${c ?? "—"}% canopy · HVI ${h ?? "—"}</small></span><b>${num(n)}</b></div>`;
          })
          .join("")}</div>`,
      );
    }
    el("picked").replaceChildren();
    map.focus();
    list(
      matches.length,
      "Matching records",
      cols,
      (i) => row(matches[i]),
      (i) => inspect(matches[i], true),
    );
    const criteria = new URLSearchParams({
      ...state,
      scope: area.key || "citywide",
    }).toString();
    const button = el("download") as HTMLButtonElement;
    button.disabled = !matches.length;
    button.onclick = matches.length
      ? () =>
          csv("atlas-" + view, [
            [
              ...cols,
              "Geography",
              "Scope",
              "Latest closed inspections (ID, type, structure, condition)",
              "Tied date",
              "Matching IDs at point",
              "Inspection source",
              "NTA code",
              "Borough",
              "Longitude",
              "Latitude",
              "Space edit",
              "Tree IDs and edits",
              "Space snapshot",
              "Trees snapshot",
              "Inspections snapshot",
              "Orders snapshot",
              "Source",
              "Context",
              "Criteria",
              "Limit",
            ],
            ...matches.map((b) => [
              ...row(b),
              geography,
              area.key || "citywide",
              describe(b).join(" | ") || "Unknown",
              b.facts.length > 1 ? "Yes" : "No",
              countAt(b),
              site + "4pt5-3vv4",
              nta(b).code,
              meta.boros[b.row[11]],
              b.row[1],
              b.row[2],
              b.row[6],
              liveText(b),
              meta.sources["82zj-84is"].updated,
              meta.sources["hn5i-inap"].updated,
              meta.sources["4pt5-3vv4"].updated,
              meta.sources["bdjm-n7q4"].updated,
              site + "82zj-84is",
              "NTA · NYC Parks / UVM / TNC canopy 2017–21 / Health HVI 2023",
              criteria,
              warning,
            ]),
          ])
      : null;
  }
  for (const k of Object.keys(defaults)) el(k).onchange = filter;
  el("restore").onclick = () => {
    for (const [k, v] of Object.entries(defaults))
      (el(k) as HTMLSelectElement).value = v;
    filter();
  };
  filter();
}
