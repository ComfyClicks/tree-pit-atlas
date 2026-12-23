# Tree Pit Atlas v11.2 · Species downloads and navigation

December 23, 2026 · Local update based on v11.1. A pending CSV keeps the species and layers chosen when you requested it. The visible map can change independently. A failed transfer creates no file. Retry with Load records, then choose CSV again.

Changing geography clears the previous species selection. For example, going from citywide Yoshino cherry to Council 6 via District map opens all 7,106 linked living records for that district. Explicit invalid links still stop. Legacy Health links with legislative IDs now preserve district context when opening Data quality. The citywide denominator in Definitions comes from the same inventory as its numerator. No data, dependency or hosting change.

## Previous v11.1 · Field evidence and export checks

December 23, 2026 · Local release candidate based on v11 c41595f. Open Map → Explore.

* **Inspection and Data quality** check geography, filter choices and conflicting links before enabling downloads. Invalid links require a deliberate reset. CSV includes the selected geographic name and code. Changes now carries the chosen neighborhood to Map and other analyses.
* **Inspection** retains all 2,087 default candidates. The latest dated Closed inspections record a structure at 195 of these spaces, including 43 Full observations with a living condition. There are 33 same-day ties and 2,086 distinct coordinate pairs. Review the dated observations and repeat points before visiting. None establish present occupancy, vacancy, suitability or plans.
* **Species** starts with a weighted citywide grid. Exact counts cover 707,303 qualifying tree records and 135,993 Empty spaces. Zoom, click, load records or export for original positions. Source accuracy still varies.
* **Map and Explore** restore local outlines after sustained street tile errors and offer Retry. Both link to updated credits for the renderer and 18 embedded dependencies, including TinyQueue and Potpack. Retain both notice files. Health adds a keyboard shortcut past plotted points.
* **Refresh** checks the previous archive digest, source dates, event cutoff, status ranges and totals. Street spaces are dated October 22, 2026, other forestry records December 10. There is still one baseline and no observed change series. Geographic associations are descriptive. No new roster, service or dependency.

## Local verification

One clean build produced 795 files, 49,818,324 bytes total, maximum 3,802,953 bytes. Strict TypeScript checks, 19 Python tests, view checks, browser regression tests and 101 axe scans passed. Tested Chromium with software WebGL. This does not establish WCAG conformance or physical-device performance.

In two cold simulated mobile runs, citywide Species reached the overview in 5.02–6.44 seconds versus 24.84–26.52 seconds for v11 detail. Initial transfers fell from 10.54 to 1.17 MB. Full export still downloads the original data. Inspection rose from 4.51 to 5.23 MB with added evidence and took 14.28–14.38 seconds versus 12.52–14.26 seconds. Home took 9.49–10.80 seconds versus 9.45–10.18 seconds. Long tasks remain. See TESTING.md for conditions, FIELD.md for evidence and FOREST.md for the grid.

Before a public release, verify the intended host, security headers, attribution, applicable rights and January roster transitions. Keep the previous static release and private baseline. No official affiliation or endorsement.

## Local use

Extract the static ZIP to a new directory. Run `python3 -m http.server 4173 --bind 127.0.0.1` inside it, then open http://127.0.0.1:4173/. For source, use the pinned Node version, `npm ci` and `npm run build`. The source ZIP excludes Git history. Clone the verified private bundle for the full history including the four explicitly reconstructed early snapshots. No deployment or public repository operation was performed.
