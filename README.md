# Tree Pit Atlas · NYC · v11.2

Compare public NYC planting-space, tree, inspection and work-order records. Choose **Neighborhoods → UWS** and use **Filters** to look for open planting orders or conflicting records. Spaces, Density, Heatmap, 3D columns, In view, the sidebar count and the sidebar CSV use matching spaces in the current map window. The smaller total appears when more matches exist outside the window. Search matches an address substring, exact ZIP or numeric space ID. The map shortcuts preserve filters. Reset filters restores the default street inventory and fits its extent.

* **Spaces** clusters nearby records. Click a cluster to zoom or use the keyboard-accessible list to distinguish records at one address. Shapes and labels distinguish conflicts, other open work, other history and no links. The four legend categories partition the records. A conflict takes priority even if the space also has open work. The evidence filter evaluates each flag independently.
* **Density** counts records by approximate hexagon width. Zoom changes width from 1 km to 250 m, 100 m and 50 m at zooms 12, 14 and 16. Colors have a fixed scale per width. The local projection uses 84,500 m per longitude degree and 111,000 m per latitude degree around 74° W and 40.7° N. Zooming or panning can change counts at clipped edges. The grid is anchored geographically. A hexagon lists the borough of its matching records or “Multiple boroughs”, its center and the number of approximate coordinates. Hover for a count or select a cell in the ranked list to zoom. The finest cells open Spaces. Adjacent addresses and multiple approximate points can share a cell. These counts cannot measure physical vacancy.
* **Heatmap** smooths the same visible counts over nearby cells. The native MapLibre heatmap uses one point per occupied hexagon, weighted by its count divided by the highest cell count in view. Its radius is 1.25 projected cell widths clamped to 9–84 CSS pixels. Intensity is 2.25 times the smaller of 1 and (1.12 × projected width / radius)² to reduce saturation from overlapping small cells. Color indicates relative concentration. Smoothing can extend across shorelines or district edges. The tooltip gives the nearest occupied cell’s count. The blending does not estimate a count at the cursor.
* **3D columns** uses one narrow extrusion at each occupied cell center. All heights share a linear scale with zero at ground level. A cell with twice the count gets twice the height. The tallest uses the ground-distance equivalent of 24% of the map height, capped at 150 CSS pixels, at the map center before perspective. The two arrows rotate 30° per press. Tilt cycles between 45°, 58° and 30°. Reset returns to north and 45°. Other modes return to a flat north-up view. A tilted or rotated view can include a different set of points. The app checks projected screen coordinates before counting them.
* Both views adapt to filters, map extent and zoom. Use Density for fixed count bands or Compare for fixed inventory shares. Both new views stop at zoom 17.5. Select a 50 m cell to open individual Spaces. Occlusion, partial cells and perspective can obscure counts. The ranked list provides exact counts and approximate-coordinate totals in either view. CSV includes the underlying matching records. All statuses follow the selected filter, which defaults to Empty street records.
* **Compare → In view** keeps the same window and shows counts by borough, neighborhood or district alongside counts of spaces with open planting orders and conflicts. These two subsets overlap. The chart below groups by the year of the space record's UpdatedDate. Undated rows have their own count. No creation, inspection or work-order date is substituted. The current year may be partial. Select a space to see its history on the map.

**Compare → Empty share** compares fixed street inventories with city and borough references. Choose a geography, switch between Chart and Table, or export shares. See [method and examples](#fixed-benchmarks-and-districts).

Use Tab and Enter or Space for controls, arrow keys within select menus, and Escape to close details or filters. MapLibre supports keyboard zoom and pan. No hover is required for the numeric results. This is an independent record viewer. It cannot establish present vacancy, suitability or the absence of a planting plan.

See [release notes](RELEASE.md) and [verification](TESTING.md) for the change summary and measurements.


## Explore

The **Explore** link opens ten optional views. Map links preserve the chosen borough, neighborhood or district and any pinned roster year. The map URL retains a borough restriction within a district. Explore and profiles use whole areas within NYC. Unassigned areas open Explore at the city level. Zoom, free-text search and evidence filters stay in the original map tab. Explore URLs include the geography and analysis selections. Map links share geography only. Keep typed addresses and transient filters local.

* **District map** uses a 3 × 3 legend. Read horizontal bands for a demographic measure and vertical bands for fixed recorded-empty share. Low, middle and high refer to thirds within one legislative level. Choose a district or use the values table.
* **Scatterplot** links the same measures to selectable points. Use Inspect for overlapping points, or follow a profile link. These are geographic associations only.
* **Compare** shows one to four NYC district portions within one office. Add or remove columns, then share the URL. Each profile also links to Compare.
* **Activity** distinguishes dated planting records and completed tree-specific removals. Gaps in evidence and different reporting periods make a net-change calculation inappropriate.
* **Species** shows recorded living trees, Empty street spaces or both. Choose a species using the list or the five most frequent resolved labels. Counts and CSV cover the selected geography, even after zooming. CSV uses the species and layer settings at activation, even if you change them during download. Changing geography resets the species choice. Color ranks are local to the selection. Citywide results first use weighted 0.0025° cells with exact totals. Load records, zoom to 11.5, select the map or export to fetch the underlying positions. In the overview and for over 35,000 detailed marks below zoom 12.5, each occupied 5 px cell splits horizontally by record mix. Cell size does not encode quantity. Zoom in to see individual marks.
* **Street gaps** shows tree records per 100 m of selected constructed street segments. Search a centerline name or filter for low density. Tap the map for the nearest included segment or use the paginated records. Missing segments are unassessed.

* **Inspection** screens field inspection candidates by neighborhood count, canopy, heat vulnerability, evidence, inspection date and precision. Filters are independent choices. Check **Observed structure** for contrary dated evidence and same-day ties. Export the current matching set for verification. Invalid geography or conflicting selections disable export until corrected.
* **Data quality** keeps conflicts, old or missing inspections, approximate coordinates and retired or Do Not Plant records available in separate review queues.
* **Health** links canopy to reported emergency department visit rates across 59 community districts. Select a point, district or table row. Suppressed rates remain unknown.
* **Changes** shows the first dated baseline and a neighborhood CSV. Later verified snapshots enable comparisons by stable ID.

[Field methods and snapshot refresh](FIELD.md) explains denominators, matching, limitations, NYC Parks / University of Vermont / The Nature Conservancy canopy data and NYC Health sources. The initial map loads none of the four new datasets.

[Forest data and methods](FOREST.md) describes source dates, joins, species normalization, exclusions, uncertainty and regeneration. Existing public data and library credits apply. Explore is a secondary entry point at `/explore.html`. Keep the whole output directory together when hosting.

## District profiles

Open **District profile** from a map district, Compare, a ranking row or an officeholder. Each of the 157 areas has a permanent page, for example `/districts/council-50/`. Choose NYC or a whole borough for comparison. The bars use 0–100% and the thin markers show the reference. Toggle **90% margins** for available sampling uncertainty. Follow **Representative** to choose a term. Copy the URL to share the reference and margin choices. Year overrides survive navigation.

[District estimates](DEMOGRAPHICS.md) use the 2020–2024 American Community Survey, including modeled Council figures and four published county portions. These estimates are precomputed. The optional refresh command is `python3 scripts/population.py --fetch`. Keep the snapshot and the geographic definitions together. [Tree longevity audit](TREE-LIFE.md) explains why the data cannot establish average lifespan.

## Representative profiles

Choose **Rankings** or use a district link in Compare or below the district picker. These open in a separate tab so the original map keeps its view and filters. Search by name, borough, office or number. Each office ranks districts from most recorded-empty street spaces to fewest. Zero counts remain in the ranking. Ties share rank and skip positions (1, 1, 3). Tied rows display in district order. Other sorts use exact share, street inventory, displayed name or district number. Count ranks stay fixed while searching and sorting.

Every profile has a shareable static URL such as `/representatives/council-50/`. Profile figures always use the full NYC portion and fixed inventory, independent of the map window and filters. The district map link starts a new default selection. Counts vary with district size, coverage and geography. NYC Parks manages street trees. The comparisons do not establish responsibility for conditions.

**Auto**, **Dec 2026** and **2027** select the roster. Try `/representatives/house-7/?year=2027` for Claire Valdez. Pinning a year follows internal links back to the map. Auto switches state results at midnight Eastern January 1, 2027 and House results at noon Eastern January 3. The December 22 review remains visible for the Council. The 2027 option uses certified results and cannot confirm swearing-in or later changes.

Check [office sources, portrait terms and January verification steps](OFFICES.md) before publication. The new term uses the same planting-space inventory and ranks. No new packages or online roster lookups are needed.

## Run the ready-made ZIP

Extract the static ZIP. In the directory containing index.html run the following command, then open [the local app](http://127.0.0.1:4173/).

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Use HTTP because the browser fetches local files. Opening the HTML by double-clicking will fail. Use a current browser with WebGL 2 and DecompressionStream. MapLibre loads street tiles and labels from OpenFreeMap over the internet. The bundle includes simplified NYC outlines for initial display and style failures. Individual network failures may still leave gaps. When WebGL initialization fails, the list can still be used. Search and CSV export run locally. Map requests expose the viewed area and IP address to the tile service.

## Build from the source ZIP

Use the [Node.js 26.15.1 LTS](https://nodejs.org/en/blog/release/v26.15.1) build pinned in the root `.node-version` file. Select it with your local version manager or a matching Node installation before running npm. Node is used for tooling only. The production site is static. The verified Linux build used npm 11.21.3 and Python 3.12.16. TypeScript is pinned to 7.1.2, verified against the [official npm latest dist-tag](https://registry.npmjs.org/typescript/latest) on 2026-12-22. The baseline lockfile already used that version. No migration or new dependency was required. The compiler adds no runtime code. The included public/data is the verified snapshot. Full raw City downloads are unnecessary for a regular build.

```sh
node --version  # Expect v26.15.1
npm ci
npm run build
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

For development use `npm run dev`. For the test suite stop the local preview first. The tests start a temporary loopback-only server on local ports including 4173, 4196 and 4212. Use an installed Chromium by setting CHROMIUM to the executable path or install Playwright's compatible Chromium.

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
| [City Council](https://data.cityofnewyork.us/d/872g-cjhh) | 51 | 2026-11-02 | Quarterly |
| [State Assembly](https://data.cityofnewyork.us/d/5yfv-9hkp) | 65 | 2026-11-04 | Quarterly |
| [State Senate](https://data.cityofnewyork.us/d/afns-vxeu) | 28 | 2026-11-02 | Quarterly |
| [U.S. House](https://data.cityofnewyork.us/d/j3u5-usz2) | 13 | 2026-11-02 | Quarterly |

### Fixed benchmarks and districts

**Districts** opens a searchable picker for Council, Assembly, Senate or House. A district or neighborhood selection replaces the previous area selection, fits matching points and loads simplified outlines for that layer. Borough filtering remains independent. Open a record to see all four district numbers. The sidebar CSV includes those numbers and the coordinate source for each visible record.

**Compare → Empty share** uses a fixed inventory. Select any of six geographies. The chart shows each share, the NYC reference tick, counts and signed differences in percentage points. Table mode adds approximate counts. The adjacent CSV exports the fixed comparison with dates and unrounded percentages. Selecting a geography brings it to the top. Other rows sort by Empty count. Area names open the matching map. Only the borough filter clips neighborhoods and districts. The city and borough reference percentages stay fixed through zoom, status, site, evidence, precision, place and text changes. **In view** and the sidebar continue to use those filters.

The numerator counts unique, mapped records with PSSite = Street and PSStatus = Empty. The denominator adds identically scoped Populated records. [NYC's FY2027 climate budget, p. 46](https://www.nyc.gov/assets/omb/downloads/pdf/exec26/exec26-nyccbta.pdf#page=46) also uses literal Empty, excluding retirement and both DNP variants. The Atlas defines its denominator separately. This is a record-status share. It cannot establish physical vacancy, soil suitability, unmet demand or representative responsibility. A closed order alone cannot establish a changed space status. Keep conflicts in the recorded status, including 27,215 Empty street records with a conflicting tree point.

| Street status | Raw | Ambiguous parent ID | Off land after fallback | Included | Approximate |
|---|---:|---:|---:|---:|---:|
| Empty | 136,027 | 1 | 33 | 135,993 | 52,489 |
| Populated | 773,072 | 11 | 715 | 772,346 | 320,452 |
| Total | 909,099 | 12 | 748 | 908,339 | 372,941 |

Every source row was counted and checked against the snapshot hash. Exclude an ambiguous normalized GlobalID across the full file. Require a unique object ID and parseable geometry, then apply the same NYC land test and address fallback to both statuses. Both had zero malformed geometries. Exclude all other sites, missing site types, retired records and both DNP statuses. The UI keeps DNP and retired records separately available outside the benchmark. Populated locations are used for offline totals only. The map index of 164,051 spaces is a separate inventory.

NYC is 135,993 / 908,339 = 14.97%. Compute shares from summed counts. For an area spanning boroughs, weight each borough's citywide inventory share of Empty by that area's comparable count within the borough. A clipped portion uses the single full borough as reference. Percentages and percentage-point differences are rounded independently. Small areas can have extreme values. Zero denominators display a dash.

| Example | Empty | Comparable | Share |
|---|---:|---:|---:|
| Council 6 | 806 | 8,216 | 9.81% |
| Council 50 | 5,440 | 44,007 | 12.36% |
| Council 50 within Brooklyn | 214 | 1,640 | 13.05% |
| Council 50 within Staten Island | 5,226 | 42,367 | 12.34% |
| Upper West Side (Central) | 428 | 4,968 | 8.62% |
| Lower East Side | 371 | 2,102 | 17.65% |
| Williamsburg | 858 | 5,069 | 16.93% |

The four 26c DCP layers use coundist, assembly_district, st_sen_dist and cong_dist in that order. Their CRS84 GeoJSON is longitude then latitude. Offline tests against full polygons use the same six-decimal coordinates as the published index. All 164,051 mapped records have unique assignments for all four layers. Across 908,339 comparable records, each district layer and the NTA layer have one unassigned Populated record and no ambiguous hits. It stays in city, borough and Unassigned totals. The official district boundaries cover only NYC portions. Three Council, two Assembly, nine Senate and five House districts have records in multiple boroughs. Approximate locations may cross boundaries, especially in small areas.

The last four fields in each index row are Council, Assembly, Senate and House numbers, with zero reserved for unassigned. The manifest stores benchmark partitions for borough, NTA and those four layers. Each entry contains borough, Empty, comparable, approximate and approximate Empty. Only display shapes are simplified. See scripts/districts.py for the aggregation and scripts/check_geography.py for the independent spatial check.


### Neighborhoods

Use **Neighborhoods** to search by name, shorthand or code. The borough filter narrows the choices. Arrow Down moves into the list. Enter selects a result and Escape closes the picker. The × clears just the neighborhood filter. A different borough clears an incompatible area. **W 82nd St** is a map shortcut. **All NYC** changes the map extent while keeping filters.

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

The enrichment step runs in scripts/ingest.py before the staged data replaces the previous snapshot. It validates the CRS, coordinate bounds, polygon validity, official area codes and counts. Index fields 11 and 12 (zero-based) are geographic borough and area ordinal. The manifest maps ordinal to official code and records totals in the order all, approximate, default, approximate default. The separate 98,554-byte outlines file loads on demand. Simplification at 0.00009 degrees and rounding to six decimals affect display only. The browser never performs a point-in-polygon join.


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

1. In the activated Python environment with curl available, run `python3 scripts/fetch.py` from the repository root. This downloads full public v3 CSV exports, independent row counts, metadata, land, NTA and district GeoJSON to ignored raw/. Allow several GB of disk and memory. The job checks update stamps around each future download. NYC can update between datasets.
2. Run `python3 scripts/ingest.py`. Header-based parsing, strict day parsing, source row-count checks, parent uniqueness rules and a staging directory guard the rebuild. Keep the last good snapshot in version control. Resolve source changes before accepting a failed or anomalous refresh.
3. Rebuild the [forest assets](FOREST.md) and complete the [field and inventory refresh](FIELD.md#refresh). Keep private snapshots outside the project. Run `python3 scripts/check_geography.py`, `npm run build` and `npm test`. Compare source dates, borough counts, fallback rates and join distributions to the previous manifest. Review the Upper West Side examples, especially after City revisions. Update the snapshot table before distribution.
4. For later automation, use a manually approved or fortnightly GitHub Actions job with read-only contents permission. Run those same commands on a sufficiently sized runner, check available free minutes, and keep candidate builds as short-lived artifacts for review. The project includes no workflow, credentials or deployment.
5. If authorized later, create a Cloudflare Pages project from the source repository, set the build command to `npm run build` and output directory to `dist`. Keep `.node-version` in the project root. The [Pages build image](https://developers.cloudflare.com/pages/configuration/build-image/) supports this file to select Node. Avoid a conflicting `NODE_VERSION` override. Check the resolved version in the build log and use Python 3.12 for validation. Alternatively upload the tested dist folder with Pages Direct Upload. Check visibility before any upload and verify MIME types for .mjs, .bin downloads, root navigation, map tiles and attribution on the actual host. Only dist belongs on the host. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) are 20,000 files on Free and 25 MiB per asset. A private source repository does not restrict access to the resulting site.

### Architecture

The browser uses HTML, CSS, native DOM APIs and plain TypeScript 7.1.2. Vite 8.4.5 bundles the sole runtime package, MapLibre GL JS 6.23.1. Its native WebGL heatmap and fill-extrusion layers reuse the Density grid. OpenFreeMap Positron supplies optional map tiles. The remaining development packages are Playwright Core 1.66.1, axe-core 4.14.1 and @types/node 26.6.12. The lockfile pins installed versions. This release used Node 26.15.1, npm 11.21.3 and Python 3.12.16. Python uses the standard library for validation, with Shapely 2.1.2 and NumPy 2.5.5 for spatial work. No additional packages were needed for v5.

Native controls, a list, and a lightweight canvas layer over the map handle filtering, clustering and inspection. The index is five borough-partitioned gzip JSON arrays (3,322,957 bytes combined), loaded once. Details use 268 gzip JSON files partitioned by 0.02-degree cells, fetched on demand. The .bin extension prevents accidental gzip content-encoding assumptions. The browser decompresses these bytes itself. Normal static hosting is sufficient, with no backend, server-side worker, paid API or object store. The MapLibre browser worker is bundled separately. The large JS bundle triggers a Vite advisory and is within the hosting limit.

### Attribution and reuse

The directory uses the [separately credited office and portrait sources](OFFICES.md). NYC Open Data provides the geographic and planting records. Its [FAQ](https://www.nyc.gov/opendata/get-started/FAQs) states that use is unrestricted. The dataset metadata did not supply a separate named license. Preserve agency credit and dates, and do not imply City endorsement. [MapLibre GL JS](https://maplibre.org/) is BSD-3-Clause, with the license included in public/. The [OpenFreeMap](https://openfreemap.org/quick_start/) Positron style uses OpenMapTiles and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Keep the map attribution control, [dependency notices](public/Map-notices.txt) and credits. OpenFreeMap can see a visitor’s IP and requested region. Repeated tile failures restore local borough outlines. Retry reconnects to the tile service. No street tiles are redistributed. No open-source license is granted for the original application code. Third-party notices and data terms remain applicable.

