"""Immutable private inventories and public NTA change counts from comparable, validated builds."""
import argparse, csv, gzip, hashlib, json, struct, zipfile
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from shapely.geometry import shape
import numpy as np
from districts import features, inventory, unique, classify
from forest import PACK
from longevity import cutoff

# Retain exact GlobalIDs privately. Code 0 means present outside the comparable
# universe, 1 Empty/living, 2 Populated, 3 ambiguous. No missing-as-zero.
ROW=struct.Struct("<16sBH")
INPUTS=["82zj-84is","hn5i-inap","4pt5-3vv4","bdjm-n7q4"]
BOUNDARIES=["9nt8-h7nd","gthc-hcne"]
NAMES=["spaces","trees"]
RULE="street-v1/full-v1"
PUBLIC=Path("public/field/changes.json")

def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()

def source_ids(path, mapped, length):
    result={}
    with path.open(newline="",encoding="utf-8-sig") as f:
        rd=csv.reader(f,strict=True)
        header=next(rd)
        g,o=map(header.index,["GlobalID","OBJECTID"])
        for i,row in enumerate(rd,1):
            value=row[g].strip().strip("{}").replace("-","")
            if not value:
                assert int(row[o]) not in mapped
                continue
            key=bytes.fromhex(value)
            assert len(key)==16
            entry=mapped.pop(int(row[o]),(0,0))
            if key in result:
                assert result[key][0] in (0,3) and not entry[0]
                entry=(3,0)
            result[key]=entry
    assert i==length and not mapped
    return result

def encode(rows):
    return b"".join(ROW.pack(k,*v) for k,v in sorted(rows.items()))

def snapshot(path):
    meta=json.loads(Path("public/data/manifest.json").read_bytes())
    sources=meta["sources"]
    forest=json.loads(Path("public/forest/summary.json").read_bytes())
    for k in INPUTS[:2]+BOUNDARIES:
        assert forest["digests"][k]==sources[k]["sha256"],k
    for k,f in zip(BOUNDARIES+INPUTS[:2],["nta.geojson","boroughs.json","82zj-84is.full","hn5i-inap.full"]):
        assert digest(Path("raw")/f)==sources[k]["sha256"]
    areas=meta["neighborhoods"]["areas"]
    codes=[p["code"] for p in areas]
    counts,oid,empty,x,y,b,approx=inventory(meta)
    shapes={codes.index(f["properties"]["nta2020"]):shape(f["geometry"]) for f in features(Path("raw/nta.geojson"))}
    nta=unique(classify(x,y,shapes))
    mapped={int(o):(1 if e else 2,int(n)) for o,e,n in zip(oid,empty,nta,strict=True)}
    living={}
    for i in range(1,6):
        for r in PACK.iter_unpack(gzip.decompress(Path(f"public/forest/{i}.bin").read_bytes())):
            assert mapped[r[2]]==(1 if r[-2]&2 else 2,r[5])
            if r[3]:
                assert r[3] not in living
                living[r[3]]=(1,r[5])
    assert len(living)==forest["counts"]["living"]
    totals=[[0,0,0] for _ in codes]
    for status,n in mapped.values():
        totals[n][status-1]+=1
    for _,n in living.values():
        totals[n][2]+=1
    assert forest["cutoff"]==cutoff(sources).isoformat()
    info={"rule":RULE,"cutoff":forest["cutoff"],"sources":{k:{v:sources[k][v] for v in ["updated","sha256","rows"]} for k in INPUTS+BOUNDARIES},
          "codes":codes,"totals":totals,"ambiguous":{},"entries":{}}
    # Separate same-day exports for orders and inspections. The forest
    # files determine living status. Preserve both digests.
    info["forestInputs"]={k:forest["digests"][k] for k in INPUTS}
    payload={}
    for name,k,rows in zip(NAMES,INPUTS[:2],[mapped,living]):
        records=source_ids(Path("raw")/(k+".full"),rows,sources[k]["rows"])
        info["ambiguous"][name]=sum(v[0]==3 for v in records.values())
        info["entries"][name]=len(records)
        payload[name]=encode(records)
        del records
    payload["manifest.json"]=json.dumps(info,sort_keys=True,separators=(",",":")).encode()
    with zipfile.ZipFile(path,"x",compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
        for k,v in payload.items():
            z.writestr(zipfile.ZipInfo(k),v,compress_type=zipfile.ZIP_DEFLATED,compresslevel=3)
    print(path,digest(path),info["entries"],info["ambiguous"],flush=True)

def compatible(a,b):
    if a["rule"]!=RULE or b["rule"]!=RULE or a["codes"]!=b["codes"]:
        raise ValueError("Different rules or NTA keys")
    for k in BOUNDARIES:
        if a["sources"][k]["sha256"]!=b["sources"][k]["sha256"]:
            raise ValueError("Reprocess both snapshots on the same boundaries")
    for k in INPUTS:
        x,y=a["sources"][k],b["sources"][k]
        if a["forestInputs"][k]==b["forestInputs"][k]:
            raise ValueError("Repeated forest input")
        if date.fromisoformat(y["updated"]) <= date.fromisoformat(x["updated"]) or x["sha256"]==y["sha256"]:
            raise ValueError("Need later dates and changed source files for all inputs")

def delta(old,new,trees=False):
    result=defaultdict(Counter)
    label="tree" if trees else "space"
    for gid,(before,n) in old.items():
        after,m=new.get(gid,(-1,0))
        if 3 in (before,after):
            result[0]["ambiguous"+label]+=1
        elif not before and after>0:
            result[m]["entered"+label]+=1
        elif before:
            if after<0:
                result[n]["missing"+label]+=1
            elif not after:
                result[n]["left"+label]+=1
            elif n!=m:
                result[n]["movedFrom"+label]+=1
                result[m]["movedTo"+label]+=1
            elif before!=after:
                result[n]["toPopulated" if before==1 else "toEmpty"]+=1
    for gid,(status,n) in new.items():
        if gid not in old:
            if status==3: result[0]["ambiguous"+label]+=1
            elif status: result[n]["new"+label]+=1
    return result

def read_info(path):
    with zipfile.ZipFile(path) as z:
        if z.testzip():raise ValueError("Archive integrity error")
        info=json.loads(z.read("manifest.json"))
    day=cutoff(info["sources"]).isoformat()
    # Baseline predates the cutoff field. Only allow that exact reviewed archive.
    info["digest"]=digest(path)
    if info.get("cutoff")!=day and info["digest"]!="b0966809f5bbd6a002287b7537a6aa749efc8d2b3c4767db17245412325efb04":
        raise ValueError("Archive cutoff mismatch")
    return info

def records(path,info,name):
    with zipfile.ZipFile(path) as z:
        buf=z.read(name)
    out={k:(s,n) for k,s,n in ROW.iter_unpack(buf)}
    if len(out)*ROW.size!=len(buf) or len(out)!=info["entries"][name]:
        raise ValueError("Missing or duplicate IDs")
    valid={0,1,3} if name=="trees" else {0,1,2,3}
    if any(s not in valid or i>=len(info["codes"]) or (s in (0,3) and i) for s,i in out.values()):
        raise ValueError("Invalid status or NTA index")
    observed=Counter(out.values())
    if len(info["totals"])!=len(info["codes"]) or observed[3,0]!=info["ambiguous"][name]:
        raise ValueError("Archive coverage mismatch")
    for i,row in enumerate(info["totals"]):
        actual=[observed[1,i]] if name=="trees" else [observed[1,i],observed[2,i]]
        if actual!=(row[2:] if name=="trees" else row[:2]):
            raise ValueError("Inventory totals mismatch")
    return out

def publish(current,previous=None,previous_sha=None):
    now=read_info(current)
    if now["rule"]!=RULE:raise ValueError("Unknown snapshot rules")
    prior=read_info(previous) if previous else None
    if prior:
        if prior["digest"]!=previous_sha:
            raise ValueError("Supply previous archive SHA-256 from the retained release manifest")
        compatible(prior,now)
    meta=json.loads(Path("public/data/manifest.json").read_bytes())
    assert all(all(meta["sources"][k][f]==v for f,v in s.items()) for k,s in now["sources"].items())
    assert now["codes"]==[a["code"] for a in meta["neighborhoods"]["areas"]]
    diff=[{} for _ in now["codes"]]
    for name in NAMES:
        rows=records(current,now,name)
        if previous:
            for i,r in delta(records(previous,prior,name),rows,name=="trees").items():
                diff[i].update(r)
        del rows
    PUBLIC.parent.mkdir(exist_ok=True)
    PUBLIC.write_text(json.dumps({"now":now,"prior":prior,"delta":diff if prior else None},separators=(",",":")))

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("archive",type=Path)
    parser.add_argument("--create",action="store_true")
    parser.add_argument("--previous",type=Path)
    parser.add_argument("--previous-sha256")
    args=parser.parse_args()
    if args.create:snapshot(args.archive)
    publish(args.archive,args.previous,args.previous_sha256)
