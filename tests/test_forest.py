"""Audit every published forest record independently against the fixed Atlas counts."""
from collections import Counter
from pathlib import Path
from unittest import TestCase
import gzip
import json
import struct
import sys

sys.path.insert(0, "scripts")
from forest import taxon


class Forest(TestCase):
    def test_records(self):
        root = Path("public/forest")
        s = json.loads((root/"summary.json").read_text())
        meta = json.loads(Path("public/data/manifest.json").read_text())
        ids, beds, empty = set(), set(), set()
        names = Counter()
        totals = Counter()
        approx = shared = 0
        for b in range(1,6):
            buf = gzip.decompress((root/f"{b}.bin").read_bytes())
            self.assertEqual(len(buf), 26*s["sizes"][str(b)])
            for lon,lat,o,t,sp,nta,cc,ad,sd,cd,f,health in struct.iter_unpack("<iiIIHH6B",buf):
                assert -74400000 < lon < -73500000 and 40400000 < lat < 41000000
                assert 0<=nta<len(meta["neighborhoods"]["areas"])
                if t:
                    assert t not in ids and 1<=health<=5 and f&4 and sp<len(s["names"])
                    ids.add(t)
                    beds.add(o)
                    names[sp]+=1
                    approx+=f&1
                    shared+=int(bool(f&2))
                else:
                    assert not sp and not health and f&2 and o not in empty
                    empty.add(o)
                for l,d in enumerate((cc,ad,sd,cd),13):
                    totals[l,d,bool(t)]+=1
        self.assertEqual((len(ids),len(empty),len(beds),len(empty & beds)), (707303,135993,707299,26435))
        self.assertEqual((approx,shared,names[0],len(names)-1),(295209,26438,29541,285))
        for k,(living,e,total) in s["districts"].items():
            l,d=map(int,k.split("-"))
            self.assertEqual((living,e),(totals[l,d,True],totals[l,d,False]))
            self.assertEqual(total,sum(p[2] for p in meta["benchmarks"][l-11][str(d)]))
        for l in range(13,17):
            self.assertEqual(totals[l,0,True],1)
            self.assertAlmostEqual(sum(v for k,v in s["areas"].items() if k.startswith(str(l)+"-")),782.4655,places=3)
        self.assertEqual(s["districts"]["13-50"],[34439,5440,44007])

    def test_activity_and_streets(self):
        def read(name):
            return json.loads(gzip.decompress(Path("public/forest/"+name+".bin").read_bytes()))
        events = read("activity")
        self.assertEqual([sum(r[-1] for r in events if r[7]==k) for k in [0,1]],[126327,3089])
        self.assertEqual(min(r[6] for r in events if r[7]),2022)
        roads = read("streets")
        self.assertEqual(len(roads),26101)
        self.assertEqual(len({(r[0],r[1]) for r in roads}),len(roads))
        for r in roads:
            assert 60<=r[3]<=450 and r[4]>=4 and 0<=r[7]<=r[4]-2 and r[6]<=r[4] and len(r[-1])>=2
        self.assertEqual(taxon("Acer rubrum 'Red' - Maple"),"Acer rubrum")
        self.assertEqual(taxon("Platanus x acerifolia - London planetree"),"Platanus × acerifolia")
        for n in ("Morus - mulberry","Unknown - Unknown","Acer spp.","Ulmus x - Hybrid Elm"):
            self.assertEqual(taxon(n),"")
