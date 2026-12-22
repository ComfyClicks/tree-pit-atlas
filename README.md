# Tree Pit Atlas · NYC · v3

Compare public NYC planting-space, tree, inspection and work-order records. Choose **All neighborhoods → UWS** and use **Filters** to look for open planting orders or conflicting records. All three views, the main count, the approximate-location count and CSV export use matching spaces in the current map window. The smaller total appears when more matches exist outside the window. Search matches an address substring, exact ZIP or numeric space ID. The map shortcuts preserve filters. Reset filters restores the default street inventory and fits its extent.

* **Spaces** clusters nearby records. Click a cluster to zoom or use the keyboard-accessible list to distinguish records at one address. Shapes and labels distinguish conflicts, other open work, other history and no links. The four legend categories partition the records. A conflict takes priority even if the space also has open work. The evidence filter evaluates each flag independently.
* **Density** counts records by approximate hexagon width. Zoom changes width from 1 km to 250 m, 100 m and 50 m at zooms 12, 14 and 16. Colors have a fixed scale per width. The local projection uses 84,500 m per longitude degree and 111,000 m per latitude degree around 74° W and 40.7° N. Zooming or panning can change counts at clipped edges. The grid is anchored geographically. A hexagon lists the borough of its matching records or “Multiple boroughs”, its center and the number of approximate coordinates. Hover for a count or select a cell in the ranked list to zoom. The finest cells open Spaces. Adjacent addresses and multiple approximate points can share a cell. There is no validated denominator for a vacancy rate.
* **Compare** keeps the same window and shows counts by borough or neighborhood alongside counts of spaces with open planting orders and conflicts. These two subsets overlap. The chart below groups by the year of the space record's UpdatedDate. Undated rows have their own count. No creation, inspection or work-order date is substituted. The current year may be partial. Select a space to see its history on the map.

Use Tab and Enter or Space for controls, arrow keys within select menus, and Escape to close details or filters. MapLibre supports keyboard zoom and pan. No hover is required for the numeric results. This is an independent record viewer. It cannot establish present vacancy, suitability or the absence of a planting plan.

See [release notes](RELEASE.md) and [verification](TESTING.md) for the change summary and measurements.


## Run the ready-made ZIP

Extract the static ZIP. In the directory containing index.html run the following command, then open [the local app](http://127.0.0.1:4173/).

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Use HTTP because the browser fetches local files. Opening the HTML by double-clicking will fail. Use a current browser with WebGL 2 and DecompressionStream. MapLibre loads street tiles and labels from OpenFreeMap over the internet. The bundle includes simplified NYC outlines for initial display and style failures. Individual network failures may still leave gaps. When WebGL initialization fails, the list can still be used. Search and CSV export run locally. Map requests expose the viewed area and IP address to the tile service.

## Build from the source ZIP

Tested with Node 24, npm 11 and Python 3.12 on Linux. Use Node 24 for the native TypeScript test runner. TypeScript is pinned to 7.1.2, verified against the [official npm latest dist-tag](https://registry.npmjs.org/typescript/latest) on 2026-12-22. The baseline lockfile already used that version. No migration or new dependency was required. The compiler adds no runtime code. The included public/data is the verified snapshot. Full raw City downloads are unnecessary for a regular build.

```sh
npm ci
npm run build
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

For development use `npm run dev`. For the test suite stop the local preview first. The tests start a temporary loopback-only server on port 4173. Use an installed Chromium by setting CHROMIUM to the executable path or install Playwright's compatible Chromium.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements.txt
npx playwright-core install chromium
npm test
```

Run npm run typecheck for the strict app and a separate check of the TypeScript and JavaScript test files. The browser test writes screenshots to evidence/. The build runs TypeScript and checks every generated file and parent record. During development our cloud environment used an npm-packaged Chromium with SwiftShader and the environment's network proxy. TEST_PROXY_CA was enabled only for proxy testing in this environment. The application has no such settings.

## Data and scope

Snapshot retrieved 2026-12-22. Dates below use the source metadata rowsUpdatedAt in UTC. The underlying events retain their source calendar day. There is no cross-dataset transaction, and older space statuses can conflict with newer child rows. For machine-readable metadata, source SHA-256 values, distributions and exact join counts see [the manifest](public/data/manifest.json).

| NYC Open Data source | Rows | Updated | Listed schedule |
|---|---:|---|---|
| [Forestry Planting Spaces](https://data.cityofnewyork.us/d/82zj-84is) | 1,130,942 | 2026-10-22 | Every 2 weeks |
| [Forestry Tree Points](https://data.cityofnewyork.us/d/hn5i-inap) | 1,128,647 | 2026-12-10 | Every 2 weeks |
| [Forestry Work Orders](https://data.cityofnewyork.us/d/bdjm-n7q4) | 1,582,265 | 2026-12-10 | Every 2 weeks |
| [Forestry Inspections](https://data.cityofnewyork.us/d/4pt5-3vv4) | 2,088,878 | 2026-12-10 | Every 2 weeks |
| [Centerline](https://data.cityofnewyork.us/d/inkn-q76z) | 122,368 | 2026-12-20 | Weekly |
| [Block Planting](https://data.cityofnewyork.us/d/h426-x5gi) | 114,943 | 2026-12-09 | As needed |
| [Borough Boundaries](https://data.cityofnewyork.us/d/gthc-hcne) | 5 | 2026-11-02 | Quarterly |
| [2020 Neighborhood Tabulation Areas](https://data.cityofnewyork.us/d/9nt8-h7nd) | 262 | 2026-11-02 | Quarterly |

### Neighborhoods

Use **All neighborhoods** to search by name, shorthand or code. The borough filter narrows the choices. Arrow Down moves into the list. Enter selects a result and Escape closes the picker. The × clears just the neighborhood filter. A different borough clears an incompatible area. **W 82nd St** is a map shortcut. **All NYC** changes the map extent while keeping filters.

In **Compare → Neighborhood**, rows rank areas with matches in the current map window. Select a row to open Spaces and fit the matching records in that area. When zoomed in, the table only counts visible points. A group contributes its individual rows once. The record export adds official code, name, boundary update date and DCP-listed borough alongside geographic borough and location source.

[NYC Planning’s 2020 NTAs](https://data.cityofnewyork.us/d/9nt8-h7nd) are statistical areas built from census tracts. See [DCP’s metadata](https://s-media.nyc.gov/agencies/dcp/assets/files/pdf/data-tools/bytes/nynta2020_metadata.pdf) for the limits of neighborhood names. Version 26c has 262 areas including 65 special areas such as parks. The 2020 label identifies the census geography. This boundary file was updated 2026-11-02. Group names are Atlas search shortcuts. Counts below cover the entire default Street and Empty selection.

| Search | DCP coverage | Records | Approximate |
|---|---|---:|---:|
| UWS group | MN0701 Upper West Side-Lincoln Square, MN0702 Upper West Side (Central), MN0703 Upper West Side-Manhattan Valley | 965 | 243 |
| UES group | MN0801 Upper East Side-Lenox Hill-Roosevelt Island, MN0802 Upper East Side-Carnegie Hill, MN0803 Upper East Side-Yorkville | 1,104 | 192 |
| LES | MN0302 Lower East Side | 371 | 251 |
| Flatiron | MN0501 Midtown South-Flatiron-Union Square, the entire combined area | 96 | 46 |
| Williamsburg | BK0102 Williamsburg | 858 | 315 |
| Williamsburg + East + South group | BK0102 Williamsburg, BK0103 South Williamsburg, BK0104 East Williamsburg | 2,053 | 1,283 |

The build joins published six-decimal map coordinates against unsimplified CRS84 polygons in longitude, latitude order. Shapely’s spatial index finds all covering polygons, including boundary hits. A unique hit assigns one area. No hit or multiple hits preserve the row as Unassigned. Geographic borough remains independent. All 164,051 points had one hit and zero remained unassigned. Of 262 areas, 256 have any mapped records and 255 have default matches. Neither an area with no matches nor a missing work order establishes conditions on the ground. Approximate address points may place a record across a boundary. Source geometry can also be wrong.

All 29 differences between geographic and area-listed borough are in BX0802 Kingsbridge-Marble Hill. DCP lists this area under the Bronx. The geographic filter finds 27 default matches in Manhattan and 108 in the Bronx, totaling 135. The picker lists the area for both. The other two Manhattan records fall outside the default selection.

The enrichment step runs in scripts/ingest.py before the staged data replaces the previous snapshot. It validates the CRS, coordinate bounds, polygon validity, official area codes and counts. The final two index fields are geographic borough and area ordinal. The manifest maps ordinal to official code and records totals in the order all, approximate, default, approximate default. The separate 98,554-byte outlines file loads on demand. Simplification at 0.00009 degrees and rounding to six decimals affect display only. The browser never performs a point-in-polygon join.


### Coverage of the supplied snapshot

| Geographic borough | Mapped records | Street and Empty | Approximate among Street and Empty |
|---|---:|---:|---:|
| Manhattan | 17,070 | 12,702 | 3,213 |
| Bronx | 23,825 | 17,989 | 9,053 |
| Brooklyn | 47,168 | 39,359 | 16,247 |
| Queens | 55,905 | 50,748 | 12,979 |
| Staten Island | 20,083 | 15,195 | 10,997 |
| **Total** | **164,051** | **135,993** | **52,489** |

* The source has 966,852 Populated rows, excluded from display. Other raw statuses are Empty (156,197), Empty - DNP (2,040), Retired (3,372) and Retired - DNP (2,481). Preserve DNP and retirement as separate source labels. Street, Park and unknown site types are distinct.
* Normalize GlobalIDs by stripping braces and case. Six repeated parent keys affected 12 rows. Exclude all ambiguous parents, one within display scope. Check WKT Geometry against the five original NYC land polygons before rounding coordinates. When outside land, try the separate Longitude and Latitude. Many source points were near −77.52° longitude. Mark 55,543 alternatives approximate, and exclude 38 unresolved locations. The default maps 135,993 of 136,027 empty street rows. Approximate points may identify buildings or coincide with other spaces. Geometry can also be wrong. A dot is a record, never a surveyed pit location.
* The geographic borough came from point containment. 75,331 mapped rows lack a reported borough and three disagree with it. Detail marks these cases. 44,921 default rows lack an UpdatedDate. Never substitute the creation date for an inspection or vacancy date.
* Aggregate children separately by PlantingSpaceGlobalID. Across all source statuses 1,127,307 tree rows matched an unambiguous space, with 1,334 orphans and six ambiguous rows. 2,085,786 inspection rows matched. Displayed spaces have 109,629 trees on 97,328 parents and 239,744 inspections on 142,372 parents.
* Only 945 work orders have a direct space ID. If blank, follow InspectionGlobalID to a unique inspection GlobalID and then its PlantingSpaceGlobalID. Skip conflicting direct and indirect parents (five cases). No spatial or fuzzy address joins. Across all statuses 1,559,451 orders resolve, 20,735 lack a usable parent, 2,070 reference missing parents and four reference ambiguous ones. The map shows 202,384 orders across 136,627 parents, 416 direct and 201,968 via inspection. Every indirect order can be traced to its inspection in the same detail file.
* Normalize PhysicalID commas and leading zeros, reject blank/invalid or zero keys and group by borough code plus positive integer. Centerline has 122,307 unique keys, 25 duplicate keys covering 61 rows, zero blank/invalid and zero zero-valued IDs. Block Planting has 114,898 unique keys, 19 duplicate keys covering 40 rows, five zero IDs and zero blanks. Suppress ambiguous joins. There are 39,026 missing/invalid mapped PhysicalIDs, 5,859 other unresolved segments or borough conflicts, 119,166 unique segment matches and 116,415 linked block rows. Only 42,864 have dated context. The latest listed survey or planting season in the source is Fall22. These seasons describe blocks only.
* Counts of evidence overlap. Of default street records, 118,535 have inspections, 49,128 show open work including 46,923 with open planting orders, 49,741 have closed orders, 31,436 have cancellations, 23,234 show planting dates, 113 show completed removal dates, 27,215 flag a tree conflict and 6,508 lack all three child types. Sparse actual finish dates make removal coverage especially limited. 'No open planting order' only filters these records.

### Evidence rules and an example

Open work means Open, Pending or In Process. A planting order has a type beginning with Tree Plant-. Historical planting evidence requires a Tree Point PlantedDate or an ActualFinishDate on a non-canceled planting order. Removal evidence requires an ActualFinishDate on a non-canceled Tree Removal or Stump Removal type. Order closure and cancellation are independent statuses. An inspection closure does not count as a work order closure. Dates can reflect different cycles, and need not postdate vacancy. No attempt is made to infer an unrecorded removal, a future planting or a current tree from the latest timestamp.

The conflict flag marks Empty or Empty - DNP with a linked Full, Stump, Stump - Uprooted or Shaft structure. Retired tree history alone does not trigger it. This is a review prompt. For example, search 10605373 near West 82nd Street to see an Empty space with a linked Full tree point. Search 11948028 for an approximate address with a Pending street tree planting order created 2024-04-10. Its block planting season is Spring17. Neither detail establishes what is physically there today.

[NYC311](https://portal.311.nyc.gov/article/?kanumber=KA-01895) describes block surveys and says Parks does not accept new street tree requests. There is no public request or suitability scoring feature. Any field decision requires current site checks. This project is independent of NYC Parks.

## Refresh and hosting

1. In the activated Python environment with curl available, run `python3 scripts/fetch.py` from the repository root. This downloads full public v3 CSV exports, independent row counts, metadata, land and NTA GeoJSON to ignored raw/. Allow several GB of disk and memory. The job checks update stamps around each future download. NYC can update between datasets.
2. Run `python3 scripts/ingest.py`. Header-based parsing, strict day parsing, source row-count checks, parent uniqueness rules and a staging directory guard the rebuild. Keep the last good snapshot in version control. Resolve source changes before accepting a failed or anomalous refresh.
3. Run `npm run build` and `npm test`. Compare source dates, borough counts, fallback rates and join distributions to the previous manifest. Review the Upper West Side examples, especially after City revisions. Update the snapshot table before distribution.
4. For later automation, use a private repository and a manually approved or fortnightly GitHub Actions job with read-only contents permission. Run those same commands on a sufficiently sized runner, check available free minutes, and keep candidate builds as short-lived artifacts for review. No workflow, credential, remote or deployment is configured.
5. If authorized later, create a Cloudflare Pages project from the separate private repo, set the build command to `npm run build` and output directory to `dist`. Pin Node 24 and use Python 3.12 for validation. Alternatively upload the tested dist folder with Pages Direct Upload. Check visibility before any upload and verify MIME types for .mjs, .bin downloads, root navigation, map tiles and attribution on the actual host. Only dist belongs on the host. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) are 20,000 files on Free and 25 MiB per asset. A private source repository does not restrict access to the resulting site.

### Architecture

Vite compiles plain TypeScript with one runtime dependency, MapLibre GL JS. Native controls, a list, and a lightweight canvas layer over the map handle filtering, clustering and inspection. The index is five borough-partitioned gzip JSON arrays (3,205,843 bytes combined), loaded once. Details use 268 gzip JSON files partitioned by 0.02-degree cells, fetched on demand. The .bin extension prevents accidental gzip content-encoding assumptions. The browser decompresses these bytes itself. Normal static hosting is sufficient, with no backend, server-side worker, paid API or object store. The MapLibre browser worker is bundled separately. The large JS bundle triggers a Vite advisory and is within the hosting limit.

### Attribution and reuse

NYC Open Data provides the data. Its [FAQ](https://www.nyc.gov/opendata/get-started/FAQs) states that use is unrestricted. The dataset metadata did not supply a separate named license. Preserve agency credit and dates, and do not imply City endorsement. [MapLibre GL JS](https://maplibre.org/) is BSD-3-Clause, with the license included in public/. The [OpenFreeMap](https://openfreemap.org/quick_start/) Positron style uses OpenMapTiles and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Keep the map attribution control and credits. No street tiles are redistributed. The original app source is supplied for private review without a public release license.

