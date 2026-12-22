"""Build the public index without ever multiplying child rows."""

import csv, json, gzip, re, hashlib, shutil
from collections import Counter, defaultdict
from pathlib import Path
from datetime import date, datetime, timezone
from shapely import prepare, contains_xy
from shapely.geometry import shape, mapping
from fetch import IDS, RAW
from neighborhoods import enrich
from districts import districts

PS, TP, WO, CL, BP, INS, BB = IDS
OUT = RAW / "stage"
BOROS = ["Unknown", "Manhattan", "Bronx", "Brooklyn", "Queens", "Staten Island"]
STATUS = ["Empty", "Empty - DNP", "Retired", "Retired - DNP"]
SITE = ["Street", "Park", ""]


def dump(file, obj):
    b = json.dumps(obj, separators=(",", ":"), ensure_ascii=False).encode()
    (OUT / file).write_bytes(
        gzip.compress(b, 6, mtime=0) if file.endswith(".bin") else b
    )


def day(s):
    if not s or s in ("NaT", "None", "NULL"):
        return ""
    if s[4:5] == " ":
        return datetime.strptime(s[:11], "%Y %b %d").date().isoformat()
    s = s[:10]
    if "/" in s:
        s = s[6:10] + "-" + s[:2] + "-" + s[3:5]
    return date.fromisoformat(s).isoformat()


def uid(s):
    return s.strip().strip("{}").upper()


def physical(s):
    p = s.replace(",", "").strip()
    return int(p) if p.isdecimal() else None


def flags(status, trees, orders, inspections=()):
    # Independent, overlapping evidence. Neither closure nor creation means completion.
    result = 128 if inspections else 0 if trees or orders else 32
    for _, structure, _, _, planted, *_ in trees:
        if planted:
            result |= 2
        if status < 2 and structure in ("Full", "Stump", "Shaft", "Stump - Uprooted"):
            result |= 16
    for _, kind, state, finished, *_ in orders:
        if state in ("Open", "Pending", "In Process"):
            result |= 1
            if kind.startswith("Tree Plant-"):
                result |= 256
        if finished and state != "Cancel":
            if kind.startswith("Tree Plant-"):
                result |= 2
            if kind.startswith(("Tree Removal", "Stump Removal")):
                result |= 4
        if state == "Closed":
            result |= 8
        if state == "Cancel":
            result |= 64
    return result


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    audit = {}
    sources = {}
    for i in IDS:
        m = json.loads((RAW / (i + ".json")).read_text())
        file = RAW / ("boroughs.json" if i == BB else i + ".full")
        with file.open("rb") as f:
            digest = hashlib.file_digest(f, "sha256").hexdigest()
        sources[i] = dict(
            name=m["name"],
            updated=datetime.fromtimestamp(
                m["rowsUpdatedAt"], timezone.utc
            ).isoformat()[:10],
            frequency=m["metadata"]["custom_fields"]["Update"]["Update Frequency"],
            sha256=digest,
            rows=5
            if i == BB
            else int(json.loads((RAW / (i + ".count")).read_text())[0]["count"]),
        )

    def rows(i, columns):
        with open(RAW / (i + ".full"), encoding="utf-8-sig", newline="") as f:
            rd = csv.reader(f, strict=True)
            h = next(rd)
            idx = [h.index(c) for c in columns.split("|")]
            n = 0
            for row in rd:
                if len(row) != len(h):
                    raise ValueError((i, n, "row width"))
                n += 1
                yield [row[j] for j in idx]
            if n != sources[i]["rows"]:
                raise ValueError((i, n, "count mismatch", sources[i]["rows"]))
            print(i, n, flush=True)

    bounds = {}
    simple = []
    for f in json.loads((RAW / "boroughs.json").read_text())["features"]:
        b = int(f["properties"]["borocode"])
        assert BOROS[b] == f["properties"]["boroname"]
        g = shape(f["geometry"])
        prepare(g)
        bounds[b] = g
        simple.append(
            dict(
                type="Feature",
                properties={"id": b},
                geometry=mapping(g.simplify(0.00022)),
            )
        )
    assert len(bounds) == 5
    dump("boroughs.json", dict(type="FeatureCollection", features=simple))

    def streetindex(i, cols):
        c = Counter()
        d = {}
        counts = Counter()
        seasons = Counter()
        for raw, b, *v in rows(i, cols):
            k = physical(raw)
            if not k or b not in list("12345"):
                c["zero" if k == 0 else "missingOrInvalid"] += 1
                continue
            key = int(b), k
            counts[key] += 1
            d[key] = v if counts[key] == 1 else None
            if i == BP:
                seasons.update(v)
        c.update(
            unique=sum(n == 1 for n in counts.values()),
            duplicateKeys=sum(n > 1 for n in counts.values()),
            duplicateRows=sum(n for n in counts.values() if n > 1),
        )
        audit[i] = c
        if seasons:
            audit["seasons"] = seasons
        return d

    streets = streetindex(CL, "PHYSICALID|Borough Code|Full Street Name")
    blocks = streetindex(BP, "PHYSICALID|BOROUGHCODE|SurveySeas|PlntSeas")
    allids = Counter(uid(row[0]) for row in rows(PS, "GlobalID"))
    beds = {}
    index = defaultdict(list)
    counts = Counter()
    statuscounts = Counter()
    audit["beds"] = counts
    audit["status"] = statuscounts
    for row in rows(
        PS,
        "GlobalID|OBJECTID|Borough|PSStatus|PSSite|Geometry|Number|Street|ParkName|CrossStreet1|CrossStreet2|PhysicalID|PlantingSpaceOnStreet|CommunityBoard|Postcode|CreatedDate|UpdatedDate|Jurisdiction|Longitude|Latitude",
    ):
        (
            gid,
            oid,
            boro,
            status,
            site,
            wkt,
            num,
            street,
            park,
            first,
            last,
            raw,
            on,
            cb,
            zip_,
            made,
            updated,
            jur,
            lon,
            lat,
        ) = row
        gid = uid(gid)
        statuscounts[status] += 1
        if not gid or allids[gid] > 1:
            counts["ambiguousRows"] += 1
            if status != "Populated":
                counts["ambiguousInScope"] += 1
            continue
        if status == "Populated":
            continue
        match = re.fullmatch(r"POINT\s*\(([-\d.]+) ([-\d.]+)\)", wkt)
        if not match:
            counts["invalidGeometry"] += 1
            continue
        x, y = map(float, match.groups())
        b = next((b for b, g in bounds.items() if contains_xy(g, x, y)), 0)
        approx = not b
        if not b:
            try:
                x, y = float(lon), float(lat)
            except ValueError:
                pass
            b = next((b for b, g in bounds.items() if contains_xy(g, x, y)), 0)
            if not b:
                counts["outsideLand"] += 1
                continue
            counts["approximate"] += 1
        src = "reported" if boro == BOROS[b] else "inferred" if not boro else "mismatch"
        counts[src] += 1
        sid = physical(raw)
        key = b, sid
        cl = streets.get(key) if sid and src != "mismatch" else None
        bp = blocks.get(key) if cl else None
        counts[
            "matchedSegment"
            if cl
            else "zero"
            if sid == 0
            else "missingPhysical"
            if sid is None
            else "unmatchedOrAmbiguous"
        ] += 1
        if bp:
            counts["blockMatch"] += 1
            bp = [s if re.fullmatch(r"(Spring|Fall)\d{2}", s) else "" for s in bp]
            if any(bp):
                counts["datedContext"] += 1
        tile = str(int((x + 75) * 50)) + "-" + str(int((y - 40) * 50))
        title = (
            (" ".join([num, street]).strip() if street else "")
            or park
            or on
            or (cl and cl[0])
            or "Unnamed space"
        )
        item = [
            int(oid),
            round(x, 6),
            round(y, 6),
            STATUS.index(status),
            SITE.index(site),
            0,
            day(updated),
            title,
            zip_.split(".")[0],
            int(approx),
            tile,
        ]
        index[b].append(item)
        beds[gid] = (
            item,
            dict(
                gid=gid,
                borough=boro,
                board=cb,
                on=on,
                park=park,
                cross=[first, last],
                pid=sid,
                segment=cl and cl[0],
                seasons=bp,
                created=day(made),
                jurisdiction=jur,
                trees=[],
                orders=[],
                inspections=[],
            ),
        )
    # Inspection IDs provide an independently auditable bridge. Never use location matching.
    bridge = {}
    ic = Counter()
    audit[INS] = ic
    for iid, gid, oid, kind, state, when, closed in rows(
        INS,
        "GlobalID|PlantingSpaceGlobalID|OBJECTID|InspectionType|InspectionStatus|InspectionDate|ClosedDate",
    ):
        iid = uid(iid)
        gid = uid(gid)
        if not iid or iid in bridge:
            raise ValueError("Inspection key not unique")
        bridge[iid] = gid
        if allids.get(gid) != 1:
            ic["unresolved"] += 1
        else:
            ic["joined"] += 1
            if gid in beds:
                ic["mappedChildRows"] += 1
                beds[gid][1]["inspections"].append(
                    [oid, kind, state, day(when), day(closed), iid]
                )
    for i, cols in [
        (
            TP,
            "PlantingSpaceGlobalID|OBJECTID|TPStructure|TPCondition|GenusSpecies|PlantedDate|UpdatedDate|CreatedDate",
        ),
        (
            WO,
            "PlantingSpaceGlobalID|OBJECTID|WOType|WOStatus|ActualFinishDate|ClosedDate|CancelDate|CreatedDate|UpdatedDate|InspectionGlobalID",
        ),
    ]:
        c = Counter()
        audit[i] = c
        links = set()
        types = Counter()
        for parent, oid, kind, state, *tail in rows(i, cols):
            parent = uid(parent)
            via = ""
            if i == WO:
                iid = uid(tail.pop())
                other = bridge.get(iid)
                if parent:
                    c["directPresent"] += 1
                    if other and other != parent:
                        c["disagreement"] += 1
                        continue
                elif other:
                    via = iid
                    parent = other
                    c["viaInspection"] += 1
            if not parent:
                c["blank"] += 1
            elif parent not in allids:
                c["orphan"] += 1
            elif allids[parent] > 1:
                c["ambiguous"] += 1
            else:
                c["joined"] += 1
                links.add(parent)
                if parent in beds:
                    c["mappedChildRows"] += 1
                    d = beds[parent][1]
                    if i == TP:
                        d["trees"].append(
                            [oid, kind, state, tail[0], *map(day, tail[1:])]
                        )
                    else:
                        c["mappedViaInspection" if via else "mappedDirect"] += 1
                        d["orders"].append([oid, kind, state, *map(day, tail), via])
                    types[kind] += 1
        c["distinctParents"] = len(links)
        audit[i + "Types"] = types
    tiles = defaultdict(dict)
    summary = Counter()
    for item, d in beds.values():
        trees = d["trees"]
        orders = d["orders"]
        if trees:
            audit[TP]["mappedParents"] += 1
        if orders:
            audit[WO]["mappedParents"] += 1
        if d["inspections"]:
            ic["mappedParents"] += 1
        item[5] = flags(item[3], trees, orders, d["inspections"])
        tiles[item[-1]][item[0]] = d
        if item[3] == item[4] == 0:
            summary["total"] += 1
            summary["approximate"] += item[9]
            for j, label in enumerate(
                [
                    "open",
                    "planting",
                    "removal",
                    "closed",
                    "conflict",
                    "noLink",
                    "cancel",
                    "inspection",
                    "openPlanting",
                ]
            ):
                if item[5] & (1 << j):
                    summary[label] += 1
    assert len(index) == 5
    for b, data in index.items():
        dump(str(b) + ".bin", sorted(data))
    for tile, data in tiles.items():
        dump("d" + tile + ".bin", data)
    audit["streetEmpty"] = summary
    dump(
        "manifest.json",
        dict(
            sources=sources,
            boros=BOROS,
            counts={b: len(v) for b, v in index.items()},
            mapped=len(beds),
            audit=audit,
            tiles=len(tiles),
        ),
    )
    print(counts, summary, flush=True)
    enrich(OUT)
    districts(OUT)
    target = Path("public/data")
    if target.exists():
        shutil.rmtree(target)
    OUT.rename(target)


if __name__ == "__main__":
    main()
