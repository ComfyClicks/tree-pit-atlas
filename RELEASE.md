# Tree Pit Atlas v11 · Inspection and environmental context

December 22, 2026 · Private build based on v10 8df3ca3. Open Map → Explore. Each new view has shareable filters, a table or list and CSV.

* **Inspection** returns 2,087 records in 34 neighborhoods with the default criteria. Adjust whole-neighborhood Empty count, canopy, Heat Vulnerability Index, inspection date, open work, planting evidence and coordinate quality. HVI already includes green space. This is an inspection list only. Verify vacancy, plans and suitability in the field.
* **Data quality** finds 26,438 qualifying living tree links to 26,435 distinct Empty street spaces, including 10,885 spaces with approximate coordinates. Switch queues to inspect broader conflicts, approximate positions, old or missing inspections and excluded status records.
* **Health** compares canopy with reported ED visits in 59 matched community districts. Heat stress has 57 reported rates per 100,000 residents for 2018–22. Districts 101 and 105 are suppressed. Asthma has 59 rates per 10,000 children ages 5–17 in 2023. No imputation, causal claims or individual risk estimates.
* **Changes** retains a verified baseline of 135,993 Empty and 772,346 Populated street records from October 22 and 707,303 linked living records from December 10, 2026. No second comparable inventory was available. A future paired import distinguishes status, scope, identity and geography changes. Only synthetic tests exercise two periods. Preserve the separate 39,224,575-byte private ZIP with the source history.

See FIELD.md for definitions, scope, dates and the offline refresh. Canopy facts credit NYC Parks, University of Vermont and The Nature Conservancy. NYC Health data and adapted geographic outlines include the source Apache 2.0 terms. Retain all credits. Check roster transitions, source versions and applicable rights again before any public release. No new release of the roster or of the tree inventory is implied.

## Verification

* Node 26.15.1 and TypeScript 7.1.2. No dependency or lockfile changes. One runtime package, five development packages and two pinned Python packages. The browser uses static assets. No database, API key, paid service or background job.
* Strict application and test checks, validated production build, 17 Python tests, view math, all five map modes, profile and roster tests, six previous Explore views and four new views passed. Automated axe checks reported no violations in 101 scans (23 map, 44 profile and ranking, 22 earlier Explore, 12 new). Keyboard, touch emulation, failed tile requests, suppression, zero matches, URL state, exports and narrow widths were exercised. No physical device, assistive technology user study, field validation, live-host or remote tile availability test.
* v10 to v11 static output went from 780 to 792 files and 47,442,652 to 48,287,146 bytes. Largest file unchanged at 3,802,953 bytes. This fits 20,000 files and 25 MiB per file. The private archive is outside the website. Main map index.html, JS and CSS matched v10 byte for byte.
* Alternating local Chromium trials at 390 × 844, median milliseconds over eight trials per revision after one warmup. Map readiness 745 → 708.5, evidence filter 182.5 → 123.5 and existing scatterplot 122 → 160. Host load varied. These observations do not establish a speedup or a consistent slowdown.
* Three local runs per new view, median milliseconds to ready plus one frame, desktop / mobile widths. Inspection 798 / 698, Data quality 998 / 884, Health 262 / 189, Changes 146 / 149. The two citywide maps each transferred about 6.05 MB of local resources including renderer, index and evidence. Health used 161 KB and Changes 126 KB without the renderer. See field-samples.json and TESTING.md. Local loopback and software WebGL timings cannot predict hosted performance.

## Local use

Extract the static ZIP to a new directory. Run `python3 -m http.server 4173 --bind 127.0.0.1` inside it, then open http://127.0.0.1:4173/. For source, use the pinned Node version, `npm ci` and `npm run build`. The source ZIP excludes Git history. Clone the verified private bundle for the full history including the four explicitly reconstructed early snapshots. No deployment or public repository operation was performed.
