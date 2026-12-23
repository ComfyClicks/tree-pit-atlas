# Tree Pit Atlas v7 · 2027 legislative transition

On the map choose **Representatives** and select **2027**. Search for Claire Valdez or open `/representatives/house-7/?year=2027`. **Dec 2026** shows the outgoing roster. **Auto** follows the New York term dates, including on a page left open across the transition. A pinned year follows links through the rankings, profile and map.

## NY-7 and the new terms

The [NYS Board of Elections](https://elections.ny.gov/election-results) certified **Claire Valdez** with 151,437 votes in NY-7. [Nydia Velázquez](https://velazquez.house.gov/media-center/press-releases/velazquez-decision-not-seek-re-election-2026) declined reelection. The [House Clerk](https://clerk.house.gov/members/V000081) still listed her in the 119th Congress at review on December 22, 2026. Automatic selection changes to the 120th Congress on **January 3, 2027 at noon Eastern**. State Assembly and Senate terms begin **January 1 at midnight Eastern**. Samantha Kattan succeeds Valdez in the Assembly District 37 results.

| Layer | NYC districts | Changed seats |
|---|---:|---:|
| City Council | 51 | 0 |
| State Assembly | 65 | 16 |
| State Senate | 28 | 3 |
| U.S. House | 13 | 4 |

The 106 state and House winners match the [certified workbook](https://elections.ny.gov/certified-november-3-2026-general-election-results), including combined ballot lines and counties outside NYC. The Council continues through 2029. Its sole November contest returned Carl Wilson in District 3. No result in scope was unresolved at review. The register records election outcomes. Recheck oaths, vacancies, contact information and boundaries with each chamber at transition and before publishing.

All 157 profiles remain searchable. The 2027 snapshot includes 134 portraits and 59 dated ages. The four new photographs carry individual Commons attribution and CC BY or BY-SA terms. Four people changing offices retain only verified biographical details. The 134 same-seat incumbents retain their December office information, including 125 emails and 83 phones. Changed seats link to official directories until individual contacts can be confirmed. The House's transition listing is explicitly provisional. No officials were contacted.

District ranks, street inventory and source data are unchanged. NY-7 remains fifth of 13 with 11,096 recorded-empty NYC street spaces out of 70,084 (15.83%). The figures describe October 22, 2026 records. They cannot establish current vacancy or personal responsibility.

## Technical verification

* Node 26.15.1, TypeScript 7.1.2 and Vite 8.4.5. One direct runtime package and five development packages. No manifest, lockfile, service or workflow changes.
* Checked every result against the workbook and all profile pages against the original benchmark. Eight Python tests, type checks, five map modes, CSV, browser navigation, keyboard and time-boundary tests passed. Chromium reported no automated violations in 23 map and 30 profile/directory axe scans. The tests included a page open through the House switch and 320 px phone layouts.
* Five fresh Chromium contexts on loopback yielded median load events of 149 ms for the directory and 36 ms for Council 50. Lazy portraits, actual network latency and production hosting are outside these measurements.
* 602 static files, 32,635,578 bytes, up from 597 files and 31,998,873 bytes. The largest asset remains 1,171,640 bytes. The term script is 3,274 bytes. All are within Pages Free limits.
* No live deployment, remote push, physical-device, assistive-technology or new live-basemap test. The browser suite deliberately blocked external tiles. Office contacts were not tested by sending messages or calling. The device clock must be accurate for Auto. Without scripts the dated December snapshot is visible.

To open locally, extract the static ZIP and run `python3 -m http.server 4173 --bind 127.0.0.1` from the extracted root. Visit http://127.0.0.1:4173/. The source includes OFFICES.md with provenance, photo terms and January recheck steps.
