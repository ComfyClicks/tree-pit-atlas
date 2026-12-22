# Tree Pit Atlas v5.1 · Node 26 LTS

The root `.node-version` pins 26.15.1 for local tooling and future [Cloudflare Pages builds](https://developers.cloudflare.com/pages/configuration/build-image/). The [official index](https://nodejs.org/dist/index.json) listed [26.15.1](https://nodejs.org/en/blog/release/v26.15.1) as the latest LTS release on 2026-12-22. The project-local Linux x64 archive matched the [official SHA-256](https://nodejs.org/dist/v26.15.1/SHASUMS256.txt) before extraction.

`382e7f8a496c242fcfa2063d23d7904cb5b0629a6cb059e26548f047511e41ae  node-v26.15.1-linux-x64.tar.xz`

Node runs during development, building and testing. All 287 static files matched the v5 ZIP byte for byte on both versions, including the browser bundle and data. The site has no production Node process. This update makes no claim of faster browsing. No package or lockfile changes were needed. The one runtime and five development dependencies are unchanged.

### Local build comparison in seconds

| Node.js | Run 1 | Run 2 | Run 3 | Median |
|---|---:|---:|---:|---:|
| 24.24.0 | 6.152 | 7.191 | 6.436 | 6.436 |
| 26.15.1 | 6.092 | 5.547 | 5.962 | 5.962 |

Both clean checkouts used npm 11.21.3 with `npm ci --offline --engine-strict --no-audit --no-fund` from a populated cache. We timed `npm run build` including type checks, Vite and Python validation on the same Linux host, excluding installation and one warmup per version. The three runs per version were interleaved. Short timings vary with host load. The browser timings below are from the prior v5 feature release.

On Node 26, the full browser suite ran with external tiles blocked at five viewport sizes. The tests covered keyboard navigation, filters, records, CSV, charts, both new maps and fallback behavior. All 23 automated axe scans reported zero violations. Seven Python tests, TypeScript tests, strict application type checks and packaged data validation passed.

## v5 · Heatmap and 3D columns

Switch between five views using the header. Heatmap blends neighboring cell counts. In 3D, twice the records means twice the column height before perspective. Rotate with the arrows, cycle Tilt or reset to north. Switching away returns to 2D. The ranked list gives exact cell counts, coordinates of cell centers and how many records use approximate locations. Select a cell to zoom down to individual records.

Both views use the same filtered hexagons as Density. Zoom changes the grid width from approximately 1 km to 250, 100 or 50 m. Only visible matching points count. Camera changes can change the covered area. The new scales adapt to each view, so use Density for fixed color breaks and Compare for inventory shares. Smoothing can cross boundaries. A spike is a visual encoding of a count, with no physical height or time dimension.

## Data

Unchanged v4 snapshot, with Planting Spaces updated 2026-10-22. All NYC starts with 135,993 street records marked Empty, including 52,489 approximate coordinates. The largest default 1 km cell contains 557 records in Queens, 165 approximate. Council District 6 has 806 Empty street records, 188 approximate. The separate fixed benchmark remains 135,993 of 908,339 mapped street records marked Empty or Populated (14.97%). See the in-app Data notes for source dates and exclusions. The records cannot establish current physical vacancy, plantability, or whether an unrecorded plan exists.

## Stack

HTML, CSS and plain TypeScript 7.1.2 with the DOM, Canvas 2D and native MapLibre WebGL layers. MapLibre GL JS 6.23.1 is the sole direct runtime package. Five direct development packages comprise TypeScript, Vite 8.4.5, @types/node 26.6.12, Playwright Core 1.66.1 and axe-core 4.14.1. No dependency or lockfile changes. Node 26.15.1 and npm 11.21.3 build and test the site. Offline ingestion uses Python 3.12.16 with Shapely 2.1.2 and NumPy 2.5.5. Five compressed borough indexes and 268 on-demand history partitions ship with the static site. OpenFreeMap Positron provides optional tiles. No database, server-side application or additional service is required.

## Browser performance and verification from v5

Median milliseconds in ten runs across two rounds, reversing build order for round two, on the same cloud computer, headless Chromium with software WebGL and a local server. External tiles were blocked for timing. The two new views and their filters wait for map idle plus two frames. Older actions use two frames after the event or populated count. Device widths simulate layouts. These are synthetic samples and include run-to-run variation.

| Action | v4 desktop | v5 desktop | v4 mobile | v5 mobile |
|---|---:|---:|---:|---:|
| Load | 708.0 | 676.5 | 583.5 | 483.5 |
| Filter | 158.0 | 137.0 | 129.0 | 79.5 |
| Density | 103.5 | 98.5 | 72.0 | 82.5 |
| Compare | 55.5 | 52.5 | 50.0 | 50.0 |
| UWS | 60.0 | 62.0 | 53.0 | 51.0 |
| Empty share | 88.5 | 68.0 | 66.5 | 66.0 |
| Heatmap | — | 384.0 | — | 366.0 |
| Heatmap filter | — | 172.5 | — | 100.0 |
| 3D columns | — | 358.5 | — | 250.0 |
| 3D filter | — | 200.0 | — | 150.0 |

Static output grew from 26,366,014 to 26,373,034 bytes (+7,020). Combined JS including the worker grew from 1,532,279 to 1,536,087 bytes. Both builds have 287 files. The largest file is 1,171,640 bytes. Both values are well below the Cloudflare Pages Free limits of 20,000 files and 25 MiB per file. No deployment was performed.

Checked all packaged records and geometry input totals, automated browser interactions at five viewport sizes, keyboard operation, CSV exports, 23 axe scans with zero reported violations, mobile widths, reduced motion, blocked basemap and unavailable WebGL. The fallback supports records and comparisons without WebGL. Automated scans cannot certify accessibility. Physical phones, assistive technology, other browser engines and production hosting remain unverified.

## Run locally

Extract the static ZIP, run `python3 -m http.server 4173 --bind 127.0.0.1` in the directory containing index.html and open http://127.0.0.1:4173/. The source ZIP includes README.md, TESTING.md and raw timing samples in measurements.json. The separate private Git bundle preserves all four restored snapshots plus the v5 feature and v5.1 toolchain commits.
