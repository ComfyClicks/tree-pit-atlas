"""Offline linkage audit only. No mortality or survival estimate is produced."""
from collections import Counter, defaultdict
import csv
from datetime import date
from pathlib import Path
import hashlib
import json

def cutoff(sources):
    days={date.fromisoformat(sources[k]["updated"]) for k in ("hn5i-inap","bdjm-n7q4","4pt5-3vv4")}
    if len(days)!=1:
        raise ValueError("Reconcile different forestry dates before publishing")
    return days.pop()

FIRST = date(2015, 1, 1)
META = json.loads(Path("public/data/manifest.json").read_text())["sources"]
CUTOFF = cutoff(META)


def records(key):
    path = Path("raw") / (key + ".full")
    with path.open("rb") as f:
        print(key, hashlib.file_digest(f, "sha256").hexdigest(), flush=True)
    with path.open() as f:
        reader = csv.reader(f)
        fields = next(reader)
        for i, row in enumerate(reader, 1):
            assert len(row) == len(fields)
            yield dict(zip(fields, row))
    assert i == META[key]["rows"]


def gid(s):
    return s.strip("{} ").upper()


def audit():
    trees = set()
    planted, fifth = {}, {}
    for r in records("hn5i-inap"):
        g = gid(r["GlobalID"])
        assert g and g not in trees
        trees.add(g)
        if r["PlantedDate"]:
            d = date.fromisoformat(r["PlantedDate"][:10])
            planted[g] = d
            if FIRST <= d <= date(2020, 12, 31):
                fifth[g] = date(d.year + 5, d.month, 28 if (d.month, d.day) == (2, 29) else d.day)
    print("tree IDs, dated, 2015–20", len(trees), len(planted), len(fifth), flush=True)
    summary, orders, inspections = Counter(), {}, {}
    for r in records("bdjm-n7q4"):
        category = r["WOType"]
        if not category.startswith(("Tree Removal", "Tree Plant-")) or r["WOStatus"] != "Closed":
            continue
        kind = "remove" if category.startswith("Tree Removal") else "plant"
        summary[kind, "closed"] += 1
        if not r["ActualFinishDate"]:
            continue
        summary[kind, "dated"] += 1
        finish = date.fromisoformat(r["ActualFinishDate"][:10])
        if finish > CUTOFF or r["CancelDate"] or r["CancelReason"]:
            continue
        summary[kind, "eligible"] += 1
        w, g, i = [gid(r[k]) for k in ("GlobalID", "TreePointGlobalID", "InspectionGlobalID")]
        assert w and w not in orders
        orders[w] = kind, g, i, finish
        if i:
            inspections[i] = None

    positive, early, observed = set(), set(), set()
    for r in records("4pt5-3vv4"):
        i, g = gid(r["GlobalID"]), gid(r["TreePointGlobalID"])
        if i in inspections:
            assert inspections[i] is None
            inspections[i] = g
        if g not in fifth or r["InspectionStatus"] != "Closed" or not r["InspectionDate"]:
            continue
        month, day, year = map(int, r["InspectionDate"].split()[0].split("/"))
        when = date(year, month, day)
        if not planted[g] < when <= CUTOFF:
            continue
        condition, structure = r["InspectionTPCondition"], r["InspectionTPStructure"]
        if when <= fifth[g] and (condition == "Dead" or structure.startswith("Stump")):
            early.add(g)
        if when >= fifth[g] and structure == "Full" and condition in ("Excellent", "Good", "Fair", "Poor"):
            assert i and i not in observed
            observed.add(i)
            positive.add(g)

    events = {"plant": defaultdict(list), "remove": defaultdict(list)}
    for kind, direct, i, finish in orders.values():
        indirect = inspections.get(i)
        if direct and indirect and direct != indirect:
            summary[kind, "conflict"] += 1
            continue
        g = direct or indirect
        if g not in trees:
            summary[kind, "unlinked"] += 1
            continue
        summary[kind, "direct" if direct else "via inspection"] += 1
        events[kind][g].append(finish)
        if g in planted:
            summary[kind, "plant date available"] += 1
    valid, before = set(), set()
    for g, dates in events["remove"].items():
        if len(dates) != 1 or g not in planted or not FIRST <= planted[g] < dates[0]:
            continue
        valid.add(g)
        if g in fifth and dates[0] <= fifth[g]:
            before.add(g)
    print(summary)
    print("both orders", len(events["plant"].keys() & events["remove"].keys()), "single dated removal after planting", len(valid))
    print("completed by year", Counter(d.year for ds in events["remove"].values() for d in ds))
    loss = early | before
    print("early dead/stump, removal, positive", len(early), len(before), len(positive))
    print("loss only, positive only, conflict, unknown", len(loss - positive), len(positive - loss),
          len(loss & positive), len(fifth.keys() - loss - positive))


if __name__ == "__main__":
    audit()
