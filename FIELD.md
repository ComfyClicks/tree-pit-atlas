# Field review and environmental context

Private release v11.1 · Inputs checked December 22, 2026. Start at **Explore**. The blue group opens four optional views. Each has a URL, an accessible table or list and a CSV. The map and CSV cover all matches in the selected geography even when zoomed in. Use **Fit area** to return. The underlying [street inventory](README.md#data-and-scope) and [living-tree definition](FOREST.md) are unchanged.

## Inspection candidates

Use this as a list for **field inspection only**. It cannot establish that a bed exists, is physically vacant or suitable, or has no plan. No official score, weights or personal targeting are involved.

* Use mapped street spaces with literal Empty status and no linked Full tree, stump, uprooted stump or shaft. Always exclude Retired and Do Not Plant. Conflict records remain reviewable in Data quality.
* Defaults require source geometry, the latest dated Closed inspection on or after January 1, 2022 and no linked open work or planting evidence. Open includes Pending and In Process. Planting evidence includes a dated planting on a Tree Point or a non-canceled planting order with an actual finish date. InspectionDate is used across inspection types. ClosedDate, created and edited dates never substitute. This is a review cutoff, with no inference about when the bed became empty.
* Apply the neighborhood criteria together. Defaults require ≥500 Empty street records across the entire 2020 NTA, ≤20% land with canopy and a Heat Vulnerability Index (HVI) of at least 4 out of 5. HVI already includes green space. Treat these as overlapping context, never independent corroboration or a measurement at a point. Unknown values pass only unrestricted criteria. The area count precedes the other filters and any district clipping.
* 7,866 records meet the default record-level criteria. Applying all three area criteria leaves **2,087** records in **34** NTAs. The initial thresholds are adjustable examples. CSV includes public space OBJECTID, coordinates, precision, flags, dates, area context, selection criteria and limitations. Use the numbered record to reconcile with NYC Parks. An approximate address point can be shared or fall across an area boundary.

### Conflicting observations

The [Parks inspection fields](https://data.cityofnewyork.us/api/views/4pt5-3vv4) describe a past visit. All Closed observations tied on the latest eligible InspectionDate appear together in details and CSV, including inspection ID, type, structure and condition. The default 2,087 contain 195 distinct spaces with a recorded structure (Full, Shaft, uprooted shaft or Stump). Of these, 43 show Full with Excellent, Good, Fair, Poor or Critical condition. Across the selection, 33 spaces have ties. There are 2,086 unique coordinate pairs. Plan repeat visits by ID and check location precision. A later condition change or data lag can explain a discrepancy. No flag does not confirm absence. These filters do not change the separate living Tree Point rule.

## Data quality

Space status was updated October 22, 2026. Tree Points, inspections and orders were updated December 10, 2026. These are independent datasets. The gaps between their dates, updates and field visits matter. All counts below concern street records in the linked Atlas index.

| Review queue | Spaces |
| --- | ---: |
| Empty with a recorded living tree | 26,435 |
| Empty with any tree-structure conflict | 27,215 |
| Empty with approximate coordinates | 52,489 |
| Empty with latest dated closed inspection before 2022 | 53,167 |
| Empty without a usable dated closed inspection | 17,621 |
| Literal Empty | 135,993 |
| Retired or DNP, separate from Empty | 5,704 |

Queues overlap. There are 26,438 distinct linked living tree records in the first queue. The edited date beside a tree ID is not the observation date. A Full tree with an unknown or dead condition can flag a structure conflict without qualifying as living. An absent qualifying link cannot establish death or removal. Old and missing inspection dates are separate. Only valid dates from 1900 through the inspection snapshot qualify. See [NYC Parks datasets and exact source dates](README.md#data-and-scope). No additional person or contact data is used.

## Environmental data

[NYC Parks, University of Vermont and The Nature Conservancy](https://www.arcgis.com/home/item.html?id=33f084d23bb540259f53e6c25d2cd4e7) produced the [canopy study](https://storymaps.arcgis.com/stories/edd13e284fa145a19c7293feb6da8d33). LiDAR coverage spans 2017–2021. The [NTA layer](https://services3.arcgis.com/xJHn8F2NTtwCMFtX/ArcGIS/rest/services/StoryMapCanopy2021/FeatureServer/1) and [community district layer](https://services3.arcgis.com/xJHn8F2NTtwCMFtX/ArcGIS/rest/services/StoryMapCanopy2021/FeatureServer/2) have dataLastEditDate of June 18 and June 23, 2026 UTC respectively. Use CanCov after checking canopy acres divided by reported district or NTA acres to within 0.1 percentage point. Preserve the three-party credit. The item references [NYC terms](https://www.nyc.gov/home/terms-of-use.page). Atlas includes derived factual data, excluding Parks geometry, imagery, branding and story content.

[NYC Health EHDP](https://github.com/nychealth/EHDP-data/tree/production) supplies indicator values and geography. The production branch observed on retrieval pointed to 19d060f979f099c8663b950b44b70ac29fe50394. The checksums in [context.json](public/field/context.json) identify the actual downloads. [Data](https://github.com/nychealth/EHDP-data/tree/production/indicators/data), [period and measure definitions](https://github.com/nychealth/EHDP-data/tree/production/indicators/metadata) and [geography](https://github.com/nychealth/EHDP-data/tree/production/geography) are adapted under the included [Apache 2.0 license](public/field/Health-LICENSE.txt). Changes include selecting rows, combining facts by code and converting generalized Health district polygons to screen coordinates. This license applies to that source. No project license has been added.

* HVI uses 2411, measure 1288, period 298 (2023). DCP nta2020, Parks NTA_ID and Health NTACode are unique. Health GEOCODE links to the indicator. All 262 NTA codes have canopy and 197 have a usable HVI. Leave the other 65 unknown. No name matching, area disaggregation or assignment of a consolidated score to neighboring areas.
* Compare outlines offline after decoding the Health TopoJSON arcs. Require intersection divided by the larger polygon area ≥95% as a concordance check in longitude/latitude, never a weight. All 197 scored areas pass all three pairwise checks, minimum 96.03%. Outlines differ in generalization. No values were apportioned using polygon area.
* Health uses only the 59 unique community district codes shared by Health GEOCODE and Parks CBD, excluding 12 other Parks units. Minimum agreement 97.23%. It is independent of the legislative and neighborhood filters. Choose a point, map shape, table row or district selector. Exact values are available even where marks coincide.
* Heat stress uses 2443, measure 1405, period 312 (2018–2022). Average annual May–September age-adjusted ED visits per 100,000 residents. Districts 101 and 105 are suppressed and omitted from the plot. Preserve their status in the selector, map, table and CSV. Asthma uses 2379, measure 1196, period 298 (2023), ED visits per 10,000 children aged 5–17. All 59 report. These measures use different populations and periods. They count visits. Descriptive geography cannot establish a cause, an individual's risk or an official's responsibility.

## Dated inventory comparisons

The only comparable inventory is the baseline. Re-downloaded space and tree exports matched the original digests. Version numbers and same-day re-exports do not provide a second observation. The initial tracker shows 135,993 Empty and 772,346 Populated spaces and 707,303 linked living trees. One Populated space and one living record are unassigned to an NTA. Counts include these records. Living records overlap both space statuses.

The separate private archive holds compact, sorted 16-byte GlobalIDs, a one-byte status and a two-byte NTA index. For each source ID, distinguish outside scope, inside scope (Empty or living, or Populated) and ambiguous. Repeated ambiguous IDs never yield a status change. Six ambiguous space IDs and zero ambiguous tree IDs occur in this baseline. The archive holds 1,130,936 space keys and 1,128,647 tree keys, including records outside the comparable set. It is excluded from the public build and repository. Preserve the archive and verify its SHA-256 against [changes.json](public/field/changes.json) before reuse.

Compare identical GlobalIDs only within the same source. Separate brand-new or absent keys from retained keys entering or leaving scope, changes in NTA assignment and unresolved IDs. Count an Empty ↔ Populated change only for retained comparable spaces assigned to the same area. A moved ID contributes to the origin and destination move columns. A tree ID leaving the living group can reflect a condition change, a changed join or a corrected space. An absent ID does not prove physical removal. The two-period view and CSV include transition counts and both inventories. The city table includes every NTA and an unassigned row.

## Refresh

No refresh runs in the browser. Work in a clean staging checkout using the same Python environment as the [inventory pipeline](README.md). Do not disable Python assertions. After running fetch, ingest and the forest rebuild, use these commands. Keep the previous private archive outside the project.

```sh
python3 scripts/context.py --fetch
python3 scripts/review.py
python3 scripts/track.py ../new.zip --create --previous ../previous.zip --previous-sha256 "$PREVIOUS_SHA256"
npm run build
OFFLINE=1 npm test
```

Before running, set PREVIOUS_SHA256 from the separately retained, trusted previous checksum list. For first capture only, omit both previous options. Check the prior and new archive keys, valid statuses, neighborhood indexes and aggregate totals. Only the exact archived v11 baseline qualifies for the legacy cutoff exception. Source dates for inspections, orders and Tree Points must agree. Rebuild the full forest with that cutoff, check year labels and review any change in source cadence.

Keep `raw/4pt5-3vv4.full` and its `.json` metadata for review.py. The v11.1 same-day re-export has a separate digest in public/field/review.json. Before adding condition or structure the importer checks the source date, row count and all 144,682 matched latest observations against the existing histories by inspection ID, inspection and space GUIDs, type, status and date. This is a check of matched facts only. A fresh export with a different source date requires coordinated re-ingestion.  The create operation refuses to overwrite an archive. Omit `--create` to recheck an existing archive and rebuild its public summary. Omit `--fetch` to regenerate context from cached raw/field downloads. The Atlas uses the original space and tree digests. The forest pipeline allowed same-day re-exports of orders and inspections. Both digests are retained. Require all four forestry inputs to advance in date and change digest, both geography digests to match, and identical code ordering and scope rules. Reprocess both releases against common boundaries if needed. Review flags and joins, source periods, rights, hard-coded date labels and release-specific test expectations before accepting a refresh. Never relabel existing data to pass a gate.

Keep dated archives privately with their digests. Retain just the current and prior aggregates and differences in the static release, and archive older aggregates off-site with their matching snapshots. At this baseline size a monthly pair of inventories adds about 39 MB per capture. Use a manual cadence appropriate to actual source changes. Static files handle this workload without a database or a standing service. Reconsider indexed storage for live collaborative edits or arbitrary multi-year record searches.
