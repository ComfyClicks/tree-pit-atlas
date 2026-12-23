import { streets } from "./basemap";
import {
  Map as GLMap,
  NavigationControl,
  AttributionControl,
  setWorkerUrl,
  type StyleSpecification,
} from "maplibre-gl";
import { quote } from "./csv";
import workerURL from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  packed,
  requireChoice,
  num,
  esc,
  el,
  get,
  options,
  csv,
  type Area,
  type Summary,
} from "./explorer-tools";

type Line = [
  number,
  number,
  string,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number[][],
];
const rate = (r: Line) => (100 * r[5]) / r[3];
const colors = ["#863563", "#ce6227", "#12806e", "#2b5071"];
const band = (x: number) => (x === 0 ? 0 : x < 2 ? 1 : x < 5 ? 2 : 3);
const green = "#007565",
  orange = "#bd4514";
export const longitude = (x: number) => x / 360 + 0.5;
export const latitude = (y: number) =>
  0.5 - Math.asinh(Math.tan((y * Math.PI) / 180)) / (Math.PI * 2);
const field = (id: string) => el(id) as HTMLSelectElement;
const pair = (title: string, value: string) =>
  `<div><dt>${title}</dt><dd>${value}</dd></div>`;
const dot = (color: string, label: string) =>
  `<span><i style="background:${color}"></i>${label}</span>`;
export type XY = [number, number];
type Paint = (
  ctx: CanvasRenderingContext2D,
  x: (a: number) => number,
  y: (a: number) => number,
  z: number,
) => void;

// One flat north-up surface. Project indexed points once, without a GeoJSON object per tree.
export async function surface(
  bounds: [XY, XY],
  draw: Paint,
  pick: (xy: XY) => void,
) {
  const host = el("streetMap");
  const canvas = document.createElement("canvas");
  canvas.className = "overlay";
  const ctx = canvas.getContext("2d")!;
  const land = await get<GeoJSON.FeatureCollection>("data/boroughs.json");
  const local: StyleSpecification = {
    version: 8,
    sources: { boroughs: { type: "geojson", data: land } },
    layers: [
      {
        id: "water",
        type: "background",
        paint: { "background-color": "#d6e9ef" },
      },
      {
        id: "land",
        source: "boroughs",
        type: "fill",
        paint: { "fill-color": "#f9f8ee", "fill-outline-color": "#a3c4bb" },
      },
    ],
  };
  let map: GLMap | undefined,
    focus: XY | undefined,
    scale = 1,
    left = 0,
    top = 0;
  function render() {
    const w = host.clientWidth,
      h = host.clientHeight;
    const d = Math.min(devicePixelRatio, 2);
    if (
      canvas.width !== Math.round(w * d) ||
      canvas.height !== Math.round(h * d)
    ) {
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (map) {
      const c = map.getCenter();
      scale = 512 * Math.pow(2, map.getZoom());
      left = longitude(c.lng) - w / 2 / scale;
      top = latitude(c.lat) - h / 2 / scale;
    } else {
      const [[a, b], [c, e]] = bounds;
      scale = Math.min(
        (w - 46) / (longitude(c) - longitude(a)),
        (h - 46) / (latitude(b) - latitude(e)),
      );
      left = (longitude(c) + longitude(a) - w / scale) / 2;
      top = (latitude(b) + latitude(e) - h / scale) / 2;
    }
    const x = (v: number) => (v - left) * scale,
      y = (v: number) => (v - top) * scale;
    if (!map) {
      ctx.fillStyle = "#d6e9ef";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#faf9f0";
      for (const feature of land.features) {
        const g = feature.geometry;
        const polygons =
          g.type === "MultiPolygon"
            ? g.coordinates
            : g.type === "Polygon"
              ? [g.coordinates]
              : [];
        for (const poly of polygons) {
          ctx.beginPath();
          for (const ring of poly) {
            for (const [a, b] of ring)
              ctx.lineTo(x(longitude(a)), y(latitude(b)));
            ctx.closePath();
          }
          ctx.fill("evenodd");
        }
      }
    }
    draw(ctx, x, y, Math.log2(scale / 512));
    if (focus) {
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(
        x(longitude(focus[0])),
        y(latitude(focus[1])),
        12,
        0,
        Math.PI * 2,
      );
      ctx.strokeStyle = "white";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = "#162e44";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  const fit = () => {
    focus = undefined;
    map?.fitBounds(bounds, { padding: 24, duration: 0 });
    render();
  };
  const inspect = (a: number, b: number) =>
    pick([
      (left + a / scale - 0.5) * 360,
      (Math.atan(Math.sinh(Math.PI * (1 - 2 * (top + b / scale)))) * 180) /
        Math.PI,
    ]);
  try {
    setWorkerUrl(workerURL);
    map = new GLMap({
      container: host,
      style: local,
      bounds,
      fitBoundsOptions: { padding: 24 },
      maxPitch: 0,
      maxZoom: 19,
      dragRotate: false,
      touchPitch: false,
      attributionControl: false,
    });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.addControl(new NavigationControl({ showCompass: false }));
    map.addControl(
      new AttributionControl({
        compact: true,
        customAttribution: "NYC Open Data",
      }),
    );
    map.on("move", render);
    map.on("resize", render);
    map.on("click", (e) => inspect(e.point.x, e.point.y));
    streets(map, local, el("baseStatus"));
  } catch {
    map = undefined;
    host.replaceChildren();
    host.onclick = (e) => inspect(e.offsetX, e.offsetY);
    el("limited").hidden = false;
    new ResizeObserver(render).observe(host);
  }
  host.append(canvas);
  el("fit").onclick = fit;
  render();
  return {
    render,
    focus: (point?: XY, zoom = false) => {
      focus = point;
      if (zoom && point) map?.jumpTo({ center: point, zoom: 17 });
      render();
    },
  };
}
export function frame() {
  el("display").innerHTML =
    `<div class="duo"><div class="canvas"><div id="streetMap"></div><button id="fit">Fit area</button><div hidden role="status" id="baseStatus"></div></div><aside><div id="summary" aria-live="polite"></div><div id="picked" aria-live="polite"></div><p id="limited" hidden>Static overview · interactive WebGL unavailable</p></aside></div>`;
}
export function list(
  n: number,
  heading: string,
  headers: string[],
  record: (i: number) => (string | number)[],
  zoom: (i: number) => void,
) {
  const page = 40;
  function show(start: number) {
    let body = "";
    for (let i = start; i < Math.min(start + page, n); i++) {
      const cells = record(i);
      body += `<tr><th scope="row"><button data-i="${i}">${esc(String(cells[0]))} →</button></th>${cells
        .slice(1)
        .map((v) => `<td>${esc(String(v))}</td>`)
        .join("")}</tr>`;
    }
    el("values").innerHTML =
      `<div class="row pager"><h2>${heading}</h2><span>${n ? num(start + 1) + "–" + num(Math.min(start + page, n)) + " of " + num(n) : "No matching records"}</span><button id="previous" ${start ? "" : "disabled"}>Previous</button><button id="next" ${start + page < n ? "" : "disabled"}>Next</button></div><div class="scroll" tabindex="0" role="region" aria-label="Matching records"><table><thead><tr>${headers.map((k) => `<th scope="col">${k}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>`;
    for (const button of document.querySelectorAll<HTMLButtonElement>(
      "[data-i]",
    ))
      button.onclick = () => {
        zoom(Number(button.dataset.i));
        el("fit").focus();
      };
    el("previous").onclick = () => {
      show(start - page);
      el(start === page ? "next" : "previous").focus();
    };
    el("next").onclick = () => {
      show(start + page);
      el(start + 2 * page >= n ? "previous" : "next").focus();
    };
  }
  show(0);
}
async function gaps(
  area: Area,
  params: URLSearchParams,
  update: (v: Record<string, string>) => void,
) {
  const roads: Line[] = await (await packed("forest/streets.bin")).json();
  const region = roads
    .filter((r) => area.match([r[0], ...(r.slice(8, 13) as number[])]))
    .sort((a, b) => rate(a) - rate(b) || b[3] - a[3]);
  const points = region.map((r) =>
    r[13].map(([x, y]) => [longitude(x), latitude(y)]),
  );
  const bounds = extent(region.flatMap((r) => r[13]));
  const opts: [string, string][] = [
    ["", "All densities"],
    ["low", "Under 2 / 100 m"],
    ["zero", "No linked living trees"],
  ];
  el("controls").insertAdjacentHTML(
    "beforeend",
    `<label>Segment density<select id="density">${options(opts, params.get("density") || "")}</select></label><label>Street name<input type="search" id="street" placeholder="e.g. Broadway"></label>`,
  );
  const input = el("street") as HTMLInputElement;
  if (params.has("density"))
    requireChoice(field("density").value === params.get("density"));
  input.value = params.get("street") ?? "";
  let ids: number[] = [];
  function paint(
    c: CanvasRenderingContext2D,
    x: (a: number) => number,
    y: (a: number) => number,
    z: number,
  ) {
    c.lineCap = "round";
    c.lineJoin = "round";
    c.lineWidth = Math.min(9, Math.max(1.9, 2 ** (z - 11)));
    c.globalAlpha = 0.92;
    for (let k = 3; k >= 0; k--) {
      c.strokeStyle = colors[k];
      c.beginPath();
      for (const i of ids) {
        if (band(rate(region[i])) !== k) continue;
        const p = points[i];
        c.moveTo(x(p[0][0]), y(p[0][1]));
        for (let j = 1; j < p.length; j++) c.lineTo(x(p[j][0]), y(p[j][1]));
      }
      c.stroke();
    }
  }
  function see(i: number, zoom = false) {
    const r = region[i],
      line = r[13],
      a = line[0],
      b = line.at(-1)!;
    el("picked").innerHTML =
      `<h2>${esc(r[2])}</h2><p>Segment ${r[1]} · ${r[3]} m</p><dl>${pair("Living / 100 m", rate(r).toFixed(2))}${pair("Living trees", num(r[5]))}${pair("Empty spaces", num(r[6]))}${pair("Linked spaces", num(r[4]))}${pair("Approximate", num(r[7]))}</dl>`;
    map.focus([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], zoom);
  }
  const map = await surface(bounds, paint, ([lon, lat]) => {
    let best = Infinity,
      pick = -1;
    for (const i of ids) {
      const line = region[i][13];
      for (let j = 1; j < line.length; j++) {
        const a = (line[j - 1][0] - lon) * 0.76,
          b = line[j - 1][1] - lat,
          dx = (line[j][0] - lon) * 0.76 - a,
          dy = line[j][1] - lat - b;
        const t = Math.max(
          0,
          Math.min(1, -(a * dx + b * dy) / (dx * dx + dy * dy || 1)),
        );
        const d = (a + t * dx) ** 2 + (b + t * dy) ** 2;
        if (d < best) {
          best = d;
          pick = i;
        }
      }
    }
    if (pick >= 0) see(pick);
  });
  function filter() {
    const search = input.value.trim().toLowerCase(),
      choice = field("density").value;
    ids = [];
    region.forEach((r, i) => {
      if (
        r[2].toLowerCase().includes(search) &&
        (!choice || (choice === "zero" ? r[5] === 0 : rate(r) < 2))
      )
        ids.push(i);
    });
    update({ density: choice, street: input.value });
    el("summary").innerHTML =
      `<h2>${num(ids.length)} segments</h2><p>Living tree records per 100 m</p><div class="keys">${["0", ">0 to <2", "2 to <5", "5+"].map((l, i) => dot(colors[i], esc(l))).join("")}</div><p>Both sides · unshown streets unassessed. Select a location for the nearest included segment.</p>`;
    el("picked").replaceChildren();
    map.focus();
    const headers = [
      "Street",
      "Segment",
      "Borough code",
      "Length m",
      "Living / 100 m",
      "Living",
      "Empty",
      "Spaces",
      "Approx.",
    ];
    function row(j: number) {
      const r = region[ids[j]];
      return [
        r[2],
        r[1],
        r[0],
        r[3],
        rate(r).toFixed(2),
        r[5],
        r[6],
        r[4],
        r[7],
      ];
    }
    list(ids.length, "Street segments", headers, row, (j) => see(ids[j], true));
    el("download").onclick = () =>
      csv("street-density", [headers, ...ids.map((_, j) => row(j))]);
  }
  field("density").onchange = filter;
  input.oninput = filter;
  filter();
}
export function extent(points: number[][]): [XY, XY] {
  let a = 180,
    b = 90,
    c = -180,
    d = -90;
  for (const [x, y] of points) {
    a = Math.min(x, a);
    b = Math.min(y, b);
    c = Math.max(c, x);
    d = Math.max(d, y);
  }
  return a > c
    ? [
        [-74.26, 40.49],
        [-73.7, 40.92],
      ]
    : [
        [a - 0.001, b - 0.001],
        [c + 0.001, d + 0.001],
      ];
}

async function species(
  area: Area,
  s: Summary,
  params: URLSearchParams,
  update: (v: Record<string, string>) => void,
) {
  // A citywide overview never substitutes grid centers for record coordinates.
  const exact = () =>
    Promise.all(
      area.boroughs.map(
        async (b) =>
          new DataView(
            await (await packed("forest/" + b + ".bin")).arrayBuffer(),
          ),
      ),
    );
  let coarse = !area.column;
  const overview = coarse
    ? new DataView(await (await packed("forest/overview.bin")).arrayBuffer())
    : null;
  const parts = coarse ? [] : await exact();
  const max = coarse
    ? s.counts.living + s.counts.empty
    : parts.reduce((a, p) => a + p.byteLength / 26, 0);
  const weights = new Uint16Array(max);
  const gx = new Float64Array(max),
    gy = new Float64Array(max),
    id = new Uint32Array(max),
    bed = new Uint32Array(max),
    flags = new Uint8Array(max),
    health = new Uint8Array(max),
    taxon = new Uint16Array(max),
    matches = new Uint32Array(max);
  let n = 0;
  const counts = s.names.map(() => 0);
  let a = 180,
    b = 90,
    c = -180,
    d = -90;
  function add(
    lon: number,
    lat: number,
    tree: number,
    space: number,
    kind: number,
    evidence: number,
    condition: number,
    weight: number,
  ) {
    if (n >= max || kind >= counts.length || !weight)
      throw Error("Invalid point");
    a = Math.min(a, lon);
    b = Math.min(b, lat);
    c = Math.max(c, lon);
    d = Math.max(d, lat);
    gx[n] = longitude(lon);
    gy[n] = latitude(lat);
    id[n] = tree;
    bed[n] = space;
    taxon[n] = kind;
    flags[n] = evidence;
    health[n] = condition;
    if (tree) counts[kind] += weight;
    weights[n++] = weight;
  }
  function index(buffers: DataView[]) {
    for (const buf of buffers) {
      if (buf.byteLength % 26) throw Error("Invalid tree partition");
      for (let r = 0; r < buf.byteLength; r += 26) {
        if (
          area.column >= 12 &&
          !area.members.includes(
            area.column === 12
              ? buf.getUint16(r + 18, true)
              : buf.getUint8(r + area.column + 7),
          )
        )
          continue;
        const lon = buf.getInt32(r, true) / 1e6,
          lat = buf.getInt32(r + 4, true) / 1e6;
        add(
          lon,
          lat,
          buf.getUint32(r + 12, true),
          buf.getUint32(r + 8, true),
          buf.getUint16(r + 16, true),
          buf.getUint8(r + 24),
          buf.getUint8(r + 25),
          1,
        );
      }
    }
  }
  if (overview) {
    let total = 0;
    for (let i = 0; i < overview.byteLength; i += 6) {
      const key = overview.getUint16(i + 2, true),
        weight = overview.getUint16(i + 4, true);
      add(
        -74.28 + (overview.getUint8(i) + 0.5) * 0.0025,
        40.48 + (overview.getUint8(i + 1) + 0.5) * 0.0025,
        key >>> 15,
        0,
        key & 4095,
        (key >>> 12) & 7,
        0,
        weight,
      );
      total += weight;
    }
    if (total !== max) throw Error("Overview size mismatch");
  } else index(parts);
  let loading: Promise<void> | undefined,
    failed = false;
  async function details() {
    if (!coarse) return true;
    if (!loading) {
      failed = false;
      el("detailStatus").textContent = "Loading individual records…";
      loading = exact()
        .then((buffers) => {
          if (buffers.reduce((k, b) => k + b.byteLength, 0) !== max * 26)
            throw Error("Incomplete detail");
          n = 0;
          counts.fill(0);
          index(buffers);
          coarse = false;
          filter();
        })
        .catch(() => {
          failed = true;
          loading = undefined;
          el("detailStatus").textContent =
            "Details unavailable. Use Load records to retry.";
        });
    }
    await loading;
    return !coarse;
  }
  function xy(i: number): XY {
    return [
      gx[i] * 360 - 180,
      (Math.atan(Math.sinh(Math.PI * (1 - 2 * gy[i]))) * 180) / Math.PI,
    ];
  }
  const names = s.names.map(([latin, common]) =>
    latin ? latin + (common ? " · " + common : "") : "Unresolved",
  );
  const ranked = counts
    .map((_, i) => i)
    .filter((i) => counts[i])
    .sort((a, b) => counts[b] - counts[a]);
  el("controls").insertAdjacentHTML(
    "beforeend",
    `<label>Records<select id="records">${options(
      [
        ["living", "Living trees"],
        ["empty", "Empty spaces"],
        ["both", "Both layers"],
      ],
      params.get("records") || "living",
    )}</select></label>
 <label>Species<select id="taxon">${options([["", "All species"], ...ranked.map((i): [string, string] => [String(i), names[i] + " · " + num(counts[i])])], params.get("taxon") || "")}</select></label>`,
  );
  const speciesColor = ["#087562", "#6442a2", "#1370af", "#b04c72", "#956508"];
  const color = names.map(() => "#718783");
  const resolved = ranked.filter(Boolean),
    leaders = resolved.slice(0, 5);
  leaders.forEach((t, i) => (color[t] = speciesColor[i]));
  const category = color.map((c) =>
    c === "#718783" ? 5 : speciesColor.indexOf(c),
  );
  // Reuse one screen grid across pan/zoom frames.
  let bins = new Uint32Array(0);
  let multicolor = false;
  let size = 0;
  function paint(
    ctx: CanvasRenderingContext2D,
    x: (n: number) => number,
    y: (n: number) => number,
    z: number,
  ) {
    const w = ctx.canvas.clientWidth,
      h = ctx.canvas.clientHeight;
    // Split each occupied screen cell by the actual mix of matching records.
    // This avoids painting all Empty records over the living layer at city scale.
    if (
      coarse &&
      z >= 11.5 &&
      !loading &&
      !failed &&
      document.getElementById("detailStatus")
    )
      void details();
    if (coarse || (size > 35000 && z < 12.5)) {
      const step = 5,
        cols = Math.ceil(w / step),
        rows = Math.ceil(h / step);
      const stride = 7,
        length = cols * rows * stride;
      if (bins.length !== length) bins = new Uint32Array(length);
      else bins.fill(0);
      for (let j = 0; j < size; j++) {
        const i = matches[j],
          px = x(gx[i]),
          py = y(gy[i]);
        if (px < 0 || py < 0 || px >= w || py >= h) continue;
        const cat = !id[i] ? 6 : multicolor ? category[taxon[i]] : 0;
        bins[
          stride * (Math.floor(py / step) * cols + Math.floor(px / step)) + cat
        ] += weights[i];
      }
      const paints = multicolor
        ? [...speciesColor, "#718783", orange]
        : [green, "", "", "", "", "", orange];
      ctx.globalAlpha = 0.94;
      for (let i = 0; i < rows * cols; i++) {
        const off = i * stride;
        let total = 0;
        for (let j = 0; j < stride; j++) total += bins[off + j];
        if (!total) continue;
        let px = (i % cols) * step;
        const py = Math.floor(i / cols) * step;
        for (let j = 0; j < stride; j++)
          if (bins[off + j]) {
            const width = ((step - 0.35) * bins[off + j]) / total;
            ctx.fillStyle = paints[j];
            ctx.fillRect(px, py, width, step - 0.35);
            px += width;
          }
      }
      return;
    }
    const radius = z < 11 ? 0.85 : z < 14 ? 1.65 : z < 15 ? 2.35 : 4;
    ctx.globalAlpha = z < 12 ? 0.67 : 0.92;
    for (const tree of [true, false]) {
      ctx.fillStyle = tree ? green : orange;
      for (let j = 0; j < size; j++) {
        const i = matches[j];
        if (Boolean(id[i]) !== tree) continue;
        const px = x(gx[i]),
          py = y(gy[i]);
        if (px < 0 || py < 0 || px > w || py > h) continue;
        if (multicolor && tree) ctx.fillStyle = color[taxon[i]];
        if (!tree && mode.value === "both") {
          ctx.strokeStyle = orange;
          ctx.lineWidth = 2;
          ctx.strokeRect(
            px - radius - 1,
            py - radius - 1,
            2 * radius + 2,
            2 * radius + 2,
          );
        } else if (z < 14 || !tree)
          ctx.fillRect(px - radius, py - radius, 2 * radius, 2 * radius);
        else {
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  function see(i: number, zoom = false) {
    el("picked").innerHTML =
      `<div class="eyebrow">${id[i] ? "Tree " + id[i] : "Empty space " + bed[i]}</div>
 <h2>${id[i] ? esc(s.names[taxon[i]][1] || names[taxon[i]]) : "Recorded empty"}</h2>
 <p>${id[i] ? esc(s.names[taxon[i]][0]) + " · " + s.conditions[health[i] - 1] + " · Space " + bed[i] + "<br>" : ""}${flags[i] & 1 ? "Approximate location" : "Space geometry"}${(flags[i] & 6) === 6 ? " · Conflicting records" : ""}</p>`;
    map.focus(xy(i), zoom);
  }
  const map = await surface(
    n
      ? [
          [a - 0.001, b - 0.001],
          [c + 0.001, d + 0.001],
        ]
      : extent([]),
    paint,
    async ([x, y]) => {
      const selection = choice.value,
        records = mode.value;
      if (coarse && !(await details())) return;
      if (selection !== choice.value || records !== mode.value) return;
      let best = Infinity,
        pick = -1;
      const px = longitude(x),
        py = latitude(y);
      for (let j = 0; j < size; j++) {
        const i = matches[j],
          d = (gx[i] - px) ** 2 + (gy[i] - py) ** 2;
        if (d < best) {
          best = d;
          pick = i;
        }
      }
      if (pick >= 0) see(pick);
    },
  );
  const mode = field("records"),
    choice = field("taxon");
  if (params.has("records"))
    requireChoice(mode.value === params.get("records"));
  if (params.has("taxon")) requireChoice(choice.value === params.get("taxon"));
  function filter() {
    size = 0;
    let live = 0,
      total = 0,
      approx = 0,
      conflicts = 0;
    const chosen = choice.value === "" ? -1 : Number(choice.value);
    // This render's CSV handler retains these values across the detail fetch.
    const records = mode.value;
    const included = (i: number) =>
      id[i]
        ? records !== "empty" && (chosen < 0 || taxon[i] === chosen)
        : records !== "living";
    multicolor = records === "living" && chosen < 0;
    choice.disabled = records === "empty";
    for (let i = 0; i < n; i++) {
      if (!included(i)) continue;
      matches[size++] = i;
      total += weights[i];
      if (id[i]) live += weights[i];
      approx += (flags[i] & 1) * weights[i];
      if (id[i] && flags[i] & 2) conflicts += weights[i];
    }
    update({ records: mode.value, taxon: choice.value });
    el("summary").innerHTML =
      `<div class="keys">${mode.value === "empty" ? "" : multicolor ? `<strong>${num(live)} living trees</strong>` : dot(green, num(live) + " living trees")}${mode.value === "living" ? "" : dot(orange, num(total - live) + " empty spaces")}</div>
 <p>${num(approx)} approximate · ${coarse ? "Overview · 0.0025° cells. Tap or zoom for records." : "nearest record on tap"}</p>${!coarse && size > 35000 ? "<p>Wide views split 5 px cells by record mix. Zoom for individual marks.</p>" : ""}
 ${
   choice.disabled
     ? ""
     : `<div class="eyebrow">All species in area</div><h2>${resolved.length} resolved labels</h2><p>${num(counts[0])} unresolved trees</p><div class="popular" role="group" aria-label="Leading species by count, relative to the largest">${leaders
         .map(
           (i) =>
             `<button style="--portion:${(counts[i] * 100) / counts[leaders[0]]}%" data-species="${i}" aria-pressed="${chosen === i}"><span>${multicolor ? dot(color[i], esc(s.names[i][1] || names[i])) : esc(s.names[i][1] || names[i])}</span> ${num(counts[i])}</button>`,
         )
         .join(
           "",
         )}${multicolor ? dot("#718783", "Other & unresolved") : ""}</div><p>${num(conflicts)} shown trees link to spaces marked Empty. Snapshots can disagree.</p>`
 }`;
    for (const e of document.querySelectorAll<HTMLButtonElement>(
      "[data-species]",
    ))
      e.onclick = () => {
        const i = e.dataset.species!;
        choice.value = choice.value === i ? "" : i;
        filter();
        document
          .querySelector<HTMLButtonElement>(`[data-species="${i}"]`)
          ?.focus();
      };
    el("picked").replaceChildren();
    map.focus();
    const headers = [
      "Record",
      "Space ID",
      "Species",
      "Condition",
      "Location",
      "Conflict",
    ];
    function row(i: number) {
      return [
        id[i] ? "Tree " + id[i] : "Empty " + bed[i],
        bed[i],
        id[i] ? names[taxon[i]] : "",
        s.conditions[health[i] - 1] || "",
        flags[i] & 1 ? "Approximate" : "Geometry",
        (flags[i] & 6) === 6 ? "Yes" : "No",
      ];
    }
    if (coarse) {
      el("values").innerHTML =
        '<button id="loadRecords">Load records</button> <span role="status" id="detailStatus">Individual locations and full CSV · 10 MB</span>';
      if (loading)
        el("detailStatus").textContent = "Loading individual records…";
      el("loadRecords").onclick = async () => {
        if (await details()) el("values").focus();
      };
    } else {
      list(
        size,
        "Matching records",
        headers,
        (j) => row(matches[j]),
        (j) => see(matches[j], true),
      );
    }
    const button = el("download") as HTMLButtonElement;
    button.onclick = async () => {
      if (coarse) {
        let left = false;
        const cancel = () => {
          left = true;
        };
        window.addEventListener("pagehide", cancel);
        button.disabled = true;
        try {
          if (!(await details()) || left) return;
        } finally {
          button.disabled = false;
          window.removeEventListener("pagehide", cancel);
        }
      }
      // The live matches array may now represent another selection. Filter
      // the exact records with the original predicate, never re-click CSV.
      // Keep peak memory bounded even for Both citywide.
      const parts: BlobPart[] = [headers.join(",") + ",Longitude,Latitude\r\n"];
      const chunk: string[] = [];
      for (let i = 0; i < n; i++) {
        if (!included(i)) continue;
        chunk.push(
          row(i).map(quote).join(",") +
            "," +
            xy(i)
              .map((q) => q.toFixed(6))
              .join(",") +
            "\r\n",
        );
        if (chunk.length === 4000) {
          parts.push(chunk.join(""));
          chunk.length = 0;
        }
      }
      if (chunk.length) parts.push(chunk.join(""));
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob(parts, { type: "text/csv;charset=utf-8" }),
      );
      link.download = "street-records.csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    };
  }
  choice.onchange = filter;
  mode.onchange = filter;
  filter();
}
export async function streetMap(
  view: "species" | "gaps",
  area: Area,
  s: Summary,
  params: URLSearchParams,
  update: (v: Record<string, string>) => void,
) {
  frame();
  if (view === "species") await species(area, s, params, update);
  else await gaps(area, params, update);
}
