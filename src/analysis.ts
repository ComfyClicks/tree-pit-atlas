// 11–16 are borough, NTA, Council, Assembly, Senate and House. Zero is unassigned.
export type Row = [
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
  number,
  number,
  number,
  number,
  number,
];
export const category = (r: Row) =>
  r[5] & 16 ? 2 : r[5] & 1 ? 1 : r[5] & 32 ? 3 : 0;
export const keys = ["Other history", "Open work", "Conflict", "No links"];
export const colors = ["#007665", "#315cb1", "#bf4b22", "#63717b"];
export const palette = ["#d2efcb", "#83cfaa", "#35a496", "#096968", "#073f4d"];
export const thresholds = (m: number) =>
  m === 1000
    ? [1, 25, 75, 150, 300]
    : m === 250
      ? [1, 3, 8, 15, 30]
      : [1, 2, 4, 8, 16];
export const scale = (zoom: number) =>
  zoom < 12 ? 1000 : zoom < 14 ? 250 : zoom < 16 ? 100 : 50;
const root3 = Math.sqrt(3),
  lonM = 84500,
  latM = 111000;
export type Hex = {
  lng: number;
  lat: number;
  n: number;
  approx: number;
  area: string;
  px: number;
  py: number;
};
// Pointy hexes in a fixed local equirectangular projection. Nearest axial
// lattice point via cube rounding, so panning leaves boundaries unchanged.
export function bin(rows: Row[], width: number, boros: string[]) {
  const buckets = new Map<number, Hex>();
  for (const r of rows) {
    const x = ((r[1] + 74) * lonM) / width,
      y = ((r[2] - 40.7) * latM) / width;
    const b = (2 * y) / root3,
      a = x - b / 2,
      c = -a - b;
    let q = Math.round(a),
      s = Math.round(b);
    const errA = Math.abs(q - a),
      errB = Math.abs(s - b),
      errC = Math.abs(Math.round(c) - c);
    if (errA > errB && errA > errC) q = -s - Math.round(c);
    else if (errB > errC) s = -q - Math.round(c);
    const k = q * 10000 + s;
    let h = buckets.get(k);
    if (!h) {
      h = {
        lng: -74 + ((q + s / 2) * width) / lonM,
        lat: 40.7 + (((s * root3) / 2) * width) / latM,
        n: 0,
        approx: 0,
        area: boros[r[11]],
        px: 0,
        py: 0,
      };
      buckets.set(k, h);
    } else if (h.area !== boros[r[11]]) h.area = "Multiple boroughs";
    h.n++;
    h.approx += r[9];
  }
  return [...buckets.values()].sort(
    (a, b) => b.n - a.n || a.lng - b.lng || a.lat - b.lat,
  );
}
export function paintHexes(
  ctx: CanvasRenderingContext2D,
  cells: Hex[],
  width: number,
  project: (x: number, y: number) => { x: number; y: number },
  hover?: Hex,
) {
  const breaks = thresholds(width);
  const radius =
    Math.abs(project(-74 + width / lonM, 40.7).x - project(-74, 40.7).x) /
    root3;
  const shape = new Path2D();
  for (let i = 0; i < 6; i++)
    shape.lineTo(
      Math.sin((i * Math.PI) / 3) * radius,
      Math.cos((i * Math.PI) / 3) * radius,
    );
  shape.closePath();
  ctx.font = "bold 12px Arial";
  for (const cell of cells) {
    const { x, y } = project(cell.lng, cell.lat);
    cell.px = x;
    cell.py = y;
    const level = breaks.reduce((a, v) => a + Number(cell.n >= v), -1);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.91;
    ctx.fillStyle = palette[level];
    ctx.fill(shape);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = cell === hover ? "#172c37" : "#ffffffda";
    ctx.lineWidth = cell === hover ? 2 : radius < 10 ? 0.45 : 1;
    ctx.stroke(shape);
    if (radius >= 17) {
      ctx.fillStyle = level < 3 ? "#062333" : "white";
      ctx.fillText(String(cell.n), 0, 1);
    }
    ctx.restore();
  }
  return radius;
}
export function summary(rows: Row[], areas = 0, column = areas ? 12 : 11) {
  const counts = Array.from({ length: areas || 6 }, (_, id) => ({
    id,
    total: 0,
    plant: 0,
    conflict: 0,
    approx: 0,
  }));
  const years = new Map<string, number>();
  for (const r of rows) {
    const b = counts[Number(r[column])];
    b.total++;
    b.plant += Number(!!(r[5] & 256));
    b.conflict += Number(!!(r[5] & 16));
    b.approx += r[9];
    const y = r[6].slice(0, 4) || "Unknown";
    years.set(y, (years.get(y) || 0) + 1);
  }
  return { counts, years };
}
// Partition by distance before sorting just the page shown, not 136k records.
export function nearest(rows: Row[], limit: number, x: number, y: number) {
  const dist = (r: Row) => (r[1] - x) ** 2 * 0.575 + (r[2] - y) ** 2;
  let l = 0,
    h = rows.length - 1;
  while (l < h && h >= limit) {
    let a = l,
      b = h;
    const pivot = dist(rows[(a + b) >> 1]);
    while (a <= b) {
      while (dist(rows[a]) < pivot) a++;
      while (dist(rows[b]) > pivot) b--;
      if (a <= b) {
        const tmp = rows[a];
        rows[a++] = rows[b];
        rows[b--] = tmp;
      }
    }
    if (limit <= b) h = b;
    else if (limit >= a) l = a;
    else break;
  }
  return rows.slice(0, limit).sort((a, b) => dist(a) - dist(b) || a[0] - b[0]);
}
