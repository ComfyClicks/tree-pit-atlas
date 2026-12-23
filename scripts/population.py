"""Build NYC district profiles from official local Census extracts. Run from repo root."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from zipfile import ZipFile
import csv
import hashlib
import json
import math
import struct
import subprocess
import sys

ROOT = Path("raw/population")
TABLES = "b01001 b01002 b01003 b03002 b15003 b19001 b19013 b19025 b25001 b25003 c17002".split()
BASE = "https://www2.census.gov/"
FILES = {k: BASE + "programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/acsdt5y2024-" + k + ".dat" for k in TABLES}
BLOCKS = "tl_2024_36_tabblock20"
FILES[BLOCKS + ".zip"] = BASE + "geo/tiger/TIGER2024/TABBLOCK20/" + BLOCKS + ".zip"
FILES["council.csv"] = "https://www.nyc.gov/assets/districting/downloads/excel/NYC-Districting-Commission-Final-Plan-Block-Equivalency-Corrected-11-29-22.csv"
COUNTIES = ["061", "005", "047", "081", "085"]  # same order as the Atlas
PREFIX = {14: ("620L900US36", "622L900US36"), 15: ("610U900US36", "612U900US36"),
          16: ("5001900US36", "5101900US36")}
CITY = "1600000US3651000"
AGE = [0,5,10,15,18,20,21,22,25,30,35,40,45,50,55,60,62,65,67,70,75,80,85]
INCOME = [0,10,15,20,25,30,35,40,45,50,60,75,100,125,150,200]


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def fetch(name):
    target = ROOT / name
    if not target.exists():
        tmp = ROOT / (name + ".part")
        subprocess.run(["curl", "-fsSL", "--compressed", "--retry", "2", FILES[name], "-o", str(tmp)], check=True)
        tmp.replace(target)


def blocks():
    # TIGER/Line DBF only, no geometry conversion or GIS package needed.
    with ZipFile(ROOT / (BLOCKS + ".zip")) as z, z.open(BLOCKS + ".dbf") as f:
        count, start, size = struct.unpack("<IHH", f.read(32)[4:12])
        pos, fields = 1, {}
        for _ in range((start - 33) // 32):
            h = f.read(32)
            fields[h[:11].rstrip(b"\0").decode()] = slice(pos, pos+h[16])
            pos += h[16]
        assert pos == size
        f.seek(start)
        for _ in range(count):
            row = f.read(size)
            gid = row[fields["GEOID20"]].decode()
            if gid[2:5] in COUNTIES:
                assert row[:1] == b" " and gid.startswith("36") and len(gid)==15
                yield gid, int(row[fields["POP20"]]), int(row[fields["HOUSING20"]])


def crosswalk():
    with (ROOT / "council.csv").open() as f:
        lines = list(csv.reader(f))
    assignment = dict(lines)
    assert len(assignment) == len(lines) == 37984
    groups = defaultdict(lambda:defaultdict(lambda:[0,0]))
    for block, pop, units in blocks():
        district = int(assignment.pop(block))
        entry = groups[block[:12]][district]
        entry[0] += pop
        entry[1] += units
    assert not assignment and len(groups)==6807
    assert [sum(x[j] for g in groups.values() for x in g.values()) for j in range(2)] == [8804190,3618635]
    return groups


def read_table(name, groups):
    # Keep only the NYC place, NY county/legislative rows and NYC block groups.
    result = {}
    prefixes = tuple(p.encode() for pair in PREFIX.values() for p in pair) + (CITY.encode(), b"0500000US36", b"1500000US36")
    with (ROOT/name).open("rb") as f:
        header = next(f).decode().strip().split("|")
        assert header[1:] == [f"{name.upper()}_{field}{i:03d}" for i in range(1, len(header)//2+1) for field in "EM"]
        for line in f:
            if not line.startswith(prefixes):
                continue
            geo, data = line.rstrip(b"\r\n").split(b"|",1)
            key = geo.decode()
            if key.startswith("150") and key[9:] not in groups:
                continue
            values = [float(s) if s else -1 for s in data.split(b"|")]
            assert len(values)+1 == len(header) and key not in result
            result[key] = values
    return result


def grouped_median(counts, lower):
    # Linear interpolation in a bounded class. Never extrapolate an open-ended tail.
    assert len(counts)==len(lower) and min(counts)>=0
    half = sum(counts)/2
    for i,n in enumerate(counts):
        if n and half<=n:
            if not i or i+1==len(lower):
                return None
            return lower[i]+(lower[i+1]-lower[i])*half/n
        half -= n
    return None


def merge(tables,groups):
    result = {i:{} for i in range(1,52)}
    for gid, parts in groups.items():
        geo = "1500000US"+gid
        weights = [sum(x[i] for x in parts.values()) for i in (0,1)]
        for district,pair in parts.items():
            agg = result[district]
            for name in [*TABLES,"covered"]:
                if name in ("b19013","b01002"):
                    continue
                j = int(name.startswith(("b19","b25")) or name=="covered")
                if len(parts)==1:
                    fraction=1
                elif weights[j]:
                    fraction=pair[j]/weights[j]
                elif weights[1-j]:
                    fraction=pair[1-j]/weights[1-j]
                else:
                    assert tables["b01003"][geo][0]==tables["b25001"][geo][0]==0
                    continue
                # Suppressed aggregate dollars and the corresponding households
                # both leave the mean. The full distribution still informs the median.
                if name in ("b19025","covered") and tables["b19025"].get(geo,[-1])[0]<0:
                    continue
                row=tables["b19001" if name=="covered" else name][geo]
                dest=agg.setdefault(name, [0,-1]*(len(row)//2))
                for i in range(0,len(row),2):
                    assert row[i]>=0, (geo,name,i,row[i])
                    dest[i]+=row[i]*fraction
            if len(parts)>1:
                for j,key,src in [(0,"splitPop","b01003"),(1,"splitHH","b19001")]:
                    if weights[j]: weight=pair[j]/weights[j]
                    elif weights[1-j]:weight=pair[1-j]/weights[1-j]
                    else:continue
                    agg[key]=agg.get(key,0)+weight*tables[src][geo][0]
    return result


def summarize(rows,geo=None):
    # [value, 90% MOE]. A null MOE also covers Census-controlled estimates.
    out={"geo":geo}
    def cell(table,index=1):
        e,m=rows[table][2*index-2:2*index]
        return [e if e>=0 else None,m if m>=0 else None]
    def total(table,ids):
        values=[cell(table,i) for i in ids]
        m=[x[1] for x in values]
        return [sum(x[0] for x in values),None if None in m else math.sqrt(sum(x*x for x in m))]
    def assign(k,pair):
        out[k]=[round(v,2) if v is not None else None for v in pair]
    def share(k,pair,base):
        n,m=pair
        d,s=base
        assert d>0 and 0<=n<=d+.001,(geo,k,n,d)
        p=n/d
        moe=None
        if m is not None and s is not None:
            diff=m*m-(s*p)**2
            moe=math.sqrt(diff if diff>=0 else m*m+(s*p)**2)/d*100
        assign(k,[100*p,moe])
    pop,hh,adult,pov,housing=map(cell,("b01003","b19001","b15003","c17002","b25001"))
    for k,v in zip(("population","households","adults","assessed","units"),(pop,hh,adult,pov,housing)):
        assign(k,v)
    for t in ("b01001","b03002"):
        assert abs(pop[0]-cell(t)[0])<.001
    assert abs(hh[0]-cell("b25003")[0])<.001
    ages=[cell("b01001",i)[0]+cell("b01001",i+24)[0] for i in range(3,26)]
    income=rows["b19001"][2::2]
    assert abs(sum(ages)-pop[0])<.001 and abs(sum(income)-hh[0])<.001
    if geo:
        assign("age",cell("b01002"))
        assign("income",cell("b19013"))
    else:
        assign("age",[grouped_median(ages,AGE),None])
        value=grouped_median(income,INCOME)
        assign("income",[value*1000 if value is not None else None,None])
        out["split"]=[round(100*rows.get("splitPop",0)/pop[0],2),round(100*rows.get("splitHH",0)/hh[0],2)]
    covered=hh[0] if geo else cell("covered")[0]
    out["coverage"]=round(100*covered/hh[0],2)
    money=cell("b19025")[0]
    assign("mean",[money/covered if money is not None and covered/hh[0]>=.99 else None,None])
    for k,a,b in [("under18",3,7),("young",7,13),("middle",13,20),("older",20,26)]:
        share(k,total("b01001",[*range(a,b),*range(a+24,b+24)]),pop)
    for k,a,b in [("highschool",17,26),("college",22,26),("graduate",23,26)]:
        share(k,total("b15003",range(a,b)),adult)
    for k,i in zip(("latino","white","black","native","asian","pacific","other","multiple"),(12,3,4,5,6,7,8,9)):
        share(k,cell("b03002",i),pop)
    for k,a,b in [("low",2,7),("lower",7,11),("mid",11,14),("upper",14,17),("top",17,18)]:
        share(k,total("b19001",range(a,b)),hh)
    share("poverty",total("c17002",[2,3]),pov)
    share("renter",cell("b25003",3),hh)
    share("owner",cell("b25003",2),hh)
    share("occupied",hh,housing)
    return out


def build():
    groups=crosswalk()
    tables={t:read_table(t,groups) for t in TABLES}
    def direct(g):
        return summarize({t:data[g] for t,data in tables.items()},g)
    records={"city":direct(CITY),**{f"b{i}":direct("0500000US36"+n) for i,n in enumerate(COUNTIES,1)}}
    for i,r in merge(tables,groups).items():
        records[f"13-{i}"]=summarize(r)
    meta=json.loads(Path("public/data/manifest.json").read_text())
    for layer in meta["layers"][1:]:
        col=layer["column"]
        full,part=PREFIX[col]
        keys=defaultdict(list)
        for geo in tables["b01003"]:
            if geo.startswith(part):
                keys[int(geo[len(part):-3])].append(geo)
        assert {i for i,v in keys.items() if any(g[-3:] in COUNTIES for g in v)}==set(map(int,layer["areas"]))
        for i in map(int,layer["areas"]):
            inside=[g for g in keys[i] if g[-3:] in COUNTIES]
            geo=full+str(i).zfill(2 if col==16 else 3)
            if len(inside)!=len(keys[i]):
                assert len(inside)==1
                geo=inside[0]
            r=direct(geo)
            assert r["population"][0]==sum(tables["b01003"][g][0] for g in inside)
            records[f"{col}-{i}"]=r
    for level in range(13,17):
        districts=[r for k,r in records.items() if k.startswith(str(level)+"-")]
        for metric in ("population","households","adults","assessed","units"):
            n=sum(d[metric][0] for d in districts)
            print(level,metric,round(n,2),records['city'][metric][0])
            assert abs(n-records['city'][metric][0])<1
    release=dict(period="2020–2024",sources={k:digest(ROOT/k) for k in FILES},profiles=records)
    Path("data/population.json").write_text(json.dumps(release,separators=(",",":"),allow_nan=False)+"\n")


if __name__=="__main__":
    ROOT.mkdir(exist_ok=True)
    if "--fetch" in sys.argv:
        with ThreadPoolExecutor(3) as pool:list(pool.map(fetch,FILES))
    build()
