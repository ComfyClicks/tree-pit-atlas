"""Build the optional maps and recorded-activity aggregates offline from full public exports."""
from collections import Counter, defaultdict
from datetime import date, datetime, timezone
import gzip
import hashlib
import json
from pathlib import Path
import re
import shutil
import struct

import numpy as np
from shapely import from_wkt
from shapely.geometry import shape
from activity import rows, removals, gid, CUTOFF, META
from districts import inventory, features, unique, classify
from fetch import DISTRICTS, NTA, IDS, RAW
from neighborhoods import encode

ROOT = Path("public/data")
OUT = RAW / "forest-stage"
CONDITIONS = ["Excellent", "Good", "Fair", "Poor", "Critical"]
PACK = struct.Struct("<iiIIHHBBBBBB")
FIRST = "2015-01-01"


def inputs():
    checks = {}
    for k in [IDS[i] for i in [0,1,2,3,5,6]] + [NTA,*DISTRICTS]:
        name = {IDS[6]:"boroughs.json", NTA:"nta.geojson"}.get(k, k+(".geojson" if k in DISTRICTS else ".full"))
        with (RAW/name).open("rb") as f:
            checks[k] = hashlib.file_digest(f,"sha256").hexdigest()
        stamp = json.loads((RAW/(k+".json")).read_text())["rowsUpdatedAt"]
        day = datetime.fromtimestamp(stamp,timezone.utc).date().isoformat()
        assert day == META[k]["updated"], (k,day)
        if k not in (IDS[2], IDS[3], IDS[5]):
            assert checks[k] == META[k]["sha256"], k
    return checks


def taxon(label):
    scientific = label.replace("–", "-").split(" - ")[0].strip().replace("×","x")
    m = re.match(r"^([A-Za-z]+)\s+(x\s+)?([A-Za-z-]+)\b", scientific)
    if not m or m[3].lower() in ("spp","sp","x","hybrid","var","unknown"):
        return ""
    return m[1].capitalize()+" "+("× " if m[2] else "")+m[3].lower()


def geography(x,y,meta):
    codes = {v["code"]: i for i,v in enumerate(meta["neighborhoods"]["areas"])}
    nta = {codes[f["properties"]["nta2020"]]:shape(f["geometry"]) for f in features(RAW/"nta.geojson")}
    ids = [unique(classify(x,y,nta))]
    areas = {}
    for col,(src,(_,field)) in enumerate(DISTRICTS.items(),13):
        fs = features(RAW/(src+".geojson"))
        shapes = {int(f["properties"][field]):shape(f["geometry"]) for f in fs}
        ids.append(unique(classify(x,y,shapes)))
        for f in fs:
            prop = f["properties"]
            # NYC DCP shoreline-clipped shape area in square US survey feet.
            a = float(prop["shape_area"]) * (1200/3937)**2 / 1e6
            areas[str(col)+"-"+str(int(prop[field]))] = round(a,5)
    for level in range(13,17):
        area = sum(v for k,v in areas.items() if k.startswith(str(level)+"-"))
        assert 750 < area < 820, area
    return np.array(ids,dtype=int).T, areas


def parents(oid,b,meta):
    index = {int(o):i for i,o in enumerate(oid)}
    space, street = {}, np.zeros(len(oid),dtype=int)
    for g,o,p,boro in rows(IDS[0], "GlobalID OBJECTID PhysicalID Borough"):
        i = index.get(int(o))
        if i is None:
            continue
        assert gid(g) and gid(g) not in space
        space[gid(g)] = i
        p = p.replace(",","").strip()
        if p.isdecimal() and (not boro or boro == meta["boros"][b[i]]):
            street[i] = int(p)
    assert len(space)==len(oid)
    return space, street


def trees(space, empty, approx, cutoff=CUTOFF):
    removed, audit = removals(cutoff)
    live, events, labels = [], [], defaultdict(Counter)
    counts = Counter()
    ids, objects = set(), set()
    for g,o,pg,st,health,label,pl in rows(IDS[1],"GlobalID OBJECTID PlantingSpaceGlobalID TPStructure TPCondition GenusSpecies PlantedDate"):
        key = gid(g)
        assert key and key not in ids and int(o)>0 and int(o) not in objects
        ids.add(key)
        objects.add(int(o))
        i = space.get(gid(pg))
        if i is None:
            continue
        counts["linked"]+=1
        planted = pl[:10]
        finished = removed.get(key)
        if planted and FIRST<=planted<=cutoff.isoformat():
            events.append((i,date.fromisoformat(planted).year,0))
        if finished and (not planted or planted < finished):
            events.append((i,date.fromisoformat(finished).year,1))
        if st != "Full":
            counts["otherStructure"]+=1
        elif health not in CONDITIONS:
            counts[health or "Missing"]+=1
        elif finished and (not planted or planted <= finished):
            counts["removalConflict"]+=1
        else:
            latin = taxon(label)
            common = label.replace("–","-").partition(" - ")[2].strip()
            labels[latin][common]+=1
            live.append((i,int(o),latin,CONDITIONS.index(health)+1))
            counts["living"]+=1
            counts["approxLiving"]+=int(approx[i])
            counts["conflictLiving"]+=int(empty[i])
            counts["unknownSpecies"]+=int(not latin)
    assert not removed.keys()-ids
    names = [["","Unresolved"]]+[[k,v.most_common(1)[0][0]] for k,v in sorted(labels.items()) if k]
    ix = {s[0]:j for j,s in enumerate(names)}
    live = [(i,o,ix[name],c) for i,o,name,c in live]
    return live, events, names, dict(counts), audit


def segments(br, street, empty, live, approx, coords, geos):
    from csv import DictReader
    roads = {}
    with (RAW/(IDS[3]+".full")).open() as src:
        for n,r in enumerate(DictReader(src),1):
            p,b = r["PHYSICALID"].strip().replace(",",""), r["Borough Code"]
            if not p.isdecimal() or int(p)==0 or b not in list("12345"):
                continue
            key = (int(b),int(p))
            good = (r["RW_TYPE"]=="1" and r["STATUS"]=="2" and not r["NONPED"] and
                    r["Full Street Name"] and not re.search(r"\b(EXPY|PKWY|HWY|EXPRESSWAY|RAMP|BRIDGE|TUNNEL|HIGHWAY|PARKWAY|THRUWAY|INTERSTATE|FDR DR)\b",r["Full Street Name"]))
            roads[key] = (r["Full Street Name"],r["the_geom"]) if good and key not in roads else None
    assert n == META[IDS[3]]["rows"]
    beds = defaultdict(list)
    for i,p in enumerate(street):
        k = int(br[i]),int(p)
        if p and roads.get(k):
            beds[k].append(i)
    lines = []
    for (b,p),idx in sorted(beds.items()):
        if len(idx)<4:
            continue
        name,wkt = roads[b,p]
        shape0 = from_wkt(wkt)
        if len(shape0.geoms)!=1:
            continue
        points = np.array(shape0.geoms[0].coords)[:,:2]
        scale = [111320*np.cos(np.deg2rad(points[0,1])),111050]
        length = float(np.linalg.norm(np.diff(points,axis=0)*scale,axis=1).sum())
        if not 60 <= length <= 450:
            continue
        # Exclude uncertain matches, mixed geographies and remote point outliers.
        if approx[idx].all() or np.any(geos[idx]!=geos[idx[0]]):
            continue
        exact = coords[idx][~approx[idx]]
        if len(exact)<2:
            continue
        a = points[:-1]*scale
        d = np.diff(points,axis=0)*scale
        u = exact[:,None,:]*scale-a
        t = np.clip((u*d).sum(axis=2)/np.maximum((d*d).sum(axis=1),1e-12),0,1)
        if np.linalg.norm(u-t[:,:,None]*d,axis=2).min(axis=1).max()>38:
            continue
        lines.append([b,p,name,round(length,1),len(idx),int(live[idx].sum()),int(empty[idx].sum()),
                      int(approx[idx].sum()),*geos[idx[0]].tolist(),points.round(6).tolist()])
    return lines


def build():
    meta = json.loads((ROOT/"manifest.json").read_text())
    stats, oid, empty, x, y, b, approx = inventory(meta)
    assert stats == meta["inventory"]
    geos, areas = geography(x,y,meta)
    space, links = parents(oid,b,meta)
    print("All geography assigned", len(space),flush=True)
    checks = inputs()
    trees0, events, names, counts, audit = trees(space,empty,approx)
    del space
    print(counts,audit,len(names),flush=True)
    living = np.bincount([i for i,*_ in trees0], minlength=len(x))
    coords = np.column_stack((x,y))
    lines = segments(b,links,empty,living,approx,coords,geos)
    print("Segments",len(lines),flush=True)
    timeline = Counter()
    for i,yr,kind in events:
        timeline[(int(b[i]),*geos[i].tolist(),yr,kind,int(approx[i]))]+=1
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    (OUT/"streets.bin").write_bytes(encode(lines))
    (OUT/"activity.bin").write_bytes(encode([list(k)+[v] for k,v in sorted(timeline.items())]))
    partitions = {i:bytearray() for i in range(1,6)}
    def point(i,o=0,s=0,c=0):
        flags = int(approx[i]) + 2*int(empty[i]) + 4*int(living[i]>0)
        partitions[b[i]].extend(PACK.pack(round(x[i]*1e6),round(y[i]*1e6),oid[i],o,s,*geos[i],flags,c))
    for i in np.flatnonzero(empty):
        point(i)
    for entry in trees0:
        point(*entry)
    sizes = {}
    for k,buf in partitions.items():
        sizes[k]=len(buf)//PACK.size
        (OUT/f"{k}.bin").write_bytes(gzip.compress(buf,6,mtime=0))
    assert sum(sizes.values()) == int(empty.sum())+counts["living"]
    counts.update(empty=int(empty.sum()), sharedSpaces=int((empty & (living>0)).sum()),
                  liveSpaces=int((living>0).sum()), multi=int((living>1).sum()))
    summaries = {}
    for j,layer in enumerate(meta["layers"]):
        for key in layer["areas"]:
            select = np.flatnonzero(geos[:,j+1]==int(key))
            total = len(select)
            e = int(empty[select].sum())
            parts = meta["benchmarks"][j+2][key]
            assert [e,total] == [sum(p[j] for p in parts) for j in (1,2)]
            summaries[f"{j+13}-{key}"] = [int(living[select].sum()),e,total]
    report = dict(cutoff=CUTOFF.isoformat(),digests=checks,conditions=CONDITIONS,names=names,counts=counts,audit=audit,
                  sizes=sizes,areas=areas,districts=summaries,streets=len(lines),
                  annual={str(t):dict(sorted(Counter(y for _,y,k in events if k==t).items())) for t in [0,1]})
    (OUT/"summary.json").write_text(json.dumps(report,separators=(",",":"),ensure_ascii=False)+"\n")
    from overview import write
    write(OUT)
    target = Path("public/forest")
    if target.exists():
        shutil.rmtree(target)
    OUT.rename(target)
    print(counts,report["annual"])


if __name__ == "__main__":
    build()
