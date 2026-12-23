"""Synthetic boundary events and corrupt archives. Never shipped as observations."""
import sys, json, zipfile, tempfile
from unittest import TestCase
from unittest.mock import patch
from pathlib import Path
sys.path.insert(0,"scripts")
import forest, activity, track
from longevity import cutoff

class Refresh(TestCase):
    def test_later_event_cutoffs(self):
        def rows(source,fields):
            if source=="bdjm-n7q4":
                yield "ORDER","Tree Removal","Closed","2026-12-11","","","TREE",""
            if source=="hn5i-inap":
                yield "TREE","1","BED","Full","Good","Acer rubrum","2019-03-01"
                yield "NEW","2","BED","Full","Fair","Acer rubrum","2027-01-01"
        with patch.object(activity,"rows",rows),patch.object(forest,"rows",rows):
            for day,removals,plants in [("2026-12-10",0,1),("2026-12-11",1,1),("2027-01-01",1,2)]:
                sources={k:{"updated":day} for k in track.INPUTS}
                live,events,_,_,_=forest.trees({"BED":0},[False],[False],cutoff(sources))
                self.assertEqual(len(live),2-removals)
                self.assertEqual(sum(t==1 for _,_,t in events),removals)
                self.assertEqual(sum(t==0 for _,_,t in events),plants)
            sources["bdjm-n7q4"]["updated"]="2026-12-11"
            with self.assertRaises(ValueError):cutoff(sources)

    def test_archive_validation(self):
        info={"codes":[""],"entries":{"trees":1},"totals":[[0,0,1]],"ambiguous":{"trees":0}}
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/"tree.zip"
            for status,index in [(2,0),(5,0),(1,1),(0,0)]:
                with zipfile.ZipFile(path,"w") as z:
                    z.writestr("trees", track.ROW.pack(bytes(16),status,index))
                with self.assertRaises(ValueError):track.records(path,info,"trees")
