# Verification · 2026-12-22

The local production build passed TypeScript checking and all data checks in scripts/validate.py. The build contained 282 files totaling 25,671,892 bytes. The largest file was the Queens index at 1,102,043 bytes. The size limit applies per file. Vite flagged the main JavaScript bundle as larger than its 500 kB advisory threshold.

The validator read every index and detail file. It found one record per space ID and GlobalID across 164,051 parents, matched every index entry to its spatial shard, checked coordinates, computed all five borough totals, and counted 109,629 tree points, 239,744 inspections and 202,384 work orders. Every indirect work order joined an inspection on its own parent. Unit tests covered day normalization, missing dates, canceled versus completed removals, closure without a finish date, simultaneous evidence, conflict status and street-key normalization.

The browser suite loaded the actual static root over local HTTP with Chromium and software WebGL. It exercised a cluster click, the Upper West Side shortcut, a linked planting order and inspection, each borough, approximate-only and open planting filters, no open planting order, ZIP search, CSV download, zero results, keyboard dismissal of data notes, mobile detail navigation and a simulated unavailable street style. Live OpenFreeMap tile responses were observed before the deliberate network interruption. The final negative test intentionally logs a failed style fetch. On the tested views, axe-core returned no violations in the WCAG A/AA rulesets selected in tests/ui.mjs. These checks are not an accessibility certification.

Remaining verification requires a physical field visit for site accuracy. No device-lab, screen-reader, Safari or Firefox test, production-host test, official City review, paid service or public deployment took place. There is no automated refresh enabled.


## v2 checks

The first design pass revealed a hover contrast failure and an inaccessible scroll region in Compare. The second pass fixes both, hides the underlying map controls in Compare and shortens the search prompt. The browser tests use the static root, keyboard view switches, ranked cell selection, a rendered cluster click, map drag, filters across views, a traced order and history, CSV row counts, empty states and screenshots. Widths checked include 320, 390, 768, 1024 and 1440 CSS pixels. Axe-core scans cover each main view and selected filter, record, data-notes and mobile states. The offline run deliberately blocks the remote style request throughout.

The build type-checks the app with strict TypeScript settings and checks the JS browser and benchmark suites and TypeScript view tests separately with checkJs enabled and looser inference. The standalone Node tests recompute the five-borough totals, dated and undated records, coordinate and conflict counts, check membership sums at all four hex sizes and compare the paged nearest list with an exhaustive sort. The original Python tests and deployable data validator remain in place.

## Reproduce the timing comparison

Run npm run bench with Chromium installed. To compare a baseline, run npm run bench -- /path/to/extracted/v1 first. The reference release is the static output of f3e6755109335920f0fe407b12ae921c4d734562. A first baseline run before implementation was followed by a paired rerun of the unchanged baseline and v2 using the final harness. See RELEASE.md for paired medians and measurements.json for all samples.

Each pass used the same Linux host, Chromium with SwiftShader, Python loopback server, fresh browser contexts and synthetic viewport sizes 1440 × 900 and 390 × 844. The first of six runs at each size was discarded. OpenFreeMap was deliberately blocked to isolate changes to the app, including its local fallback. Initial load uses the navigation clock through the first populated count and a pair of animation frames. Other times cover DOM event dispatch through a pair of frames, with detail also waiting for a loaded history heading. These timings include scheduling variability. They exclude the time to navigate menus and remote tile download. In v2 reset fits the matching extent, shortcuts preserve filters and the mobile map is larger, so rendered work is not identical. These are indicative comparisons, not Core Web Vitals or measured phone hardware performance.
