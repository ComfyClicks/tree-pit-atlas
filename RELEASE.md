# Tree Pit Atlas v3 · Neighborhoods

Use **All neighborhoods** for names, area codes or UWS, UES and LES. Each grouped option shows its members. Williamsburg opens its own area first. Flatiron selects the full Midtown South-Flatiron-Union Square area. **Compare → Neighborhood** ranks the filtered map window. Select a row to fit its records. Details and CSV now identify the individual area, including records in groups.

NYC Planning 2020 NTAs (26c, updated 2026-11-02) cover all 164,051 mapped records. All 135,993 default street records marked Empty are retained, including 52,489 approximate coordinates. Boundary membership is statistical. See [coverage and examples](README.md#neighborhoods).

The existing Shapely ingestion step computes area membership offline. A small outline file loads only on demand. One direct runtime package, five development packages and two pinned Python requirements remain unchanged. The stable npm TypeScript release was checked again and remains pinned to 7.1.2. No new service, remote or scheduled refresh.

| Static output | v2 | v3 |
|---|---:|---:|
| Files | 282 | 283 |
| Bytes | 25,671,892 | 25,889,472 |
| JavaScript including worker, bytes | 1,520,747 | 1,525,857 |
| Largest file, bytes | 1,102,043 | 1,129,592 |

| Median milliseconds | Desktop v2 | Desktop v3 | Phone layout v2 | Phone layout v3 |
|---|---:|---:|---:|---:|
| Initial records | 472 | 506 | 497 | 480 |
| Open planting filter | 150 | 140 | 136 | 56 |
| Reset | 116 | 87 | 71 | 120 |
| West 82nd Street shortcut | 53 | 46 | 34 | 33 |
| First history | 207 | 192 | 73 | 96 |
| Density | 103 | 95 | 67 | 66 |
| Borough comparison | 50 | 53 | 50 | 48 |
| Neighborhood comparison | — | 100 | — | 67 |
| Open picker | — | 53 | — | 33 |
| Search and select UWS | — | 56 | — | 36 |

These are local Chromium runs with software WebGL and remote tiles blocked. The small sample showed mixed changes, including slower desktop startup and mobile reset and history. [Verification](TESTING.md) describes timing and limitations. [Raw samples](measurements.json) include all five measured runs.

