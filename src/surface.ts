import type { GeoJSONSource, Map as GLMap } from "maplibre-gl";
import type { FeatureCollection, Point, Polygon } from "geojson";
import type { Hex } from "./analysis";

export type Surface = "heat" | "columns";
const id = "atlas-surface";
// Local ground scale at the atlas latitude, Web Mercator, 512 px tiles.
export const pixelsPerMetre = (zoom: number) => (512 * 2 ** zoom) / 30380000;
export function surfaceData(
  mode: Surface,
  cells: Hex[],
  width: number,
  zoom: number,
  height: number,
): FeatureCollection<Point | Polygon> {
  const peak = cells[0]?.n || 1;
  // The same linear conversion for every column. Limit tallest at camera centre.
  const metres = Math.min(150, height * 0.24) / pixelsPerMetre(zoom) / peak;
  const radius = Math.min(width * 0.23, 13 / pixelsPerMetre(zoom));
  return {
    type: "FeatureCollection",
    features: cells.map(({ lng, lat, n }, i) => {
      const properties = { i, n, share: n / peak, metres: n * metres };
      if (mode === "heat")
        return {
          type: "Feature",
          properties,
          geometry: { type: "Point", coordinates: [lng, lat] },
        };
      const ring = Array.from({ length: 6 }, (_, j) => [
        lng + (radius * Math.sin((j * Math.PI) / 3)) / 84500,
        lat + (radius * Math.cos((j * Math.PI) / 3)) / 111000,
      ]);
      ring.push(ring[0]);
      return {
        type: "Feature",
        properties,
        geometry: { type: "Polygon", coordinates: [ring] },
      };
    }),
  };
}

export function updateSurface(
  map: GLMap,
  mode: Surface | undefined,
  cells: Hex[],
  width: number,
) {
  const layer = map.getLayer(id);
  const heat = mode === "heat";
  if (
    layer &&
    (!mode ||
      !cells.length ||
      layer.type !== (heat ? "heatmap" : "fill-extrusion"))
  ) {
    map.removeLayer(id);
    map.removeSource(id);
  }
  if (!mode || !cells.length) return;
  const zoom = map.getZoom();
  const data = surfaceData(
    mode,
    cells,
    width,
    zoom,
    map.getContainer().clientHeight,
  );
  const size = width * pixelsPerMetre(zoom);
  const radius = Math.min(84, Math.max(9, size * 1.25));
  // Compensate for overlap when many cells fit inside the minimum radius.
  const intensity = 2.25 * Math.min(1, ((1.12 * size) / radius) ** 2);
  const source = map.getSource<GeoJSONSource>(id);
  if (source) {
    void source.setData(data);
    if (heat) {
      map.setPaintProperty(id, "heatmap-radius", radius);
      map.setPaintProperty(id, "heatmap-intensity", intensity);
    }
    return;
  }
  map.addSource(id, { type: "geojson", data, tolerance: 0, maxzoom: 19 });
  if (heat)
    map.addLayer({
      id,
      source: id,
      type: "heatmap",
      paint: {
        "heatmap-weight": ["get", "share"],
        "heatmap-radius": radius,
        "heatmap-intensity": intensity,
        "heatmap-opacity": 0.8,
        "heatmap-color": [
          "interpolate",
          ["linear"],
          ["heatmap-density"],
          0,
          "rgba(15,76,122,0)",
          0.05,
          "rgba(37,104,165,0.55)",
          0.18,
          "#118d9b",
          0.36,
          "#59ceac",
          0.55,
          "#f9e679",
          0.77,
          "#fe9046",
          1,
          "#bc2746",
        ],
      },
    });
  else
    map.addLayer({
      id,
      source: id,
      type: "fill-extrusion",
      paint: {
        "fill-extrusion-height": ["get", "metres"],
        "fill-extrusion-color": [
          "interpolate",
          ["linear"],
          ["get", "share"],
          0,
          "#71c5b9",
          0.24,
          "#009885",
          0.5,
          "#006576",
          0.75,
          "#e38332",
          1,
          "#bd3139",
        ],
        "fill-extrusion-opacity": 0.93,
      },
    });
}
export function columnHit(map: GLMap, x: number, y: number, cells: Hex[]) {
  if (map.getLayer(id)?.type !== "fill-extrusion") return;
  const hit = map.queryRenderedFeatures([x, y], { layers: [id] })[0];
  const cell = hit && cells[hit.properties.i];
  return cell?.n === hit?.properties.n ? cell : undefined;
}
