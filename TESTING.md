# Verification · v11.2

The Species cases in `tests/remediation.mjs` hold one detail partition while changing species, leading buttons and layers. They check downloaded IDs, labels, counts, retry after a failed partition, district navigation, Back and Forward, invalid links and Health → Data quality. A changed denominator is tested only in an intercepted manifest response. Run against a stable build. Do not rebuild the directory while serving it.

## v11.1 checks

Use the locked toolchain, install with npm ci and run `npm run build` followed by `OFFLINE=1 npm test`. Set CHROMIUM to a local executable. Keep Python assertions enabled. Run `TEST_DIR=path/to/unpacked/site node tests/remediation.mjs` to repeat the CSV, stale neighborhood, overview, failed tiles and recovery checks on an extracted static tree. See tests/test_refresh.py for synthetic date and archive corruption cases. No fixture is an inventory.

The build runs `python3 scripts/notices.py dist` on the installed renderer, its source maps, exact worker and distributed credits. On a renderer update, review both maps against the renderer release lock, use `python3 scripts/notices.py --refresh` with curl, inspect every license and NOTICE including README-only text and nested packages, then change APPROVED only after manual review. Verify publisher, version, integrity and the separate MapLibre license. Do not rely on the application lock alone.

For repeatable comparison serve each built tree locally with gzip for text, raw binary assets, ETags and revalidation. Use fresh Chromium contexts and record a second navigation in each. Block HTTPS for the isolated runs. Use 1440 × 900 at DPR 1, then touch 390 × 844 at DPR 2 with CDP 4× CPU slowdown, 150 ms latency, 500,000 bytes/s down and 125,000 up. Time navigation to the populated count, Explore data-ready or profile heading plus two animation frames. Record bytes and long tasks. Test remote style, tile failure and retry separately. Neither a localhost result nor axe certifies real devices or accessibility.

Before publishing, exercise /, extensionless /explore with queries, profiles, a missing page and a missing .bin on the actual host. Verify 404 status, .mjs MIME, decompressed transport bytes, cache invalidation, privacy notice, attribution, downloads, browser console and worker behavior. The CSP in public/_headers is report-only with no collector. Test with browser instrumentation or a controlled reporting endpoint before enforcement. Decide whether to allow embedding first. Retain the previous complete static ZIP for an atomic rollback. Restore the matching data and bundles together.

## v11 checks

Run `npm run build` and `OFFLINE=1 npm test` with the environment below. The v11 checks compare the public field index with space, inspection, tree, community district and NTA records. They exercise ID ambiguity, same-date and same-digest refusals, moves and status changes. The browser checks start at Map → Explore, cover keyboard and touch input, suppressed data, empty results, filtering, route persistence and exports, and run axe on all four new views at 1390, 320 and 390 CSS pixels. A two-period response exists only in an intercepted browser test. It is never written to public files.

For performance, run `node tests/explore-bench.mjs` in each release's own checkout, then `node tests/paired.mjs raw/v10 dist` in v11 with the old build under raw/v10. See [local samples](field-samples.json). Timings include the browser's own scheduling, filesystem cache and host contention. The paired series includes one excluded warmup per release and eight recorded trials per release. See [field methodology](FIELD.md) for data refresh instructions.

## Prior release checks

Run the [build and browser tests](README.md#build-from-the-source-zip) with Node 26.15.1 from `.node-version`. The build checks strict TypeScript app source, then test code including JavaScript with checkJs and looser inference. Vite warns that the MapLibre bundle exceeds its default 500 kB advisory. The asset remains well inside the 25 MiB host limit.

## Quality pass

Use the v10 checkout for the commands in this section. The v10 release compares a clean build of 5ae7a9d with the revised pages. To repeat locally, put the built v9 static tree in raw/v9. Set CHROMIUM to the browser executable and run these commands from the project after building.

```sh
OFFLINE=1 npm test
TEST_DIR=raw/v9 node tests/explore-bench.mjs
npm run bench -- raw/v9
node tests/explore-bench.mjs
npm run bench
node tests/paired.mjs raw/v9 dist
```

See [sample timings](quality-samples.json) for every measured run, including slower samples. Each main-map series skips one warmup. Each Explore series keeps all three trials, in fixed route order. Timing ends at the next measured animation frame after the page signals readiness, without waiting for external tiles. These tests use loopback Chromium with software WebGL. They cannot predict a hosted mobile connection or GPU.

The profile checks now compare every exported ACS estimate and margin with the six selected source series across all four offices. Explore tests include district and group round trips, council versus House deep links, the keyboard shortcut to bypass the graphic, selected legend band, removal of the first comparison column and retry after a failed data request. Profile tests check restoration of the reference and margin choices after a reload.

## Explore

The build needs no raw files. The Python tests read every compressed living and empty record, check IDs and parent overlaps, compare each district to fixed benchmarks and check street and activity totals. Run `node tests/explore.mjs` after building, or use `npm test` for all suites. The Explore suite starts on the main map, tests entry from District 50, keyboard and pointer controls, linked profiles, district ordering and shareability, UWS and citywide totals, CSV, mobile widths, fallback without WebGL and 21 axe scans. Set TEST_DIR to an extracted build for this suite.

Run `node tests/explore-bench.mjs` to time three navigations per route per viewport including a citywide filter change. Chromium uses software WebGL and blocks remote tiles. Readiness is the first frame after the view reports local records ready, excluding any remote basemap. The main map benchmark command remains `npm run bench`. Use identical browser versions and hardware for both builds. Avoid comparing these loopback values with public network timings.

## District profiles

Run `python3 scripts/population.py` with the raw files described in [DEMOGRAPHICS.md](DEMOGRAPHICS.md) for independent input reconciliation. The normal suite works without raw files. It checks the five ACS universe totals by geography, NYC-only excerpts, household and resident weighting, interpolation and suppression, percentages and rank parity on every route. From the map test both profile links, including Council 50’s borough comparisons, the NY-3 uncertainty toggle and year override, and keyboard activation of Method. Verify that each page loads without remote assets or city index requests.

## Profiles and rankings

Run the build first. The Python suite checks all 157 generated pages against raw borough portions, including fixed rank, share, unassigned reconciliation, official links and image provenance fields. The view tests include synthetic ties and zero. The additional Playwright suite uses port 4196 and local resources, covering the map entry point, keyboard navigation, all offices and sorts, search and history, profile → map → Compare, 320/390/768/1400 px layouts, offline resource checks and 44 axe scans. Run it alone with `node tests/profiles.mjs`. To test a static ZIP, extract it to a new directory and set `TEST_DIR` to that path. The browser measurements use five separate fresh contexts on loopback. They exclude real-network latency. See [release notes](RELEASE.md) for v9 measurements.

The transition tests use fixed instants immediately before and at January 1 midnight and January 3 noon in New York. They verify 157 unique names, an open page crossing noon, explicit overrides, map links, keyboard switching, both NY-7 identities and AD 37. The Python suite verifies both identities and retained or suppressed contacts for every state and federal page. See [OFFICES.md](OFFICES.md) to independently validate the pinned workbook. Run the browser suite against a finished output tree. A concurrent build can replace the served directory during navigation.

## Build toolchain

For v5.1, use Node 26.15.1 and run `npm ci --engine-strict`, `npm run build` and `npm test`. The v5.1 release notes in Git include the Linux binary checksum, build timings and output comparison. The npm manifests, dependencies, browser code, tests and data match v5. On each future LTS update, check the official release index and checksum, change the root `.node-version` file, rerun these commands in a fresh checkout and compare all files in dist with the previous build. Review any differences before releasing.

## Source and spatial checks

v5 keeps the v4 data files unchanged and reruns the packaged validator. The following source and geographic checks refer to the v4 ingest. The 1,130,942-row Planting Spaces export matched the original SHA-256. The existing v3 tree, inspection, order and other history files were retained. That pass rebuilt the inventory and political overlays, without reimporting the other historical forestry tables. The packaged data validator checks every record and history, five boroughs, 262 NTAs, 157 political districts across four levels, every aggregate portion and every ring in the simplified display geometry.

For an independent spatial pass after downloading sources, run `python3 scripts/check_geography.py` with the pinned Python requirements. This uses a point tree queried by full polygon geometry. The enrichment step uses prepared polygons and coordinate arrays instead. Both checks agreed on every mapped assignment and every comparable inventory count in each borough portion. The raw point download, original land, NTA and district polygons must match the packaged snapshot. The public data service may change after release.

Python fixtures cover repeated links, missing dates, status scope, boundary ties, offshore points, unique boundary hits, approximate points and mixed boroughs. TypeScript tests reconcile all six levels and verify ratios, weighted references, zero denominators and borough portions. Council 6 and 50, UWS, UES, LES, Flatiron, Williamsburg and Kingsbridge-Marble Hill have explicit checks. Several browser assertions use snapshot-specific numbers. Review those expectations after refresh.

## Browser tests

The browser suite opens the extracted static application at its HTTP root. Set TEST_DIR to the extracted directory when testing a release ZIP. It exercises keyboard search, district numbers and layer changes, chart and table, evidence filters, clipping to boroughs, both CSV downloads, record history, density and real map interactions. It checks layouts at widths 320, 390, 768, 1024 and 1440. Local Chromium uses software WebGL. The surface tests check city counts, Council 6, empty results, evidence filters, keyboard controls, returning to 2D, reduced motion and map clicks. The last tests deliberately block the external style and then simulate unavailable WebGL. A failed fetch there is expected. OFFLINE=1 disables street tiles throughout.

Axe-core checks selected WCAG A and AA rules. These checks do not certify accessibility. Physical devices, screen readers, Safari, Firefox, production hosting and field accuracy were outside verification.

The geometry tests generate both layer inputs at all four resolutions. They verify count conservation, normalized weights, linear heights, closed column rings, cell centers and empty inputs. The browser checks the leading citywide 1 km cell against 557 default records.

## Browser timings from v5

Use `npm run bench -- /path/to/v4-static` and repeat with the v5 build. The baseline is restored snapshot ac985273191e25f369750d820865485ac075fe43. Both use the same Linux host, loopback HTTP, headless Chromium with SwiftShader, fresh contexts and blocked remote tiles. Each viewport discards one warmup and retains five runs per round. Round one measured v4 then v5. Round two measured the extracted v5 ZIP then v4. Medians pool ten runs per build and viewport. Load waits for the record count and two animation frames. Ordinary actions wait for two frames, detail also waits for its history. New layers and their evidence-filter timings include the map idle signal and two frames. This is a stricter render check than the older actions. The tests exclude menus and optional tile or outline delivery. Viewport dimensions simulate mobile layout only. See [measurements](measurements.json) for individual samples and [release notes](RELEASE.md) for medians.
