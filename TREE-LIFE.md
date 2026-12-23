# Can these records tell us how long NYC trees live?

**Withhold lifespan and district survival rates.** The sources can identify some individual removals and subsequent inspections. They cannot reliably follow a representative planting cohort through death. Tree age, time to a work order and lifespan are different quantities. Removals include management decisions and storms.

## Same-tree linkage audit

NYC Parks via NYC Open Data, December 10, 2026. This exploratory audit covers all available [Tree Points](https://data.cityofnewyork.us/d/hn5i-inap), [Work Orders](https://data.cityofnewyork.us/d/bdjm-n7q4) and [Inspections](https://data.cityofnewyork.us/d/4pt5-3vv4), including parks. It does not replace the map snapshot. The raw exports' dates and row counts agree with that snapshot. The work order and inspection files have different byte digests. No row-for-row identity is assumed.

* Of 1,128,647 unique tree points, only 140,295 have any PlantedDate, including implausible years. A site may serve successive trees. Never match on planting space, address or proximity and never substitute creation, closure or inspection for planting.
* For work orders use Closed, ActualFinishDate through December 10, no CancelDate or CancelReason, unique GlobalID. Include Tree Removal and Tree Removal for Tree Planting, and the three Tree Plant- types (Street Tree, Street Tree Block, Park Tree). Exclude stump work. Of 97,680 closed removal orders, 4,161 had an actual finish, 4,146 qualified and 4,145 linked. Of 113,928 closed planting orders, 2,967 had an actual finish, 2,924 qualified and 353 linked.
* Test direct TreePointGlobalID → Tree Points.GlobalID and indirect InspectionGlobalID → Inspections.GlobalID → Inspections.TreePointGlobalID → Tree Points.GlobalID. Reject disagreements. All qualifying links came through inspections. Just one tree ID linked both types. Of linked removals, 346 had a tree planting date. Only 344 tree IDs had one qualifying removal after a recorded planting from 2015 onward. Just six linked removals finished before 2025. A median across these few selected early removals would exaggerate short lifetimes.
* Independently join closed inspections to tree IDs for 43,272 planting dates in complete calendar years 2015–20. A positive follow-up requires a Full tree with Excellent, Good, Fair or Poor condition observed on or after the fifth anniversary by the cutoff. A loss signal requires a Dead or stump inspection after planting through that anniversary, or a qualifying single removal in that interval. February 29 anniversaries use February 28. InspectionDate dates an observation only.

| Evidence by tree ID | Trees |
|---|---:|
| Positive follow-up only | 19,030 |
| Early loss signal only | 1,875 |
| Both, treated as conflicts | 125 |
| Neither, outcome unknown | 22,242 |

These are evidence categories. Unknowns cannot be counted as alive or dead. Missing older histories and loss of trees before observation create left truncation. Still-standing trees are right censored, death may be interval censored, and inspection timing and missingness may be informative. More than half the cohort has neither signal. For future analysis, obtain a complete planted-tree register with stable IDs, replacements, removals and reasons, and a scheduled independent condition survey spanning the anniversary. Validate a sample of conflicts and follow-up completeness by district and cohort before any survival model. Report uncertainty, censoring and unknown outcomes separately.

## Replication

In an isolated source checkout, use the local .full exports from scripts/fetch.py or download the three public CSV exports with the same API paths, then run `python3 scripts/longevity.py`. This optional summary-only audit checks manifest row counts, prints digests and uses no network. The city replaces the data, so later downloads may differ. Recheck schema and dates before repeating. December audit SHA-256 values follow.

```
e54036cc9b4813944c58f886020e7671e01bbb88ca90c94f7f3ee8baa722793d  hn5i-inap.full
c39d19524ae7e0d90831aa1961a859b900eb40cf4a584a1102649c4e35ef4f7e  bdjm-n7q4.full
43e9472ce6a9067601e45db92156e9830553988ca1bc5051ea239a4ff56121ad  4pt5-3vv4.full
```
