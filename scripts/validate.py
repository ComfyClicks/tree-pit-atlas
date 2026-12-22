"""Independent checks over the files a static host would actually serve."""

from pathlib import Path
import sys, gzip, json, collections

root = Path(sys.argv[1])
files = [p for p in root.rglob("*") if p.is_file()]
assert (root / "index.html").exists() and len(files) <= 20000
largest = max(files, key=lambda p: p.stat().st_size)
assert largest.stat().st_size <= 25 * 1024 * 1024
print(
    "Files",
    len(files),
    "bytes",
    sum(p.stat().st_size for p in files),
    "largest",
    largest,
    largest.stat().st_size,
)
data = root / "data"
meta = json.loads((data / "manifest.json").read_text())


def read(f):
    return json.loads(gzip.decompress(f.read_bytes()))


geo = meta["neighborhoods"]
areas = geo["areas"]
assert len(areas) == len(set(a["code"] for a in areas)) == meta["sources"]["9nt8-h7nd"]["rows"] + 1
outlines = read(data / "outlines.bin")
assert len(areas) == len(outlines)
for area in outlines[1:]:
    assert area
    for poly in area:
        for ring in poly:
            assert len(ring) >= 4 and ring[0] == ring[-1]
            assert all(-74.4 < x < -73.5 and 40.4 < y < 41 for x, y in ring)
totals = [[0]*4 for a in areas]
index = {}
cross = 0
for b in range(1, 6):
    rows = read(data / f"{b}.bin")
    assert rows and len(rows) == meta["counts"][str(b)]
    c = collections.Counter()
    for r in rows:
        key = str(r[0])
        assert key not in index
        assert -74.27 < r[1] < -73.68 and 40.48 < r[2] < 40.93
        index[key] = r
        assert len(r) == 13 and r[11] == b
        n = r[12]
        assert 0 <= n < len(areas) and (not n or b in areas[n]["boroughs"])
        cross += int(bool(n) and areas[n]["borough"] != b)
        is_empty = r[3] == r[4] == 0
        for col, value in enumerate([1, r[9], is_empty, is_empty*r[9]]):
            totals[n][col] += value
        if r[3] == r[4] == 0:
            c["emptyStreet"] += 1
        if r[9]:
            c["approximate"] += 1
    assert c["emptyStreet"] > 0
    print(meta["boros"][b], len(rows), dict(c))
a = meta["audit"]
beds = a["beds"]
assert (
    len(index)
    == meta["mapped"]
    == sum(a["status"].values())
    - a["status"]["Populated"]
    - beds.get("outsideLand", 0)
    - beds.get("invalidGeometry", 0)
    - beds.get("ambiguousInScope", 0)
)
assert totals == geo["totals"]
assert cross == geo["coverage"].get("crossBorough", 0)
assert len(index) - totals[0][0] == geo["coverage"]["matched"]
assert sum(t[2] for t in totals) == a["streetEmpty"]["total"]
assert sum(t[3] for t in totals) == a["streetEmpty"]["approximate"]
for group in geo["groups"]:
    ids = group["members"]
    assert len(set(ids)) == len(ids) and all(ids)
    assert len({areas[i]["borough"] for i in ids}) == 1
print("Neighborhoods", geo["coverage"], "unassigned", totals[0])
seen = set()
counts = collections.Counter()
for path in data.glob("d*.bin"):
    for key, d in read(path).items():
        row = index.pop(key)
        assert path.name == "d" + row[10] + ".bin"
        assert d["gid"] not in seen
        seen.add(d["gid"])
        assert bool(row[5] & 32) == (
            not any(d[k] for k in ("trees", "inspections", "orders"))
        )
        for kind in ("trees", "orders", "inspections"):
            assert len(d[kind]) == len(set(v[0] for v in d[kind]))
            counts[kind] += len(d[kind])
        for order in d["orders"]:
            assert not order[8] or order[8] in {v[5] for v in d["inspections"]}
            if order[8]:
                counts["indirect"] += 1
assert not index
for k, i in zip(
    ["trees", "orders", "inspections"], ["hn5i-inap", "bdjm-n7q4", "4pt5-3vv4"]
):
    assert counts[k] == a[i]["mappedChildRows"]
assert counts["indirect"] == a["bdjm-n7q4"]["mappedViaInspection"]
print("Verified all records, histories and inspection links", counts)
