# Tree Pit Atlas v10 · Navigation and visual polish

Private review · December 22, 2026 · based on v9 5ae7a9d

**Map** now separates the visible count from the evidence legend and gives the offline notice room beside attribution. **Explore** and **Rankings** sit together. District, neighborhood and borough links reopen the corresponding geography. A borough restriction on a cross-borough district survives a map reload. Profiles and district comparisons use the full NYC portion. Street searches, camera settings and evidence filters remain local to the map tab.

**Explore** shows the selected values and their horizontal and vertical bands, highlights the matching legend cell, and offers a keyboard shortcut past the graphic. The species list compares counts with the most frequent resolved label in the area. A failed data request offers Retry. Removing a comparison’s first column now redirects area links to the next district.

**Profiles** share navigation, responsive actions and clearer term labels. District profile URLs preserve the comparison reference and margin choice. The 2027 switch continues to distinguish results from confirmed seating.

## Performance

Local Chromium with software WebGL, blocked external tiles and unthrottled HTTP. These are page-readiness and interaction samples. Physical mobile devices, live basemap availability and CDN performance remain untested. The source includes raw samples and repeat commands.

| Median ms · v9 → v10 | 1440 × 900 | 390 × 844 |
|---|---:|---:|
| Main map | 816 → 633 | 644 → 1074 |
| Main filter | 164 → 130 | 161 → 125 |
| 3D columns | 518 → 417 | 250 → 533 |
| District patterns | 169 → 209 | 202 → 171 |
| Scatterplot | 84 → 83 | 105 → 201 |
| Compare districts | 92 → 95 | 89 → 87 |
| Activity | 187 → 127 | 97 → 97 |
| Street gaps | 696 → 613 | 922 → 552 |
| Species, citywide | 946 → 797 | 877 → 656 |
| Species, Council 6 | 412 → 284 | 493 → 229 |
| Species, both layers | 102 → 103 | 106 → 70 |

The main suite kept five fresh contexts after warmup and Explore kept three runs. Some later mobile timings were slower, especially map loading and 3D. A second mobile check alternated build order over eight pairs after warmup. Medians were 653 → 657.5 ms for the map, 125.5 → 130.5 ms for its filter and 83.5 → 102 ms for the scatterplot. Host scheduling and software rendering vary substantially. The bundle reduction is repeatable. The timings do not establish a general speedup.

| Local bytes · sample route | v9 | v10 |
|---|---:|---:|
| Main map | 5,221,414 | 5,223,001 |
| Council map | 310,529 | 195,553 |
| Scatter or comparison | 227,188 | 112,212 |
| Activity | 266,574 | 143,588 |
| Species · Council 6 | 2,924,120 | 2,801,285 |
| District · Council 50 | 48,692 | 51,207 |

Bytes sum Resource Timing transfer sizes at the tested state, including local headers, without CDN compression. Explore JavaScript fell from 143,610 to 17,695 bytes. Only the three district views load ACS data, one 1,852–9,297 byte file per office. Species reuses its screen grid, and ranking filters avoid rebuilding unchanged row order.

## Hosting decision

Keep the static architecture. This read-only snapshot already serves fixed comparisons and profiles without network queries to a database. The five optional tree shards total about 10 MB. Narrowing the area can skip unrelated boroughs. On slow connections, test smaller spatial partitions before introducing infrastructure. A database and query service would add maintenance and would still need to deliver citywide map data. Revisit for server-side editing, live updates or demonstrated data-transfer bottlenecks.

Output changed from 776 files and 47,472,049 bytes to 780 and 47,442,652 bytes. Largest file 3,802,953 bytes. Both limits fit Cloudflare Pages free hosting (20,000 files, 25 MiB per file). No added dependencies. Node 26.15.1, TypeScript 7.1.2, Vite 8.4.5 and MapLibre GL JS 6.23.1. The existing large MapLibre chunk warning remains.

## Verification and limits

The release passed type checks, 13 Python tests, record and benchmark reconciliation, five main views, all six Explore views and the directory and profile suites. All 157 districts’ six compact ACS series and margins were checked against the full source. The five boroughs’ data, forest assets and portraits match v9 byte for byte. The comparison of six exported CSV files used Council 6 and 50 for Compare and Council 6 for area-specific views. All six matched v9 exactly. Touch emulation checked district selection, species, comparison and a 214-record Brooklyn portion of Council 50. Width checks spanned 320–1440 pixels. Automated axe checks found no violations in 89 scanned states. Manual screen-reader and other browser engine testing remain open.

The underlying dates remain unchanged. NYC Parks street spaces use October 22, 2026, forestry records December 10, and Street Centerline December 20. ACS estimates cover 2020–24, including modeled Council results. The 135,993 recorded Empty street spaces are part of 908,339 comparable records. A conflicting linked tree can coexist with an Empty status. Neither vacancy, plantability, absence of a plan nor an official’s responsibility follows from a record.

Before publication, recheck officeholders, terms and contacts, particularly around January 1 and January 3. Preserve the existing data and individual portrait notices. See OFFICES.md, FOREST.md and DEMOGRAPHICS.md in the source. The Claire Valdez preview uses the Metropolitan Transportation Authority’s [Commons thumbnail](https://commons.wikimedia.org/wiki/File:Queens_Bus_Network_Redesign_Claire_Valdez_(cropped).jpg), displayed to fit under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). No new third-party assets, licensing choice, active workflow or hosted infrastructure.
