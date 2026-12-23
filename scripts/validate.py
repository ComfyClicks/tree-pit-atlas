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
        assert len(r) == 17 and r[11] == b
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
# Validate every layer independently against the shipped row index.
inv = meta["inventory"]
denominator = inv["mappedPopulated"] + inv["mappedEmpty"]
assert inv["mappedEmpty"] == a["streetEmpty"]["total"]
for status in ("Empty", "Populated"):
    assert inv["street"+status] == sum(inv.get(k+status,0) for k in ("mapped","ambiguous","outside","invalid"))
assert len(meta["benchmarks"]) == 6
for level, table in enumerate(meta["benchmarks"],11):
    buckets = collections.Counter((r[level],r[11]) for r in index.values() if r[3]==r[4]==0)
    approx = collections.Counter((r[level],r[11]) for r in index.values() if r[3]==r[4]==0 and r[9])
    all_counts = collections.Counter()
    for key, parts in table.items():
        assert len(parts)==len(set(p[0] for p in parts))
        for b,e,t,q,eq in parts:
            assert 1 <= b <= 5 and 0<=eq<=q<=t and eq<=e<=t and e-eq<=t-q
            assert buckets.pop((int(key),b),0)==e and approx.pop((int(key),b),0)==eq
            all_counts[b]+=t
    assert not buckets and not approx and sum(all_counts.values())==denominator
    assert all(all_counts[b]==meta["benchmarks"][0][str(b)][0][2] for b in range(1,6))
    assert sum(p[3] for parts in table.values() for p in parts)==inv["approxEmpty"]+inv["approxPopulated"]
    if level<13:
        continue
    layer=meta["layers"][level-13]
    assert layer["column"]==level
    shapes=read(data/(layer["source"]+".bin"))
    assert shapes.keys()==layer["areas"].keys()
    assert len(shapes)==meta["sources"][layer["source"]]["rows"]
    assert set(table)<=set(shapes)|{"0"}
    assert sum(r[level]==0 for r in index.values())==sum(layer["mapped"].values())
    assert sum(p[2] for p in table.get("0",[]))==sum(layer["benchmark"].values())
    assert all(not r[level] or r[11] in layer["areas"][str(r[level])] for r in index.values())
    for polygons in shapes.values():
        assert polygons and all(len(r)>=4 and r[0]==r[-1] and all(-74.4<x<-73.5 and 40.4<y<41 for x,y in r) for poly in polygons for r in poly)
    print(layer["label"],len(shapes),"districts",denominator,"inventory",layer["benchmark"])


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

# Refuse stale field assets after an inventory refresh.
import hashlib

field = root / "field"
context = json.loads((field / "context.json").read_bytes())
snapshot = json.loads((field / "changes.json").read_bytes())
review = json.loads((field / "review.json").read_bytes())
forest = json.loads((root / "forest/summary.json").read_bytes())
now = snapshot["now"]
assert all(forest["cutoff"] == meta["sources"][key]["updated"] for key in ("hn5i-inap","4pt5-3vv4","bdjm-n7q4"))
assert review["inspectionSource"]["updated"]==forest["cutoff"]
from overview import encode
assert encode(root/"forest")==gzip.decompress((root/"forest/overview.bin").read_bytes())
assert bool(snapshot["prior"]) == bool(snapshot["delta"])
assert all(meta["sources"][k][f] == v for k,s in now["sources"].items() for f,v in s.items())
assert all(forest["digests"][k] == v for k,v in now["forestInputs"].items())
assert now["codes"] == [n["code"] for n in areas]
assert set(now["codes"][1:]) == set(context["nta"])
assert len({d["id"] for d in context["cd"]}) == len(context["cd"]) == 59
assert context["hashes"]["nta.geojson"] == meta["sources"]["9nt8-h7nd"]["sha256"]
assert context["hashes"]["LICENSE"] == hashlib.sha256((field / "Health-LICENSE.txt").read_bytes()).hexdigest()
assert len(now["totals"]) == len(areas)
assert [t[0] for t in now["totals"]] == [review["totals"].get(str(i),0) for i in range(len(areas))]
assert list(map(sum, zip(*now["totals"]))) == [
    meta["inventory"]["mappedEmpty"], meta["inventory"]["mappedPopulated"], forest["counts"]["living"]
]
linked = set()
for b in range(1,6):
    evidence = read(field / f"review-{b}.bin")
    rows = (r for r in read(data / f"{b}.bin") if r[4] == 0)
    for r, (oid, inspected, trees, observations) in zip(rows, evidence, strict=True):
        assert oid == r[0] and inspected <= meta["sources"]["4pt5-3vv4"]["updated"]
        assert bool(inspected) == bool(observations)
        assert len({i[0] for i in observations}) == len(observations)
        for tid, edited in trees:
            assert tid not in linked and r[3] == 0 and r[5] & 16
            linked.add(tid)
assert len(linked) == forest["counts"]["conflictLiving"]
print("Verified field joins, context, dated inventories and living links", len(linked))
