"""Real release reconciliation and explicitly synthetic snapshot edge cases."""
import gzip
import json
import sys
import tempfile
from collections import Counter
from copy import deepcopy
from pathlib import Path
from unittest import TestCase
sys.path.insert(0, "scripts")
import track
from review import latest

ROOT = Path("public/field")
def read(name):
    return json.loads((ROOT/name).read_bytes())

class Field(TestCase):
    def test_geography_and_screen(self):
        context = read("context.json")
        by_id = {d["id"]: d for d in context["cd"]}
        self.assertEqual(len(by_id), 59)
        self.assertEqual({n for n,d in by_id.items() if d["heat"] is None}, {101,105})
        self.assertTrue(all(d["agreement"] >= .95 and d["asthma"] is not None and
                        abs(100*d["acres"]/d["land"]-d["canopy"]) < .1 for d in by_id.values()))
        self.assertEqual(by_id[301]["asthma"], 72.5)
        now = read("changes.json")["now"]
        self.assertEqual(set(now["codes"][1:]),set(context["nta"]))
        self.assertEqual(sum(h is not None for c,h in context["nta"].values()),197)
        self.assertEqual(list(map(sum,zip(*now["totals"]))),[135993,772346,707303])
        totals = Counter()
        places, trees = set(),set()
        ids = set()
        for b in range(1,6):
            def load(file):
                return json.loads(gzip.decompress(file.read_bytes()))
            rows = load(Path(f"public/data/{b}.bin"))
            evidence = load(ROOT/f"review-{b}.bin")
            for r,(oid,when,live,facts) in zip((r for r in rows if r[4]==0),evidence,strict=True):
                self.assertEqual(oid,r[0])
                self.assertNotIn(oid,ids)
                ids.add(oid)
                for t,_ in live:
                    self.assertEqual(r[3],0)
                    self.assertNotIn(t,trees)
                    trees.add(t)
                if r[3]:continue
                k = r[12]
                totals[k]+=1
                cover,hvi = context["nta"].get(now["codes"][k],(None,None))
                if (not r[9] and not r[5]&19 and when>="2022-01-01"
                    and now["totals"][k][0]>=500 and cover is not None and cover<=20 and (hvi or 0)>=4):
                    self.assertFalse(live)
                    self.assertTrue(facts)
                    totals["tied"]+=len(facts)>1
                    totals["observed"]+=any(t in ("Full","Shaft","Shaft- Uprooted","Stump") for _,_,t,_ in facts)
                    totals["full"]+=any(t=="Full" and c in ("Excellent","Good","Fair","Poor","Critical") for _,_,t,c in facts)
                    places.add(k)
                    totals[-1]+=1
        self.assertEqual([totals[k] for k in ("tied","observed","full")],[33,195,43])
        self.assertEqual((len(trees),len(places),totals.pop(-1)),(26438,34,2087))
        self.assertEqual([totals[i] for i in range(len(now["codes"]))],[n[0] for n in now["totals"]])

    def test_synthetic_dates(self):
        self.assertEqual(latest([[1,None,s,d] for s,d in [
            ("Open","2025-02-01"),("Closed","2026-01-01"),("Closed","2023-06-01")]],"2025-12-01"),"2023-06-01")
        a = read("changes.json")["now"]
        b = deepcopy(a)
        for k in track.INPUTS:
            b["sources"][k].update(updated="2099-01-01",sha256="different")
            b["forestInputs"][k]="different"
        track.compatible(a,b)
        for key in ("updated","sha256"):
            c=deepcopy(b)
            k=track.INPUTS[0]
            c["sources"][k][key]=a["sources"][k][key]
            with self.assertRaises(ValueError):
                track.compatible(a,c)
        b["sources"][track.BOUNDARIES[0]]["sha256"]="new"
        with self.assertRaises(ValueError):
            track.compatible(a,b)

    def test_synthetic_transitions(self):
        old={1:(1,1),2:(2,1),3:(1,1),4:(2,2),5:(0,0),6:(1,1),7:(3,0)}
        new={1:(2,1),2:(1,1),3:(2,2),5:(1,2),6:(0,0),7:(1,1),8:(1,2)}
        diff=track.delta(old,new)
        self.assertEqual(diff[0],{"ambiguousspace":1})
        self.assertEqual(diff[1],{"toPopulated":1,"toEmpty":1,"movedFromspace":1,"leftspace":1})
        self.assertEqual(diff[2],{"movedTospace":1,"missingspace":1,"enteredspace":1,"newspace":1})
        trees=track.delta({1:(1,1),2:(1,1)},{2:(0,0),3:(1,1)},True)
        self.assertEqual(trees[1],{"missingtree":1,"lefttree":1,"newtree":1})

    def test_synthetic_duplicate_id(self):
        with tempfile.TemporaryDirectory() as tmp:
            f=Path(tmp)/"test.csv"
            f.write_text("GlobalID,OBJECTID\n"+"0"*32+",1\n"+"0"*32+",2\n")
            self.assertEqual(track.source_ids(f,{},2),{bytes(16):(3,0)})
            with self.assertRaises(AssertionError):
                track.source_ids(f,{1:(1,1)},2)
