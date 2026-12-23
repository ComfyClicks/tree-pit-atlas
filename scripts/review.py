"""Build aligned, compressed evidence rows. Never infer condition from a missing link."""
import json, gzip
from collections import Counter,defaultdict
from pathlib import Path
from forest import PACK
from neighborhoods import encode

DATA = Path("public/data")
OUT = Path("public/field")

def latest(items, cutoff):
    return max((r[3] for r in items if r[2]=="Closed" and "1900-01-01"<=r[3]<=cutoff),default="")

def build():
    meta=json.loads((DATA/"manifest.json").read_bytes())
    cutoff=meta["sources"]["4pt5-3vv4"]["updated"]
    dates={}
    treeData={}
    for f in DATA.glob("d*.bin"):
        for k,v in json.loads(gzip.decompress(f.read_bytes())).items():
            assert int(k) not in dates
            dates[int(k)]=latest(v["inspections"],cutoff)
            for tree in v["trees"]:
                if tree[1]=="Full":
                    treeData[int(tree[0])]=(int(k),tree[5])
    assert len(dates)==meta["mapped"]
    counts=Counter()
    seen=set()
    totals=Counter()
    OUT.mkdir(exist_ok=True)
    for b in range(1,6):
        records=json.loads(gzip.decompress((DATA/f"{b}.bin").read_bytes()))
        living=defaultdict(list)
        for row in PACK.iter_unpack(gzip.decompress(Path(f"public/forest/{b}.bin").read_bytes())):
            space,tree=row[2:4]
            if tree and row[-2]&2:
                assert tree not in seen and treeData[tree][0]==space
                seen.add(tree)
                living[space].append([tree,treeData[tree][1]])
        out=[]
        for row in records:
            oid,_,_,status,site,flags,updated,_,_,approx,_,_,nta,*_=row
            if site!=0:continue
            when=dates[oid]
            live=living.pop(oid,[])
            assert not live or (status==0 and flags&16)
            out.append([oid,when,live])
            counts["street"]+=1
            if status:continue
            totals[nta]+=1
            counts["empty"]+=1
            counts["liveBeds"]+=bool(live)
            counts["live"]+=len(live)
            counts["conflict"]+=bool(flags&16)
            counts["approx"]+=approx
            counts["noDate"]+=not when
            counts["before2022"]+=bool(when and when<"2022-01-01")
            counts["screened"]+=bool(not approx and not(flags & (1|2|16)) and when>="2022-01-01")
        assert not living
        (OUT/f"review-{b}.bin").write_bytes(encode(out))
    assert counts["empty"]==meta["inventory"]["mappedEmpty"]
    summary=json.loads(Path("public/forest/summary.json").read_bytes())
    assert (counts["live"],counts["liveBeds"])==(summary["counts"]["conflictLiving"],summary["counts"]["sharedSpaces"])
    (OUT/"review.json").write_text(json.dumps(dict(counts=counts,totals=totals),separators=(",",":")))
    print(counts)

if __name__=="__main__":
    build()
