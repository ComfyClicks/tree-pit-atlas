import { quote } from "../src/csv.ts";
import { byCount } from "../src/office.ts";
import { surfaceData } from "../src/surface.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import {
  type Row,
  bin,
  nearest,
  summary,
  category,
  scale,
  thresholds,
} from "../src/analysis.ts";
for (const value of ["  =1", "\t+1", " @A", "-12"])
  assert.equal(quote(value), '"' + String.fromCharCode(39) + value + '"');
assert.equal(quote(-74.15), '"-74.15"');
const meta = JSON.parse(readFileSync("dist/data/manifest.json", "utf8"));
const rows: Row[] = [];
for (let b = 1; b <= 5; b++) {
  const part: Row[] = JSON.parse(
    gunzipSync(readFileSync("dist/data/" + b + ".bin")).toString(),
  );
  for (const r of part) {
    assert.equal(r[11], b);
    if (!r[3] && !r[4]) rows.push(r);
  }
}
const a = meta.audit.streetEmpty;
assert.equal(rows.length, a.total);
const { counts, years } = summary(rows);
const sum = (ns: number[]) => ns.reduce((n, v) => n + v, 0);
assert.equal(sum(counts.map((c) => c.total)), rows.length);
assert.equal(sum(counts.map((c) => c.conflict)), a.conflict);
assert.equal(sum(counts.map((c) => c.plant)), a.openPlanting);
assert.equal(sum(counts.map((c) => c.approx)), a.approximate);
assert.equal(sum([...years.values()]), rows.length);
assert.equal(years.get("Unknown"), rows.filter((r) => !r[6]).length);
assert.equal(rows.filter((r) => category(r) === 3).length, a.noLink);
for (const zoom of [10, 12, 14, 16]) {
  const width = scale(zoom);
  assert.equal(thresholds(width).length, 5);
  const cells = bin(rows, width, meta.boros);
  assert.equal(sum(cells.map((c) => c.n)), rows.length);
  assert.equal(sum(cells.map((c) => c.approx)), a.approximate);
  assert.equal(
    new Set(cells.map((c) => [c.lng, c.lat].join())).size,
    cells.length,
  );
  // Full-city totals plus precise values, empty inputs and geometric closure.
  for (const mode of ["heat", "columns"] as const) {
    assert.deepEqual(surfaceData(mode, [], width, zoom, 800).features, []);
    const { features } = surfaceData(mode, cells, width, zoom, 800);
    assert.equal(features.length, cells.length);
    assert.equal(sum(features.map((f) => f.properties.n)), a.total);
    const multiplier = features[0].properties.metres / cells[0].n;
    for (const [i, f] of features.entries()) {
      assert.equal(f.properties.i, i);
      assert.equal(f.properties.share, cells[i].n / cells[0].n);
      assert.ok(Math.abs(f.properties.metres - multiplier * cells[i].n) < 1e-7);
      assert.equal(f.geometry.type, mode === "heat" ? "Point" : "Polygon");
      if (f.geometry.type === "Polygon") {
        const ring = f.geometry.coordinates[0];
        assert.equal(ring.length, 7);
        assert.deepEqual(ring[0], ring[6]);
      } else
        assert.deepEqual(f.geometry.coordinates, [cells[i].lng, cells[i].lat]);
    }
  }
  const r = rows[1000];
  const h = bin([r], width, meta.boros)[0];
  assert.ok(
    Math.hypot((h.lng - r[1]) * 84500, (h.lat - r[2]) * 111000) <=
      width / Math.sqrt(3),
  );
  assert.ok(cells.some((c) => c.lng === h.lng && c.lat === h.lat));
}
for (const input of [
  rows.slice(),
  rows.filter((r) => r[5] & 256),
  rows.slice(0, 15),
  Array(80).fill(rows[0]),
  [],
]) {
  const dist = (r: Row) => (r[1] + 73.97) ** 2 * 0.575 + (r[2] - 40.78) ** 2;
  const expected = input.map(dist).sort((a, b) => a - b);
  for (const size of [30, 60, 90])
    assert.deepEqual(
      nearest(input, size, -73.97, 40.78).map(dist),
      expected.slice(0, size),
    );
}
console.log(
  "Views PASS · all borough totals, precision, dates, evidence, hexagon sums, anchors and nearest results",
);
import { choices, type Geography } from "../src/places.ts";
const geo: Geography = meta.neighborhoods;
const ntas = summary(rows, geo.areas.length);
assert.deepEqual(
  ntas.counts.map((c) => [c.total, c.approx]),
  geo.totals.map((t) => t.slice(2)),
);
for (const k of ["plant", "conflict", "total", "approx"] as const)
  assert.equal(sum(ntas.counts.map((c) => c[k])), sum(counts.map((c) => c[k])));
for (const [q, codes] of Object.entries({
  UWS: ["MN0701", "MN0702", "MN0703"],
  "U.E.S.": ["MN0801", "MN0802", "MN0803"],
  les: ["MN0302"],
  Flatiron: ["MN0501"],
  Williamsburg: ["BK0102"],
  "Greater Williamsburg": ["BK0102", "BK0103", "BK0104"],
  Unassigned: [""],
})) {
  const ids = choices(geo, q, 0)[0].members;
  assert.deepEqual(
    ids.map((i) => geo.areas[i].code),
    codes,
  );
  assert.equal(
    sum(ids.map((i) => geo.totals[i][2])),
    rows.filter((r) => ids.includes(r[12])).length,
  );
}
for (const [i, area] of geo.areas.entries()) {
  if (i)
    assert.deepEqual(choices(geo, area.code, area.borough)[0].members, [i]);
}
assert.equal(choices(geo, "ues", 3).length, 0);
console.log(
  "Neighborhoods PASS · official codes, aliases, groups, counts and approximate locations",
);
import {
  benchmarks,
  totals,
  percent,
  delta,
  type Partition,
} from "../src/benchmarks.ts";
const demo: Partition[] = [
  { 1: [[1, 1, 2, 0, 0]], 2: [[2, 1, 8, 0, 0]] },
  {
    3: [
      [1, 1, 1, 0, 0],
      [2, 1, 3, 0, 0],
    ],
  },
];
const example = benchmarks(demo, 12, 0, [3, 4]);
assert.equal(example.city.rate, 20);
assert.equal(example.rows[0].rate, 50);
assert.equal(example.rows[0].reference, 21.875);
assert.equal(example.rows[1].rate, null);
assert.equal(benchmarks(demo, 12, 2, [3]).rows[0].reference, 12.5);
assert.equal(delta(null, 5), "—");
assert.equal(delta(5, 8), "−3.00");
assert.equal(totals([]).rate, null);
for (let level = 11; level <= 16; level++) {
  const table: Partition = meta.benchmarks[level - 11];
  const ids = Object.keys(table).map(Number);
  const full = benchmarks(meta.benchmarks, level, 0, ids);
  assert.equal(full.city.total, 908339);
  assert.equal(percent(full.city.rate), "14.97%");
  assert.equal(sum(full.rows.map((r) => r.empty)), a.total);
  assert.equal(sum(full.rows.map((r) => r.total)), full.city.total);
  assert.equal(sum(full.rows.map((r) => r.emptyApprox)), a.approximate);
  if (level === 11) continue;
  const portions = [1, 2, 3, 4, 5].map((b) =>
    benchmarks(meta.benchmarks, level, b, ids),
  );
  full.rows.forEach((row, i) => {
    for (const key of ["empty", "total", "approx", "emptyApprox"] as const)
      assert.equal(sum(portions.map((p) => p.rows[i][key])), row[key]);
    for (const p of portions) assert.deepEqual(p.city, full.city);
  });
}
const council = benchmarks(meta.benchmarks, 13, 0, [6, 50]);
assert.equal(percent(council.rows[0].rate), "9.81%");
assert.deepEqual(
  council.rows.map((r) => [r.empty, r.total]),
  [
    [806, 8216],
    [5440, 44007],
  ],
);
console.log(
  "Fixed reference PASS · all borough portions, weighting, precision, empty and total counts",
);

assert.deepEqual(
  byCount([
    { id: 4, empty: 0 },
    { id: 3, empty: 12 },
    { id: 2, empty: 12 },
    { id: 1, empty: 2 },
  ]).map(({ id, rank }) => [id, rank]),
  [
    [2, 1],
    [3, 1],
    [1, 3],
    [4, 4],
  ],
);
