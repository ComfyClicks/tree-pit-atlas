# Forest data · December 22, 2026

Run the existing scripts/fetch.py and the standard inventory pipeline first. With all exports present, run `python3 scripts/forest.py` from the root. Run `python3 -m unittest discover -s tests -p test_forest.py`. Source dates and the spatial layer hashes must match the manifest. The summary contains export SHA-256s. NYC exports can differ in byte order or content between downloads even at equal metadata dates. Recheck row counts and all differences when refreshing, especially work orders, inspections and centerlines. The checked-in public/forest files suffice for normal builds. No browser-time joins to external services.

## What is mapped

NYC Parks via NYC Open Data [spaces](https://data.cityofnewyork.us/d/82zj-84is) October 22 and [Tree Points](https://data.cityofnewyork.us/d/hn5i-inap) December 10, 2026. Apply the same unique parent, Street, Empty or Populated, valid geometry and in-borough fallback rules as the benchmark. Join Tree Points.PlantingSpaceGlobalID → unique space.GlobalID. Each tree has a distinct GlobalID and OBJECTID. Use the parent coordinates so the same tree and space have consistent geography, including approximate locations. Never infer living status from Populated.

* 912,453 linked Tree Points of 1,128,647. Exclude 193,459 non-Full, 8,306 Dead, 3,360 Unknown and 25 with a qualifying completed removal on or after planting or without a planting date. The retained 707,303 Full trees have Excellent, Good, Fair, Poor or Critical condition. These are recorded health indicators, subject to stale or contradictory observations. 295,209 use approximate space coordinates. One falls outside each district layer.
* 707,299 distinct spaces have those trees. Four have more than one. 26,435 are also marked Empty (26,438 living records). Both layers keep conflicting evidence separate. The citywide Empty share always uses 135,993 / 908,339, independent of these counts.
* Normalize case, hybrid markers and whitespace, retaining the first genus and specific epithet and pooling varieties and cultivars. Display the most frequent source common name alongside the scientific label. No taxonomic synonym authority. Richness counts 285 distinct resolved labels citywide. 29,541 trees have no usable species-level label, including genus-only records. Richness depends on area, effort and number of records. It cannot establish biological diversity independently.
* Each gzip borough shard holds 26-byte little-endian records. Longitude and latitude in signed millionths, space and tree OBJECTIDs as unsigned 32-bit values, species and NTA as unsigned 16-bit indices, then four district bytes (Council, Assembly, Senate, House), flags (1 approximate, 2 Empty, 4 living link) and condition. Zero tree ID marks the separate Empty layer. Sorting or merging counts never treats tree IDs as space IDs.

## Streets

[NYC Street Centerline](https://data.cityofnewyork.us/d/inkn-q76z) December 20, 2026. Its Centerline.pdf dictionary identifies STATUS 2 constructed and RW_TYPE 1 street. Use only those, excluding NONPED values, highway-like names, blank or repeated borough + PHYSICALID keys, borough mismatches and multipart lines. Measure actual polyline length with local longitude scaling by cosine latitude and 111,050 m per latitude degree. Keep 60–450 m segments with at least four mapped eligible spaces, at least two non-fallback points, every such point within 38 m, and one consistent set of NTA and district IDs among the linked spaces. Both sides count. Assign geography from those spaces. A segment may cross a boundary.

The resulting 26,101 segments are a deliberately restricted sample. Density is unique linked living tree records per 100 m of centerline. Approximate locations count by segment key, reported separately. Low counts do not establish physical absence, continuous canopy, planting suitability or completeness. Unshown segments have no estimate.

## Activity

Tree Points.PlantedDate in 2015 through December 10, 2026 supplies 126,327 planting observations across all structures within the linked street inventory, including retired trees. [Work orders](https://data.cityofnewyork.us/d/bdjm-n7q4) and [inspections](https://data.cityofnewyork.us/d/4pt5-3vv4) both dated December 10, 2026 supply 3,089 dated removals. Use the same direct and inspection-mediated unique IDs, closed, uncancelled, actual-finish and type rules as TREE-LIFE.md. Reject multiple qualifying removals for one ID and dates at or before a known planting. No site-only matching, inference from record creation, replacement planting or counting the same planting twice through a work order. Counts are conditioned on current links and source reporting. Absent dates mean missing evidence. Series use independent scales. No population change, survival or longitudinal causal inference.

## District views

Divide the NYC-only ACS estimates in DEMOGRAPHICS.md by the DCP 26c district shape_area in square US survey feet converted to km². Each layer reconciles to 782.466 km² of mapped area. This denominator is clipped DCP area, distinct from Census land-only area. Geography aligns by district and NYC portion. ACS 2020–24 and the 2026 tree files describe different periods. Compare one office at a time, unchanged by map extent. Each axis uses its sorted values at ceil(n/3) and ceil(2n/3), inclusive lower classes with ties kept together. Boundaries use unrounded values, displayed thresholds are rounded. Associations do not establish cause or describe individual residents.

NYC Open Data attribution, Census citations and reuse notes in README.md and DEMOGRAPHICS.md apply throughout. No new photos or other external assets are distributed.

## Citywide Species overview · v11.1

The forest rebuild also runs scripts/overview.py. Regenerate the overview alone from the five existing forest partitions with `python3 scripts/overview.py`. Every six-byte little-endian entry stores byte-sized longitude and latitude cell indexes from −74.28°, 40.48°, a 16-bit taxon and flag key including layer, and an unsigned 16-bit count. The 0.0025° grid is a display approximation. Weight each entry by count and use original positions for records and CSV. Overflow fails the build step rather than wrapping. scripts/validate.py independently regenerates the packed entries from all records for byte comparison.

Only the citywide view starts with this file. The five detail partitions still load for exact records or citywide exports. Allow for the download when testing at low bandwidth. An overview mark is unsuitable for field navigation.
