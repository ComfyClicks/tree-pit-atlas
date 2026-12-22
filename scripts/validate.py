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


index = {}
for b in range(1, 6):
    rows = read(data / f"{b}.bin")
    assert rows and len(rows) == meta["counts"][str(b)]
    c = collections.Counter()
    for r in rows:
        key = str(r[0])
        assert key not in index
        assert -74.27 < r[1] < -73.68 and 40.48 < r[2] < 40.93
        index[key] = r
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
seen = set()
counts = collections.Counter()
for path in data.glob("d*.bin"):
    for key, d in read(path).items():
        row = index.pop(key)
        assert path.name == "d" + row[-1] + ".bin"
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
