import workerURL from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import {
  setWorkerUrl,
  Map as GLMap,
  NavigationControl,
  AttributionControl,
  type StyleSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "./style.css";

setWorkerUrl(workerURL);
type Row = [
  number,
  number,
  number,
  number,
  number,
  number,
  string,
  string,
  string,
  number,
  string,
  number,
];
type Detail = {
  gid: string;
  borough: string;
  board: string;
  on: string;
  park: string;
  cross: string[];
  pid: number;
  segment: string;
  seasons: string[];
  created: string;
  jurisdiction: string;
  trees: string[][];
  orders: string[][];
  inspections: string[][];
};
type Manifest = {
  sources: Record<string, { name: string; updated: string; rows: number }>;
  mapped: number;
  boros: string[];
  audit: Record<string, Record<string, number>>;
};
const el = (id: string) => document.getElementById(id)!;
const val = (id: string) => (el(id) as HTMLInputElement).value;
const fmt = (n: number) => n.toLocaleString("en-US");
const esc = (s: unknown) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const title = (s: string) =>
  s.toLowerCase().replace(/\b[a-z]/g, (l) => l.toUpperCase());
const address = (r: Row) => title(r[7]);
const category = (r: Row) => (r[5] & 16 ? 2 : r[5] & 1 ? 1 : r[5] & 32 ? 3 : 0);
const keys = ["Other history", "Open work", "Conflict", "No links"];
const statuses = ["Empty", "Empty - DNP", "Retired", "Retired - DNP"];
const sites = ["Street", "Park", "Unknown"];
const evidence = [
  "Open work",
  "Planting",
  "Removal",
  "Closed order",
  "Conflict",
  "No links",
  "Canceled order",
  "Inspection",
  "Open planting order",
];
const labels = (r: Row) =>
  evidence.filter((_, i) => r[5] & (1 << i)).join(" · ") || "Other history";
let meta: Manifest,
  rows: Row[] = [],
  results: Row[] = [],
  visible: Row[] = [],
  selected: Row | undefined;
let map: GLMap,
  ready = false,
  limit = 30;
let previous: { center: [number, number]; zoom: number } | undefined;
const city: [number, number, number, number] = [-74.265, 40.49, -73.69, 40.92];
const canvas = document.createElement("canvas");
canvas.id = "dots";
const ctx = canvas.getContext("2d")!;
type Group = {
  x: number;
  y: number;
  r: number;
  n: number;
  first: Row;
  px: number;
  py: number;
};
let groups: Group[] = [];
const area = el("map");
const message = (s: string) => {
  el("notice").hidden = !s;
  el("notice").textContent = s;
};
const about = el("about") as HTMLDialogElement;
el("coverage").onclick = el("notes").onclick = () => about.showModal();
el("close").onclick = () => about.close();
async function get(path: string) {
  const res = await fetch("./data/" + path);
  if (!res.ok || !res.body) throw Error(path);
  if (path.endsWith(".bin"))
    return new Response(
      res.body.pipeThrough(new DecompressionStream("gzip")),
    ).json();
  return res.json();
}
const size = (n: number) => (n > 1 ? Math.min(22, 12 + Math.log10(n) * 3) : 7);
// Merge nearby grid labels in screen space. Keep their true weighted centers.
function separate(items: Group[]) {
  const placed: Group[] = [];
  for (const g of items.sort((a, b) => b.n - a.n)) {
    let i = 0;
    let pt = map.project([g.x / g.n, g.y / g.n]);
    g.px = pt.x;
    g.py = pt.y;
    while (i < placed.length) {
      const h = placed[i];
      if (Math.hypot(h.px - g.px, h.py - g.py) < size(h.n) + size(g.n) + 2) {
        g.n += h.n;
        g.x += h.x;
        g.y += h.y;
        placed.splice(i, 1);
        i = 0;
        pt = map.project([g.x / g.n, g.y / g.n]);
        g.px = pt.x;
        g.py = pt.y;
      } else i++;
    }
    placed.push(g);
  }
  return placed;
}
function draw() {
  if (!map) return;
  const w = area.clientWidth,
    h = area.clientHeight,
    d = Math.min(devicePixelRatio, 2);
  if (
    canvas.width !== Math.round(w * d) ||
    canvas.height !== Math.round(h * d)
  ) {
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
  }
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const g of groups) {
    const { x, y } = map.project([g.x / g.n, g.y / g.n]);
    g.px = x;
    g.py = y;
    const multiple = g.n > 1;
    const radius = size(g.n);
    g.r = radius;
    ctx.beginPath();
    ctx.arc(x, y, radius + 3, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(13,80,71,.14)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = multiple
      ? "#07594e"
      : ["#127968", "#216dc7", "#c65322", "#697580"][category(g.first)];
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#fff";
    ctx.stroke();
    if (multiple) {
      ctx.font = "bold 12px Arial";
      ctx.fillStyle = "white";
      ctx.fillText(fmt(g.n), x, y + 1);
    }
  }
  if (selected) {
    const { x, y } = map.project([selected[1], selected[2]]);
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.strokeStyle = "#102522";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}
function render() {
  if (!ready) return;
  visible = results;
  groups = [];
  if (map) {
    const b = map.getBounds(),
      west = b.getWest(),
      south = b.getSouth(),
      east = b.getEast(),
      north = b.getNorth();
    visible = results.filter(
      (r) => r[1] >= west && r[1] <= east && r[2] >= south && r[2] <= north,
    );
    const z = map.getZoom(),
      cell = z < 12 ? 65 : z < 14 ? 52 : z < 16 ? 36 : z < 18 ? 16 : 2;
    const dx = (cell * (east - west)) / Math.max(1, area.clientWidth),
      dy = (cell * (north - south)) / Math.max(1, area.clientHeight);
    const buckets = new Map<number, Group>();
    for (const r of visible) {
      const k =
        Math.floor((r[1] - west) / dx) * 100000 +
        Math.floor((north - r[2]) / dy);
      const g = buckets.get(k);
      if (g) {
        g.x += r[1];
        g.y += r[2];
        g.n++;
      } else
        buckets.set(k, {
          x: r[1],
          y: r[2],
          r: 0,
          n: 1,
          first: r,
          px: 0,
          py: 0,
        });
    }
    groups = Array.from(buckets.values());
    if (groups.length < 900 && z < 18) groups = separate(groups);
    draw();
    const c = map.getCenter();
    const distance = (r: Row) =>
      (r[1] - c.lng) ** 2 * 0.575 + (r[2] - c.lat) ** 2;
    visible.sort((a, b) => distance(a) - distance(b));
  }
  limit = 30;
  el("listTitle").textContent =
    fmt(visible.length) + (map ? " in view" : " records");
  (el("export") as HTMLButtonElement).disabled = !visible.length;
  list();
}
function list() {
  el("list").innerHTML = visible.length
    ? visible
        .slice(0, limit)
        .map(
          (r, i) =>
            `<button class="entry" data-i="${i}"><i class="d${category(r)}"></i><span>${esc(address(r))} <em>#${r[0]}</em><small>${meta.boros[r[11]]} · ${keys[category(r)]}${r[9] ? " · Approx." : ""}</small></span></button>`,
        )
        .join("") +
      (visible.length > limit
        ? '<button class="light" id="more">Show 30 more</button>'
        : "")
    : '<p class="message">No matching records here. Zoom out or change a filter.</p>';
}
el("list").onclick = (e) => {
  const t = (e.target as HTMLElement).closest("button");
  if (!t) return;
  if (t.id === "more") {
    limit += 30;
    list();
    el("list").querySelectorAll("button")[limit - 30]?.focus();
  } else inspect(visible[Number(t.dataset.i)]);
};
function fit() {
  if (!map || !results.length) return;
  let w = 180,
    e = -180,
    n = -90,
    s = 90;
  for (const r of results) {
    w = Math.min(w, r[1]);
    e = Math.max(e, r[1]);
    n = Math.max(n, r[2]);
    s = Math.min(s, r[2]);
  }
  map.fitBounds([w, s, e, n], { padding: 42, maxZoom: 16, duration: 0 });
}
function active(id = "") {
  for (const name of ["home", "west"])
    el(name).classList.toggle("active", id === name);
}
function filter(move = false) {
  if (!ready) return;
  const [b, s, t, f, p] = [
    "boro",
    "site",
    "status",
    "evidence",
    "precision",
  ].map((k) => +val(k));
  const q = val("q").toUpperCase().trim();
  results = rows.filter(
    (r) =>
      (!b || r[11] === b) &&
      (s < 0 || r[4] === s) &&
      (t < 0 || r[3] === t) &&
      (!f || (f === -1 ? !(r[5] & 256) : r[5] & f)) &&
      (p < 0 || r[9] === p) &&
      (!q ||
        r[7].toUpperCase().includes(q) ||
        r[8] === q ||
        String(r[0]) === q),
  );
  const approx = results.reduce((a, r) => a + r[9], 0);
  el("count").innerHTML =
    `<strong>${fmt(results.length)}</strong> ${t < 0 ? "Mapped" : statuses[t]}${s < 0 ? "" : s === 2 ? " · unknown site" : " " + sites[s].toLowerCase()} records<small>${fmt(approx)} approximate · Space file ${meta.sources["82zj-84is"].updated}</small>`;
  if (move) {
    active();
    fit();
  }
  render();
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !about.open && selected) el("back").click();
});
function back() {
  selected = undefined;
  el("browser").hidden = false;
  el("detail").hidden = true;
  draw();
}
function preset(west: boolean) {
  clearTimeout(timer);
  back();
  for (const id of ["boro", "site", "status", "evidence", "precision"])
    (el(id) as HTMLSelectElement).selectedIndex = 0;
  (el("q") as HTMLInputElement).value = "";
  if (west) (el("boro") as HTMLSelectElement).value = "1";
  if (map) {
    if (west)
      map.jumpTo({
        center: [-73.9778, 40.7854],
        zoom: area.clientWidth < 600 ? 15.1 : 15.6,
      });
    else
      map.fitBounds(city, {
        padding: area.clientWidth < 600 ? 40 : 65,
        duration: 0,
      });
  }
  active(west ? "west" : "home");
  filter();
  el("side").scrollTop = 0;
}
el("home").onclick = el("reset").onclick = () => preset(false);
el("west").onclick = () => preset(true);
for (const id of ["boro", "site", "status", "evidence", "precision"])
  el(id).onchange = () => {
    active();
    filter(id === "boro");
  };
el("search").onsubmit = (e) => {
  e.preventDefault();
  clearTimeout(timer);
  filter(true);
};
let timer = 0;
el("q").oninput = () => {
  clearTimeout(timer);
  timer = window.setTimeout(() => filter(true), 260);
};
function hit(x: number, y: number) {
  let best = Infinity,
    found: Group | undefined;
  for (const g of groups) {
    const dist = Math.hypot(x - g.px, y - g.py);
    if (dist < g.r + 5 && dist < best) {
      best = dist;
      found = g;
    }
  }
  return found;
}
async function startMap() {
  const style: StyleSpecification = {
    version: 8,
    sources: { land: { type: "geojson", data: await get("boroughs.json") } },
    layers: [
      {
        id: "water",
        type: "background",
        paint: { "background-color": "#c4dfe6" },
      },
      {
        id: "land",
        type: "fill",
        source: "land",
        paint: { "fill-color": "#f7f6ec", "fill-outline-color": "#92afa3" },
      },
    ],
  };
  map = new GLMap({
    container: area,
    style,
    bounds: city,
    fitBoundsOptions: { padding: area.clientWidth < 600 ? 40 : 65 },
    maxZoom: 20,
    minZoom: 8,
    attributionControl: false,
    dragRotate: false,
    touchPitch: false,
    pitchWithRotate: false,
    maxPitch: 0,
  });

  let fallback = false;
  map.on("error", (e) => {
    console.warn("Map data", e.error.message);
    if (
      "sourceId" in e &&
      e.sourceId === "openmaptiles" &&
      !("tile" in e) &&
      !!map.getSource("openmaptiles") &&
      !fallback &&
      !map.isSourceLoaded("openmaptiles")
    ) {
      fallback = true;
      map.setStyle(style, { diff: false });
      message("Basemap unavailable · showing NYC borough outlines");
    }
  });
  async function streets() {
    const response = await fetch(
      "https://tiles.openfreemap.org/styles/positron",
      { signal: AbortSignal.timeout(20000) },
    );
    if (!response.ok) throw Error("Style HTTP " + response.status);
    const remote: StyleSpecification = await response.json();
    // Highway shield filters in the upstream style can fail on null route numbers.
    remote.layers = remote.layers.filter((l) => !l.id.includes("shield"));
    for (const layer of remote.layers) {
      if (layer.type === "fill" && layer.id === "water")
        layer.paint = { ...layer.paint, "fill-color": "#bfdde4" };
    }
    map.setStyle(remote, { diff: false });
  }
  streets().catch((e) => {
    console.warn(e);
    message("Basemap offline · showing NYC borough outlines");
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new NavigationControl({ showCompass: false }), "top-right");
  map.addControl(
    new AttributionControl({
      compact: true,
      customAttribution: "NYC Open Data",
    }),
  );
  area.append(canvas);
  map.on("move", draw);
  map.on("moveend", render);
  map.on("resize", render);
  map.on("movestart", () => active());
  map.on(
    "mousemove",
    ({ point: p }) =>
      (map.getCanvas().style.cursor = hit(p.x, p.y) ? "pointer" : ""),
  );
  map.on("click", ({ point: p }) => {
    const g = hit(p.x, p.y);
    if (!g) return;
    if (g.n === 1) {
      inspect(g.first);
      return;
    }
    back();
    map.jumpTo({
      center: [g.x / g.n, g.y / g.n],
      zoom: Math.min(map.getZoom() + 2, 20),
    });
    if (map.getZoom() === 20) {
      el("listTitle").scrollIntoView({ block: "nearest" });
      el("list").querySelector("button")?.focus();
    }
  });
}
function sources() {
  const a = meta.audit,
    d = a.beds,
    w = a["bdjm-n7q4"];
  el("sources").innerHTML =
    `<p>${fmt(meta.mapped)} mapped empty, DNP and retired records. ${fmt(d.approximate)} use separate address coordinates because the source point falls outside NYC land. ${fmt(d.outsideLand || 0)} could not be located and ${d.ambiguousInScope} had an ambiguous ID.</p>
 <p>Of ${fmt(w.mappedChildRows)} linked orders, ${fmt(w.mappedViaInspection)} use the inspection ID because the space ID was blank. Conflicting links are excluded. Tree, inspection and order histories are separate. Files have different update dates.</p>` +
    Object.entries(meta.sources)
      .map(
        ([k, s]) =>
          `<div class="history"><a href="https://data.cityofnewyork.us/d/${k}">${esc(s.name)}</a><small>${fmt(s.rows)} rows · Updated ${s.updated}</small></div>`,
      )
      .join("");
}
async function init() {
  const basemap = startMap().catch(() =>
    message("Map unavailable. Browse all records in the list."),
  );
  try {
    meta = await get("manifest.json");
    sources();
    const parts = await Promise.all(
      [1, 2, 3, 4, 5].map(async (b) =>
        (await get(b + ".bin")).map((r: Row) => {
          r[11] = b;
          return r;
        }),
      ),
    );
    rows = parts.flat();
    if (rows.length !== meta.mapped) throw Error("Incomplete index");
    await basemap;
    ready = true;
    filter();
    active("home");
  } catch (err) {
    console.error(err);
    el("count").textContent =
      "Records unavailable. Check the connection and reload in a current browser.";
  }
}

async function inspect(r: Row) {
  if (!selected && map)
    previous = { center: map.getCenter().toArray(), zoom: map.getZoom() };
  selected = r;
  if (map)
    map.jumpTo({ center: [r[1], r[2]], zoom: Math.max(17, map.getZoom()) });
  draw();
  const detail = el("detail");
  el("browser").hidden = true;
  detail.hidden = false;
  detail.innerHTML = `<button class="link" id="back">← Back to results</button>
 <h2>${esc(address(r))}</h2><span class="meta">${meta.boros[r[11]]} ${esc(r[8])} · Space #${r[0]}</span>
 <div class="tag"><i class="d${category(r)}"></i>${statuses[r[3]]} · ${sites[r[4]]} · ${keys[category(r)]}</div>
 <p class="caution">${r[9] ? "Approximate location from separate latitude and longitude fields. " : ""}This record does not establish current site conditions or planting suitability.</p>
 <div id="history">Reading history…</div>`;
  el("side").scrollTop = 0;
  el("back").onclick = () => {
    back();
    if (map && previous) map.jumpTo(previous);
    el("q").focus({ preventScroll: true });
    el("side").scrollTop = 0;
  };
  el("back").focus({ preventScroll: true });
  try {
    const d: Detail = (await get("d" + r[10] + ".bin"))[r[0]];
    if (selected !== r) return;
    const dates = (items: string[], names: string[]) =>
      names
        .map((label, i) => (items[i] ? esc(label + " " + items[i]) : ""))
        .filter(Boolean)
        .join(" · ") || "No dates recorded";
    const section = (
      label: string,
      items: string[][],
      text: (v: string[]) => string,
    ) =>
      `<h3>${label} (${items.length})</h3>` +
      (items.length
        ? items
            .map((v) => '<div class="history">' + text(v) + "</div>")
            .join("")
        : '<span class="meta">No matching records</span>');
    const badge =
      r[5] & 16
        ? '<p class="caution">A linked tree point still lists a tree, shaft or stump. Check the dates and verify on site.</p>'
        : "";
    const seasons = d.seasons || [];
    const inspectionIds = new Map(d.inspections.map((v) => [v[5], v[0]]));
    el("history").innerHTML = `
  <strong>${labels(r)}</strong>
  <p class="meta">Space updated ${r[6] || "—"} · Created ${d.created || "—"}<br>
  ${d.on ? "On " + esc(title(d.on)) + "<br>" : ""}${d.park ? esc(d.park) + "<br>" : ""}${d.cross
    .filter(Boolean)
    .map((s) => esc(title(s)))
    .join(" / ")}
  <br>${r[2]}, ${r[1]} · ${d.borough === meta.boros[r[11]] ? "Borough verified" : d.borough ? "Source lists " + esc(d.borough) : "Borough inferred from map"}<br>GlobalID ${esc(d.gid)}</p>${badge}
  ${section(
    "Work orders",
    d.orders.sort((a, b) => b[6].localeCompare(a[6])),
    (v) =>
      `<strong>${esc(v[1])}</strong> · ${esc(v[2])}<small>Order #${esc(v[0])} · ${v[8] ? "Via inspection #" + esc(inspectionIds.get(v[8])) : "Direct space link"}<br>${dates(v.slice(3), ["Actual finish", "Closed", "Canceled", "Created", "Updated"])}</small>`,
  )}
  ${section("Tree points", d.trees, (v) => `<strong>${esc(v[1] || "Unknown")}</strong> · ${esc(v[2] || "Condition unknown")}<small>Tree #${esc(v[0])} · ${esc(v[3])}<br>${dates(v.slice(4), ["Planted", "Updated", "Created"])}</small>`)}
  ${section(
    "Inspections",
    d.inspections.sort((a, b) => b[3].localeCompare(a[3])),
    (v) =>
      `<strong>${esc(v[1] || "Unknown type")}</strong> · ${esc(v[2] || "Unknown status")}<small>Inspection #${esc(v[0])}<br>${dates(v.slice(3), ["Inspected", "Closed"])}</small>`,
  )}
  <h3>Street segment</h3><p class="meta">${d.segment ? esc(d.segment) + " · " + d.pid : "No unique segment match"}<br>
  ${seasons.some(Boolean) ? dates(seasons, ["Survey", "Block planting"]) + ". Historical context only." : "No dated block history matched."}</p>
  <p>Missing records cannot rule out a plan. Closure does not establish that a tree was planted.</p>`;
  } catch {
    if (selected === r)
      el("history").textContent =
        "History unavailable. Return to the list and retry.";
  }
}
el("export").onclick = () => {
  const quote = (v: string | number) =>
    '"' +
    (typeof v === "number"
      ? String(v)
      : v.replace(/^(\s*[=+@-])/, "'$1").replaceAll('"', '""')) +
    '"';
  const data = [
    "space_id,address,borough,site,status,space_updated,longitude,latitude,location_source,evidence,space_snapshot",
  ];
  for (const r of visible)
    data.push(
      [
        r[0],
        r[7],
        meta.boros[r[11]],
        sites[r[4]],
        statuses[r[3]],
        r[6],
        r[1],
        r[2],
        r[9] ? "Approximate" : "Geometry",
        labels(r),
        meta.sources["82zj-84is"].updated,
      ]
        .map(quote)
        .join(","),
    );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data.join("\r\n")], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "tree-pit-records.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
init();
