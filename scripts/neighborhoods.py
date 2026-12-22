"""Spatial enrichment of a complete, already reconciled Atlas stage."""
from collections import Counter
from datetime import datetime, timezone
import gzip
import hashlib
import json
from pathlib import Path

from shapely import STRtree, points
from shapely.geometry import mapping, shape
from fetch import NTA, RAW

# These are search shortcuts, never additional statistical rows.
GROUPS = {
    "UWS": ("Upper West Side", ["MN0701", "MN0702", "MN0703"]),
    "UES": ("Upper East Side", ["MN0801", "MN0802", "MN0803"]),
    "Greater Williamsburg": ("Williamsburg + East + South", ["BK0102", "BK0103", "BK0104"]),
}


def encode(value):
    return gzip.compress(json.dumps(value, separators=(",", ":"), ensure_ascii=False).encode(), 6, mtime=0)


def choose(hits):
    if len(hits) == 1:
        return hits[0], "matched"
    return 0, "ambiguous" if hits else "outside"


def enrich(folder):
    manifest = json.loads((folder / "manifest.json").read_text())
    source = json.loads((RAW / (NTA + ".json")).read_text())
    expected = int(json.loads((RAW / (NTA + ".count")).read_text())[0]["count"])
    raw = (RAW / "nta.geojson").read_bytes()
    geo = json.loads(raw)
    assert geo["crs"]["properties"]["name"].endswith("CRS84"), "Expected longitude, latitude"
    features = sorted(geo["features"], key=lambda f: f["properties"]["nta2020"])
    assert len(features) == expected == len({f["properties"]["nta2020"] for f in features})
    areas = [dict(code="", name="Unassigned", borough=0, abbr="", kind="")]
    geometries = []
    outlines = [None]
    for f in features:
        props = f["properties"]
        b = int(props["borocode"])
        assert manifest["boros"][b] == props["boroname"]
        areas.append(dict(code=props["nta2020"], name=props["ntaname"], borough=b, boroughs=[b],
                          abbr=props.get("ntaabbrev", ""), kind=props["ntatype"]))
        g = shape(f["geometry"])
        assert g.is_valid and not g.is_empty and g.geom_type == "MultiPolygon"
        west, south, east, north = g.bounds
        assert -74.4 < west < east < -73.5 and 40.4 < south < north < 41
        geometries.append(g)
        # Display only. Assignment below uses original unmodified geometry.
        display = g.simplify(.00009)
        polygons = [display] if display.geom_type == "Polygon" else display.geoms
        outlines.append([
            [[[round(x, 6), round(y, 6)] for x, y in ring]
             for ring in mapping(poly)["coordinates"]]
            for poly in polygons
        ])
    groups = []
    by_code = {area["code"]: i for i, area in enumerate(areas)}
    for alias, (label, codes) in GROUPS.items():
        members = [by_code[code] for code in codes]
        assert len(set(members)) == len(members) and all(members)
        assert len({areas[m]["borough"] for m in members}) == 1
        groups.append(dict(alias=alias, name=label, members=members))
    assert areas[by_code["MN0302"]]["name"] == "Lower East Side"
    assert "Flatiron" in areas[by_code["MN0501"]]["name"]

    tree = STRtree(geometries)
    reasons = Counter()
    totals = [[0, 0, 0, 0] for _ in areas]
    for b in range(1, 6):
        file = folder / f"{b}.bin"
        rows = json.loads(gzip.decompress(file.read_bytes()))
        coords = points([[r[1], r[2]] for r in rows])
        # Include boundary hits. Keep polygon membership independent of geographic borough.
        hits = [[] for r in rows]
        for i, j in zip(*tree.query(coords, predicate="covered_by")):
            hits[i].append(int(j) + 1)
        for row, candidates in zip(rows, hits):
            idx, reason = choose(candidates)
            reasons[reason] += 1
            if idx and areas[idx]["borough"] != b:
                reasons["crossBorough"] += 1
                if b not in areas[idx]["boroughs"]:
                    areas[idx]["boroughs"].append(b)
            row[11:] = [b, idx]
            totals[idx][0] += 1
            totals[idx][1] += row[9]
            if row[3] == row[4] == 0:
                totals[idx][2] += 1
                totals[idx][3] += row[9]
        file.write_bytes(encode(rows))
    assert sum(t[0] for t in totals) == manifest["mapped"]
    assert sum(t[2] for t in totals) == manifest["audit"]["streetEmpty"]["total"]
    manifest["sources"][NTA] = dict(
        name=source["name"], rows=expected, sha256=hashlib.sha256(raw).hexdigest(),
        updated=datetime.fromtimestamp(source["rowsUpdatedAt"], timezone.utc).date().isoformat(),
        frequency=source["metadata"]["custom_fields"]["Update"]["Update Frequency"])
    manifest["neighborhoods"] = dict(areas=areas, groups=groups, coverage=reasons, totals=totals)
    (folder / "manifest.json").write_text(json.dumps(manifest, separators=(",", ":"), ensure_ascii=False))
    (folder / "outlines.bin").write_bytes(encode(outlines))
    print("NTA coverage", reasons, "unassigned", totals[0])
    for i, a in enumerate(areas):
        if a["code"] in {"MN0302","MN0501"} or any(i in g["members"] for g in groups):
            print(a["code"], a["name"], totals[i])


if __name__ == "__main__":
    enrich(Path("public/data"))
