export function bands(a: number[]) {
  const s = a.slice().sort((x, y) => x - y);
  return [s[Math.ceil(s.length / 3) - 1], s[Math.ceil((2 * s.length) / 3) - 1]];
}
export const tier = (n: number, [a, b]: number[]) =>
  n <= a ? 0 : n <= b ? 1 : 2;
export function picks(available: number[], param: string | null) {
  const ids = [
    ...new Set(
      (param || "")
        .split(",")
        .map(Number)
        .filter((i) => available.includes(i)),
    ),
  ].slice(0, 4);
  return ids.length ? ids : available.slice(0, 2);
}
