import type { Map as GLMap, StyleSpecification } from "maplibre-gl";

// Share outage handling across both renderers. A style or TileJSON success
// does not establish that the browser can actually load vector tiles.
export function streets(
  map: GLMap,
  local: StyleSpecification,
  status: HTMLElement,
  before = () => {},
) {
  let remote = false,
    failed = 0,
    timer = 0;
  function clear() {
    clearTimeout(timer);
    failed = 0;
  }
  function fallback() {
    clear();
    if (remote) {
      remote = false;
      before();
      map.setStyle(local, { diff: false });
    }
    status.hidden = false;
    status.innerHTML =
      'Local outlines · Streets unavailable <button type="button">Retry</button>';
    status.querySelector("button")!.onclick = () => void connect();
  }
  map.on("error", (e) => {
    if (!remote || !("sourceId" in e) || e.sourceId !== "openmaptiles") return;
    if (!("tile" in e) || !e.tile) {
      fallback();
      return;
    }
    if (++failed === 2) timer = window.setTimeout(fallback, 1100);
  });
  map.on("sourcedata", (e) => {
    if (remote && e.sourceId === "openmaptiles" && e.tile?.state === "loaded")
      clear();
  });
  async function connect() {
    clear();
    status.hidden = true;
    try {
      const res = await fetch("https://tiles.openfreemap.org/styles/positron", {
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw Error("Style unavailable");
      const style: StyleSpecification = await res.json();
      if (!style.sources.openmaptiles) throw Error("Missing basemap source");
      style.layers = style.layers.filter((l) => !l.id.includes("shield"));
      for (const l of style.layers)
        if (l.type === "fill" && l.id === "water")
          l.paint = { ...l.paint, "fill-color": "#bfdde4" };
      remote = true;
      before();
      map.setStyle(style, { diff: false });
    } catch {
      fallback();
    }
  }
  void connect();
}
