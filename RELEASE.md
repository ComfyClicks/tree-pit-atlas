# Tree Pit Atlas v8 · District profiles

December 22, 2026 · private build · no deployment

Open **Representatives → District profile** beside any ranked entry or choose a district on the map. Try `/districts/council-50/` and `/districts/house-3/?year=2027`. Office changes leave the district estimates, inventory and ranking intact.

* 157 new independent pages. Compare the district with NYC or a whole overlapping borough. Read the numbers in tables, toggle available 90% margins and return to the map or term-specific representative.
* [2020–2024 ACS](https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/). Population, median age and bands, educational attainment at age 25+, mutually exclusive race/ethnicity, household income mean, median and bands in 2024 dollars, poverty, occupancy and tenure. The median avoids guessing ages above 85. Education uses qualification thresholds.
* 102 whole districts and four published county portions. NY-3 includes 184,209 ±4,249 people in Queens. The 51 Council estimates use 2020 population and housing weights for 470 split block groups. They have additional unquantified modeling uncertainty. Every layer reconciles to 8,483,844 residents and 3,334,088 households. No demographic claim about individual people or causes.
* Council 50 has about 171,700 residents. Its October 22, 2026 inventory remains 5,440 marked Empty out of 44,007 comparable street records, rank 3 of 51. The 12.36% share and 14.97% city benchmark describe records only.
* No average tree lifespan is shown. Only 344 dated planting-to-removal pairs met the audit criteria. Of 43,272 trees planted in 2015–20 with recorded dates, 19,030 had only positive follow-up, 1,875 only early loss signals, 125 conflicting evidence and 22,242 unknown outcomes. See TREE-LIFE.md and DEMOGRAPHICS.md in the source.

## Verification

Node 26.15.1, TypeScript 7.1.2, Vite 8.4.5 and MapLibre GL JS 6.23.1. No new packages or services. Pre-rendered district pages use 938 bytes of shared browser JS and no city index, runtime Census or map requests. Static output grew from 602 files / 32,635,578 bytes to 761 / 36,351,833. Largest file unchanged at 1,171,640 bytes. Pages limits are 20,000 and 25 MiB each.

Build, type checks, all 11 Python tests, all 157 paired routes, inventory/rank parity, view math, five modes, CSV, both office transitions and browser regression passed. Chromium on loopback with reduced motion, keyboard navigation, simulated 320–1400 px viewports and remote tiles blocked. 23 map and 44 directory/profile axe scans found no violations under the tested rules. Five fresh contexts per URL gave median local navigation durations of 56 ms each for Council 50 and NY-3 district pages, 56 ms for the Council 50 representative and 290 ms for the directory. These are local checks. Real network, physical devices, assistive technology and hosting remain unverified. Vite's existing large MapLibre chunk advisory remains.

The source includes the same portrait credits and public-data notices. Official data, memberships and seating need review before publication, especially around January transitions. No new workflows, secrets or license selection. The full private bundle preserves the eight prior commits including four explicitly reconstructed snapshots.
