# Tree Pit Atlas v6 · Representatives

Open **Representatives** from the map or a district row in Compare. Search, select a legislative level or open any ranked entry. Each profile has a shareable URL, office contacts, a district map, borough and NYC comparisons, inventory details and sources. Browsing profiles requires no map engine or external data service.

## What the ranks mean

Each office ranks its own districts by the number of mapped NYC street planting-space records marked Empty on 22 October 2026. Equal counts share rank and skip subsequent positions. Sorting by share, inventory, name or number and filtering results preserve count ranks. The fixed city benchmark is 135,993 Empty of 908,339 Empty plus Populated records (14.97%). One Populated record falls outside each district layer. Cross-borough references use district inventory weights. Locations can be approximate. District size, coverage and street inventory differ. Counts cannot establish physical vacancy, planting suitability, plans or responsibility for forestry.

| Legislative level | Districts | Highest count in NYC | Recorded empty |
|---|---:|---:|---:|
| City Council | 51 | District 27 | 7,525 |
| State Assembly | 65 | District 33 | 7,011 |
| State Senate | 28 | District 24 | 11,598 |
| U.S. House | 13 | District 5 | 23,307 |

Council District 6 ranks 50th with 806 of 8,216 (9.81%). District 50 ranks third with 5,440 of 44,007 (12.36%). Brooklyn contributes 214 of 1,640 and Staten Island contributes 5,226 of 42,367.

## Coverage and reuse

As of 22 December 2026 in New York, all 157 districts had a listed serving member, party, official site and public contact. There are 144 office emails and 106 phones. All official site URLs matched the relevant directory. We did not test delivery, contact an office or individually crawl every target. The [register notes](OFFICES.md) document source dates, geographic checks and refresh steps. Recheck before release, especially at the state and federal transitions on 1 and 3 January 2027. No automatic refresh runs.

There are 76 ages supported by matching full dates across two public compilations. The other 81, including all Council ages, are unavailable. No birth dates are stored. We checked 149 unchanged image files against their sources and reviewed the thumbnail sheet. The 136 Commons images carry individual credits and terms, and 13 federal images use the United States Project's public-domain collection. Eight entries use initials. Preserve credit links and per-file licenses. No project-wide license is added.

## Verification

* Node 26.15.1, TypeScript 7.1.2, Vite 8.4.5. No new dependencies or changes to the lockfile. One runtime and five development packages. The browser loads a 2,416-byte script for directory controls and no script for an individual profile.
* Eight Python tests, TypeScript and JavaScript checks, rank and benchmark parity for all 157 profiles, all five map views, CSV, keyboard, geographic filters and offline fallback passed. Chromium with SwiftShader reported no violations in 23 map and 19 directory/profile axe scans of WCAG 2 A/AA and 2.1 AA rules. Automated checks exclude real assistive-technology and physical-device testing.
* Five fresh desktop Chromium contexts on local HTTP gave median load events of 103 ms for the directory and 41 ms for Council 50. This excludes later lazy portraits, internet transfer and production conditions. No public host or live basemap was tested for this release.
* Static output increased from 287 files and 26,373,034 bytes to 597 files and 31,998,873 bytes. Portraits account for 4,690,308 bytes. Largest asset remains 1,171,640 bytes, under the Pages Free limits of 25 MiB per file and 20,000 files.
* Review of additions found only official office contact fields, published credits and public facts. No project credentials, private email or path, GPS tags, workflow, generated report logs or raw research files were included. This is a technical review, with no guarantee of future source accuracy or third-party rights.

To use the static ZIP, extract it and run `python3 -m http.server 4173 --bind 127.0.0.1` from its root. Open http://127.0.0.1:4173/ and select **Representatives**. The source ZIP includes README.md, OFFICES.md and TESTING.md.
