"""District joins and fixed benchmark counts. No populated point leaves this script."""
import csv
import gzip
import hashlib
import json
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from shapely import contains_xy, intersects_xy, prepare
from shapely.geometry import mapping, shape
from fetch import DISTRICTS, RAW, IDS
from neighborhoods import encode


def classify(x, y, shapes, strict=False):
    """One polygon per point. Treat unresolved boundary ties as unassigned."""
    result = np.zeros(len(x), dtype=np.int16)
    for key, geom in shapes.items():
        west, south, east, north = geom.bounds
        candidates = np.flatnonzero((x >= west) & (x <= east) & (y >= south) & (y <= north))
        prepare(geom)
        test = contains_xy if strict else intersects_xy
        hit = candidates[test(geom, x[candidates], y[candidates])]
        result[hit] = np.where(result[hit] == 0, key, -1)
    return result


def unique(result):
    return np.maximum(result, 0)


def audit(result):
    return dict(outside=int(np.count_nonzero(result == 0)), ambiguous=int(np.count_nonzero(result < 0)))


def features(file):
    geo = json.loads(file.read_bytes())
    assert geo["crs"]["properties"]["name"].endswith("CRS84")
    return geo["features"]


def eligible(site, status):
    return site == "Street" and status in ("Empty", "Populated")


def inventory(meta):
    snapshot = meta["sources"][IDS[0]]
    file = RAW / (IDS[0] + ".full")
    with file.open("rb") as src:
        assert hashlib.file_digest(src, "sha256").hexdigest() == snapshot["sha256"]
    def rows():
        with file.open(encoding="utf-8-sig", newline="") as f:
            rd = csv.reader(f, strict=True)
            header = next(rd)
            fields = [header.index(c) for c in ["GlobalID", "OBJECTID", "PSSite", "PSStatus", "Geometry", "Longitude", "Latitude"]]
            for row in rd:
                assert len(row) == len(header)
                yield tuple(row[k] for k in fields)
    def normalize(gid):
        return gid.strip().strip("{}").upper()
    ids = Counter(normalize(r[0]) for r in rows())
    assert sum(ids.values()) == snapshot["rows"]
    counts = Counter()
    status = Counter()
    seen = set()
    data = np.zeros((snapshot["rows"], 6), dtype=float)
    n = 0
    for gid, oid, site, state, wkt, lon, lat in rows():
        status[state] += 1
        if not eligible(site, state):
            continue
        counts["street" + state] += 1
        if not normalize(gid) or ids[normalize(gid)] != 1:
            counts["ambiguous" + state] += 1
            continue
        assert oid and int(oid) not in seen
        seen.add(int(oid))
        pt = re.fullmatch(r"POINT\s*\(([-\d.]+) ([-\d.]+)\)", wkt)
        if not pt:
            counts["invalid" + state] += 1
            continue
        data[n] = [int(oid), state == "Empty", *map(float, pt.groups()), float(lon or 0), float(lat or 0)]
        n += 1
    assert status == meta["audit"]["status"]
    del ids, seen
    bounds = {int(f["properties"]["borocode"]): shape(f["geometry"]) for f in features(RAW / "boroughs.json")}
    oid, empty, x, y, lon, lat = data[:n].T
    borough = classify(x, y, bounds, True)
    approx = borough == 0
    x[approx], y[approx] = lon[approx], lat[approx]
    borough[approx] = classify(x[approx], y[approx], bounds, True)
    valid = borough > 0
    for key, flag in (("Empty", 1), ("Populated", 0)):
        mask = empty == flag
        counts["outside" + key] = int(np.count_nonzero(mask & ~valid))
        counts["approx" + key] = int(np.count_nonzero(mask & valid & approx))
        counts["mapped" + key] = int(np.count_nonzero(mask & valid))
    print("Inventory", counts, flush=True)
    # Use the exact published rounding convention for district and NTA overlays.
    rounded = lambda a: np.fromiter((round(float(v), 6) for v in a[valid]), float)
    return counts, oid[valid].astype(int), empty[valid].astype(bool), rounded(x), rounded(y), borough[valid], approx[valid]


def aggregate(ids, borough, empty, approx):
    # A compact partition for each geographic ID, then each borough portion.
    key = ids * 10 + borough
    counts = [np.bincount(key, weights=w) for w in (empty, None, approx, empty & approx)]
    result = {}
    for i in np.flatnonzero(counts[1]):
        result.setdefault(int(i // 10), []).append([int(i % 10), *[int(c[i]) for c in counts]])
    assert sum(p[2] for group in result.values() for p in group) == len(empty)
    return result


def districts(folder):
    meta = json.loads((folder / "manifest.json").read_text())
    for key, name in [(IDS[-1], "boroughs.json"), ("9nt8-h7nd", "nta.geojson")]:
        assert hashlib.sha256((RAW / name).read_bytes()).hexdigest() == meta["sources"][key]["sha256"]
    stats, oid, empty, x, y, b, approx = inventory(meta)
    shards = [json.loads(gzip.decompress((folder / f"{k}.bin").read_bytes())) for k in range(1, 6)]
    rows = [r for shard in shards for r in shard]
    rx, ry = np.array([(r[1], r[2]) for r in rows]).T
    mapped = {r[0]: r for r in rows if r[3] == r[4] == 0}
    assert len(mapped) == np.count_nonzero(empty) == meta["audit"]["streetEmpty"]["total"]
    codes = {a["code"]: i for i, a in enumerate(meta["neighborhoods"]["areas"])}
    ntas = {codes[f["properties"]["nta2020"]]: shape(f["geometry"]) for f in features(RAW / "nta.geojson")}
    area = unique(classify(x, y, ntas))
    ii = np.flatnonzero(empty)
    for i in ii:
        r = mapped[oid[i]]
        assert (r[1], r[2], r[9], r[11], r[12]) == (x[i], y[i], approx[i], b[i], area[i])
    groups = [aggregate(k, b, empty, approx) for k in (b, area)]
    layers = []
    for col, (src, (label, field)) in enumerate(DISTRICTS.items(), 13):
        raw = RAW / (src + ".geojson")
        metadata = json.loads((RAW / (src + ".json")).read_bytes())
        fs = features(raw)
        shapes = {int(f["properties"][field]): shape(f["geometry"]) for f in fs}
        assert len(shapes) == len(fs) == int(json.loads((RAW / (src + ".count")).read_bytes())[0]["count"])
        assert all(0 < i < 1000 for i in shapes)
        outlines = {}
        for key, g in shapes.items():
            w, s, e, n = g.bounds
            assert g.is_valid and -74.4 < w < e < -73.5 and 40.4 < s < n < 41
            display = g.simplify(.00009)
            polygons = [display] if display.geom_type == "Polygon" else display.geoms
            outlines[key] = [[[[round(lon,6),round(lat,6)] for lon,lat in ring]
                              for ring in mapping(poly)["coordinates"]] for poly in polygons]
        (folder / (src + ".bin")).write_bytes(encode(outlines))
        ids = classify(x, y, shapes)
        index = classify(rx, ry, shapes)
        for r, number in zip(rows, unique(index)):
            r[col:] = [int(number)]
        assert np.array_equal(unique(ids[ii]), [mapped[oid[i]][col] for i in ii])
        parts = aggregate(unique(ids), b, empty, approx)
        groups.append(parts)
        areas = {num: set(p[0] for p in parts.get(num, [])) for num in sorted(shapes)}
        for r in rows:
            if r[col]:
                areas[r[col]].add(r[11])
        layer = dict(label=label, source=src, areas={i:sorted(v) for i,v in areas.items()},
                     column=col, mapped=audit(index), benchmark=audit(ids))
        layers.append(layer)
        version = re.search(r"Current version:\s*(\w+)",metadata["description"])
        meta["sources"][src] = dict(name=metadata["name"], rows=len(fs), field=field,
            updated=datetime.fromtimestamp(metadata["rowsUpdatedAt"],timezone.utc).date().isoformat(),
            version=version[1] if version else "", frequency=metadata["metadata"]["custom_fields"]["Update"]["Update Frequency"],
            sha256=hashlib.sha256(raw.read_bytes()).hexdigest())
        print(label, len(shapes), "mapped", layer["mapped"], "benchmark", layer["benchmark"],
              "cross", sum(len(v)>1 for v in areas.values()), flush=True)
    meta["layers"] = layers
    meta["benchmarks"] = groups
    meta["inventory"] = stats
    for k, shard in enumerate(shards, 1):
        (folder / f"{k}.bin").write_bytes(encode(shard))
    (folder/"manifest.json").write_text(json.dumps(meta,separators=(",",":"),ensure_ascii=False))


if __name__ == "__main__":
    districts(Path("public/data"))
