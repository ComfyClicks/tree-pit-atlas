"""Conservative tree-specific removal dates. See FOREST.md for the separate PlantedDate series."""
from collections import Counter, defaultdict
import csv
from datetime import date
import json
from pathlib import Path
from longevity import gid, CUTOFF, META

def rows(key, fields):
    with Path("raw",key+".full").open() as f:
        reader = csv.reader(f)
        header = next(reader)
        ix = [header.index(k) for k in fields.split()]
        for count, row in enumerate(reader,1):
            assert len(row) == len(header)
            yield tuple(row[i] for i in ix)
    assert count == META[key]["rows"]

def removals(cutoff=CUTOFF):
    orders, inspections, summary = {}, {}, Counter()
    for w, typ, status, dt, cancel, reason, tree, inspection in rows(
            "bdjm-n7q4", "GlobalID WOType WOStatus ActualFinishDate CancelDate CancelReason TreePointGlobalID InspectionGlobalID"):
        if typ not in ("Tree Removal", "Tree Removal for Tree Planting") or status != "Closed":
            continue
        summary["closed"] += 1
        if not dt:
            continue
        summary["finished"] += 1
        if cancel or reason or date.fromisoformat(dt[:10]) > cutoff:
            continue
        assert gid(w) and gid(w) not in orders
        orders[gid(w)] = gid(tree), gid(inspection), dt[:10]
        if inspection:
            inspections[gid(inspection)] = None
    for i, g in rows("4pt5-3vv4","GlobalID TreePointGlobalID"):
        if gid(i) in inspections:
            assert inspections[gid(i)] is None
            inspections[gid(i)] = gid(g)
    dates = defaultdict(list)
    for direct, i, day in orders.values():
        via = inspections.get(i)
        if direct and via and direct != via:
            summary["conflict"] += 1
        elif direct or via:
            dates[direct or via].append(day)
            summary["direct" if direct else "inspection"] += 1
        else:
            summary["noTree"] += 1
    single = {g: v[0] for g, v in dates.items() if len(v)==1}
    summary["multipleTrees"] = len(dates) - len(single)
    summary["uniqueTrees"] = len(single)
    return single, dict(summary)

if __name__ == "__main__":
    print(removals()[1])
