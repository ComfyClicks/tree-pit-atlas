# Tree Pit Atlas v2 · 22 December 2026

**Spaces** keeps individual records and dated histories. The map stays in front on small screens. Search, a collapsible filter panel, named symbols and a ranked list replace the old fixed filter grid. The primary number now follows the visible area. Shortcuts preserve filters.

**Density** shows counts per hexagon at four geographic scales. Select a cell on the map or from its keyboard-accessible list to zoom in. **Compare** shows borough counts, open planting order coverage, conflicts and last update years for the same records. The 44,921 undated default records are shown separately. The CSV always exports individual matching records.

No data refresh was needed. The 135,993 street records marked Empty include 52,489 approximate coordinates. All original histories, statuses, attribution and source dates are retained. A record cannot establish present conditions or a future plan.

## Build and measurement

TypeScript 7.1.2 is pinned to the stable npm tag checked on 22 December 2026. There are still one direct runtime package and five development packages. No new production service, generated data files or refresh job. The tests run without a new test framework. Density and Compare are computed from the existing index. MapLibre and the browser canvas handle drawing. The result list partitions by distance and sorts just the displayed page.

| Static output | v1 | v2 |
|---|---:|---:|
| Files | 282 | 282 |
| Total bytes | 25,657,465 | 25,671,892 |
| JS including browser worker, bytes | 1,513,260 | 1,520,747 |
| Largest asset, bytes | 1,102,043 | 1,102,043 |

| Median in milliseconds | Desktop v1 | Desktop v2 | Phone layout v1 | Phone layout v2 |
|---|---:|---:|---:|---:|
| Initial records | 884 | 581 | 601 | 510 |
| Open planting filter | 139 | 67 | 143 | 75 |
| Reset | 298 | 102 | 293 | 126 |
| Upper West Side | 49 | 53 | 31 | 35 |
| First record history | 147 | 173 | 67 | 100 |
| Density | — | 92 | — | 68 |
| Compare | — | 57 | — | 51 |

The local Chromium run showed faster initial records, filtering and reset, with modestly slower neighborhood and detail transitions. These are five-run medians on software WebGL, with external tiles blocked for both builds. See [verification](TESTING.md) for the procedure and limits. See [README](README.md) for local launch, source definitions and future hosting steps.

