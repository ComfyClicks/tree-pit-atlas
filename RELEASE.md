# Tree Pit Atlas v9 · Explore

December 22, 2026 · private release

Open **Explore** on the main map. The new page supports shareable URLs, CSV and keyboard-accessible tables. The default map retains its five modes and downloads no new forest data. No new runtime or build dependencies.

* **District map and scatterplot** pair the fixed recorded-empty share with population density, income, median age, education, poverty, renter share or population. They cover all 157 NYC district portions. Compare one office at a time. The 3 × 3 map uses office-specific thirds. No individual or causal interpretation is supported.
* **Compare** puts up to four same-office districts side by side. NY-3 uses Queens only. Council 50 includes both Brooklyn and Staten Island and shows 5,440 recorded Empty spaces of 44,007, plus 34,439 living tree records. Tree and space counts are different units.
* **Species** maps 707,303 recorded living street trees, 285 resolved scientific labels and 29,541 unresolved records. Select living, Empty or both. Among living trees, 295,209 locations are approximate and 26,438 link to Empty spaces. Each layer retains its own identities. Wide views use small cells split by record mix to avoid overpainting.
* **Street gaps** maps 26,101 qualifying constructed segments. Of those, 1,275 have fewer than two linked living trees per 100 m, including 225 with no qualifying linked living trees. Excluded streets are unassessed. Neither canopy absence nor planting suitability can be inferred.
* **Activity** shows 126,327 dated planting records and 3,089 completed tree-specific removals through December 10, 2026. Only 4,161 of 97,680 closed removal orders across all sites have actual finish dates. Missing evidence, reporting changes and selection prevent interpreting these as net change or lifespan.

## Sources and limits

NYC Parks street inventory October 22 and forestry data December 10, 2026. Street Centerline December 20, 2026. DCP 26c mapped area and 2020–24 ACS estimates use the NYC portions of the same districts. Council figures are modeled. The dates differ. Canopy and heat vulnerability are outside these comparisons because a common verified district measure was not established. Work order, inspection and centerline export digests differ from the earlier archive despite matching row counts and metadata dates. The new analysis records its own hashes. See FOREST.md and DEMOGRAPHICS.md in the source for definitions, links and refresh instructions.

## Checks

The default map and both profile types passed regression checks. The six Explore views passed keyboard, pointer, mobile, URL, CSV and WebGL fallback tests. All 13 Python tests passed. Axe reported zero violations under the tested rules across 23 map, 44 profile and 21 Explore scans. No physical device, assistive-technology, hosted network or live tile guarantee. Browser tests blocked remote tiles. The large MapLibre build advisory remains.

Static output grew from 761 files and 36,351,833 bytes to 776 files and 47,472,049 bytes. Largest file 3,802,953 bytes. The five optional gzip tree shards total 10,140,446 bytes. A Council 6 selection requests only the 896,202-byte Manhattan shard. Street geometry needs 737,896 bytes and activity 39,086 bytes. No database, worker service or API key.

| Median ms on loopback | Desktop 1440 | Mobile 390 |
|---|---:|---:|
| Main map v8 → v9 | 1512 → 738 | 1312 → 946 |
| Main filter v8 → v9 | 287 → 186 | 112 → 90 |
| District map | 191 | 140 |
| Scatterplot | 123 | 92 |
| District comparison | 136 | 115 |
| Activity | 172 | 130 |
| Street gaps | 683 | 1025 |
| Species citywide | 1149 | 792 |
| Species Council 6 | 409 | 323 |
| Citywide living → both | 145 | 95 |

Five measured runs after warmup for the main entry and three per Explore view. The final optimization changed only the optional analysis assets. Browser caching, shared CPU and software rendering affect these timings. They describe this test environment only. See TESTING.md for replication.

The new public-source preflight reviewed generated aggregates and record partitions. Existing portrait notices, dependency versions and license choices remain unchanged. No public push, deployment or automated refresh.
