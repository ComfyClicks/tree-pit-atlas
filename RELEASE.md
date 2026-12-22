# Tree Pit Atlas v4 · Empty share and districts

Compare a fixed street inventory with NYC and borough references. **Compare → Empty share** offers a chart, a table with coordinate-quality counts and a separate CSV. **In view** retains the original filtered comparison. **Districts** searches City Council, State Assembly, State Senate and U.S. House boundaries. All four appear in record details and exports.

NYC has 135,993 records marked Empty among 908,339 mapped Empty or Populated street records, a 14.97% share. Council District 6 has 806 of 8,216, or 9.81%. The 5.16 percentage-point difference describes recorded status. It cannot establish current physical conditions, planting suitability or political responsibility. [Method, dates, cross-borough calculations and examples](README.md#fixed-benchmarks-and-districts).

District membership is precomputed. Only aggregate counts of Populated records are distributed. Browser rendering uses MapLibre and native canvas. One runtime dependency, five development dependencies and two Python requirements are unchanged. TypeScript 7.1.2 matched npm's latest stable tag on 2026-12-22.

| Static output | v3 | v4 |
|---|---:|---:|
| Files | 283 | 287 |
| Bytes | 25,889,472 | 26,366,014 |
| JavaScript including worker, bytes | 1,525,857 | 1,532,279 |
| Largest asset, bytes | 1,129,592 | 1,171,640 |

| Median milliseconds | Desktop v3 | Desktop v4 | Mobile layout v3 | Mobile layout v4 |
|---|---:|---:|---:|---:|
| Initial records | 696 | 552 | 585 | 465 |
| Open planting filter | 109 | 149 | 115 | 104 |
| Reset | 87 | 84 | 87 | 59 |
| West 82nd Street | 52 | 49 | 32 | 35 |
| Record history | 226 | 177 | 101 | 67 |
| Density | 112 | 98 | 104 | 73 |
| Borough comparison | 53 | 47 | 56 | 42 |
| Neighborhood comparison | 96 | 100 | 101 | 67 |
| Picker | 51 | 34 | 46 | 34 |
| Select UWS | 62 | 70 | 55 | 39 |
| Neighborhood benchmark | — | 95 | — | 62 |
| Switch benchmark to Council | — | 36 | — | 33 |

In these local samples startup was faster. Desktop filtering was slower. Small sample sizes and scheduling variability limit interpretation. [Test procedure](TESTING.md) and [samples](measurements.json).
