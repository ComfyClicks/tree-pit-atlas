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
const meta = JSON.parse(readFileSync("dist/data/manifest.json", "utf8"));
const rows: Row[] = [];
for (let b = 1; b <= 5; b++) {
  const part: Row[] = JSON.parse(
    gunzipSync(readFileSync("dist/data/" + b + ".bin")).toString(),
  );
  for (const r of part) {
    r[11] = b;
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
