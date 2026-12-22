"""Optional full-source verification using a point tree and polygon queries."""
from collections import Counter
import gzip
import json
from pathlib import Path

import numpy as np
from shapely import STRtree, points
from shapely.geometry import shape
from districts import inventory, features, RAW


def check(data):
    meta = json.loads((data / "manifest.json").read_bytes())
    stats, _, empty, x, y, borough, approx = inventory(meta)
    assert stats == meta["inventory"]
    rows = [r for b in range(1, 6)
            for r in json.loads(gzip.decompress((data / f"{b}.bin").read_bytes()))]
    size = len(x)
    tree = STRtree(points(np.concatenate([x,[r[1] for r in rows]]),
                          np.concatenate([y,[r[2] for r in rows]])))
    codes = {a["code"]: i for i,a in enumerate(meta["neighborhoods"]["areas"])}
    layers = [("nta", "nta2020")] + [
        (l["source"],meta["sources"][l["source"]]["field"]) for l in meta["layers"]
    ]
    for level,(file,field) in enumerate(layers,12):
        hits = np.zeros(size+len(rows),dtype=np.int16)
        for f in features(RAW / (file+".geojson")):
            key = f["properties"][field]
            idx = codes[key] if level==12 else int(key)
            inside = tree.query(shape(f["geometry"]),predicate="covers")
            hits[inside] = np.where(hits[inside]==0,idx,-1)
        hits[hits<0] = 0
        assert np.array_equal(hits[size:],[r[level] for r in rows])
        actual = Counter(zip(hits[:size].tolist(),borough.tolist()))
        for k, portions in meta["benchmarks"][level-11].items():
            for b,e,n,a,q in portions:
                assert actual.pop((int(k),b)) == n
        assert not actual
        print(file,"verified all inventory counts and every map assignment",flush=True)


if __name__ == "__main__":
    check(Path("public/data"))
