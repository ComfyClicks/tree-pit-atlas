export type DistrictLayer = {
  label: string;
  source: string;
  column: 13 | 14 | 15 | 16;
  areas: Record<number, number[]>;
  mapped: { outside: number; ambiguous: number };
  benchmark: { outside: number; ambiguous: number };
};
export type Portion = [
  borough: number,
  empty: number,
  total: number,
  approx: number,
  emptyApprox: number,
];
export type Partition = Record<number, Portion[]>;
export function totals(parts: Portion[]) {
  let empty = 0,
    total = 0,
    approx = 0,
    emptyApprox = 0;
  for (const [, e, t, a, ae] of parts) {
    empty += e;
    total += t;
    approx += a;
    emptyApprox += ae;
  }
  return {
    empty,
    total,
    approx,
    emptyApprox,
    rate: total ? (100 * empty) / total : null,
  };
}
// Borough reference weights are each area's comparable records in that borough.
export function benchmarks(
  tables: Partition[],
  level: number,
  borough: number,
  ids: number[],
) {
  const city = totals(Object.values(tables[0]).flat());
  const rates = Object.fromEntries(
    Object.entries(tables[0]).map(([b, parts]) => [b, totals(parts).rate]),
  );
  const rows = ids.map((id) => {
    const parts = (tables[level - 11][id] ?? []).filter(
      (p) => level === 11 || !borough || p[0] === borough,
    );
    const values = totals(parts);
    const reference =
      level === 11 || !values.total
        ? null
        : parts.reduce((sum, [b, , n]) => sum + (rates[b] ?? 0) * n, 0) /
          values.total;
    return { id, ...values, reference, boroughs: parts.map((p) => p[0]) };
  });
  return { city, rows };
}
export const percent = (v: number | null) =>
  v === null ? "—" : v.toFixed(2) + "%";
export const delta = (v: number | null, base: number | null) => {
  if (v === null || base === null) return "—";
  const d = v - base;
  return Math.abs(d) < 0.005
    ? "≈ 0.00"
    : (d > 0 ? "+" : "−") + Math.abs(d).toFixed(2);
};
