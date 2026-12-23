export const offices = [
  {
    slug: "council",
    label: "City Council",
    source: "https://council.nyc.gov/districts/",
    term: "2026–29 Council",
    plan: "2023 Council election",
  },
  {
    slug: "assembly",
    label: "State Assembly",
    source: "https://www.nyassembly.gov/mem/",
    term: "2025–26 Legislature",
    plan: "2024 Assembly election",
  },
  {
    slug: "senate",
    label: "State Senate",
    source: "https://www.nysenate.gov/senators-committees",
    term: "2025–26 Legislature",
    plan: "2022 Senate plan",
  },
  {
    slug: "house",
    label: "U.S. House",
    source: "https://www.house.gov/representatives",
    term: "119th Congress",
    plan: "2024 congressional plan",
  },
];
export function districtPath(column: number, id: number) {
  return offices[column - 13].slug + "-" + id;
}
// Competition ranks, including zero. Secondary ordering never breaks a tie.
export function byCount<T extends { id: number; empty: number }>(rows: T[]) {
  const sorted = rows.slice().sort((a, b) => b.empty - a.empty || a.id - b.id);
  let rank = 0;
  return sorted.map((row, i) => {
    if (!i || row.empty !== sorted[i - 1].empty) rank = i + 1;
    return { ...row, rank };
  });
}
