# Verification · v4

Run the [build and browser tests](README.md#build-from-the-source-zip) with Node 24. The build checks strict TypeScript app source, then test code including JavaScript with checkJs and looser inference. Vite warns that the MapLibre bundle exceeds its default 500 kB advisory. The asset remains well inside the 25 MiB host limit.

## Source and spatial checks

The 1,130,942-row Planting Spaces export matched the original SHA-256. The existing v3 tree, inspection, order and other history files were retained. This pass rebuilt the inventory and political overlays, without reimporting the other historical forestry tables. The packaged data validator checks every record and history, five boroughs, 262 NTAs, 157 political districts across four levels, every aggregate portion and every ring in the simplified display geometry.

For an independent spatial pass after downloading sources, run `python3 scripts/check_geography.py` with the pinned Python requirements. This uses a point tree queried by full polygon geometry. The enrichment step uses prepared polygons and coordinate arrays instead. Both checks agreed on every mapped assignment and every comparable inventory count in each borough portion. The raw point download, original land, NTA and district polygons must match the packaged snapshot. The public data service may change after release.

Python fixtures cover repeated links, missing dates, status scope, boundary ties, offshore points, unique boundary hits, approximate points and mixed boroughs. TypeScript tests reconcile all six levels and verify ratios, weighted references, zero denominators and borough portions. Council 6 and 50, UWS, UES, LES, Flatiron, Williamsburg and Kingsbridge-Marble Hill have explicit checks. Several browser assertions use snapshot-specific numbers. Review those expectations after refresh.

## Browser tests

The browser suite opens the extracted static application at its HTTP root. Set TEST_DIR to the extracted directory when testing a release ZIP. It exercises keyboard search, district numbers and layer changes, chart and table, evidence filters, clipping to boroughs, both CSV downloads, record history, density and real map interactions. It checks layouts at widths 320, 390, 768, 1024 and 1440. Local Chromium uses software WebGL. The last test deliberately blocks the external style. A failed fetch there is expected. OFFLINE=1 disables street tiles throughout.

Axe-core checks selected WCAG A and AA rules. These checks do not certify accessibility. Physical devices, screen readers, Safari, Firefox, production hosting and field accuracy were outside verification.

## Timings

Use `npm run bench -- /path/to/extracted/v3` and repeat with v4. The baseline is commit 70cb6afd3edd5ea9cc52be484c5f6d5fc2995414. Both builds used a loopback HTTP server, fresh browser contexts, the same Linux environment and blocked external basemap. Each viewport (1440 × 900, 390 × 844) discarded one warmup and retained five runs. Initial navigation waits for a populated count and two animation frames. Event timings wait for two frames, with history also waiting for loaded content. They exclude menu navigation and completion of optional outline downloads. These synthetic results are not measurements on phone hardware.
