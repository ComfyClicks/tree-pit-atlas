"""Validate NYC Health/Parks/DCP geography and publish only derived facts."""
import collections, gzip, hashlib, json, subprocess, sys
from pathlib import Path
from shapely.geometry import shape
from shapely import make_valid

RAW = Path("raw/field")
OUT = Path("public/field")
EH = "https://raw.githubusercontent.com/nychealth/EHDP-data/production/"
ARC = "https://services3.arcgis.com/xJHn8F2NTtwCMFtX/ArcGIS/rest/services/StoryMapCanopy2021/FeatureServer/"
urls = {
    **{f"{i}.geojson": ARC+str(i)+"/query?where=1%3D1&outFields=*&outSR=4326&f=geojson" for i in (1,2)},
    **{f"{i}.json": EH+f"indicators/data/{i}.json" for i in (2411,2443,2379)},
    "metadata.json": EH+"indicators/metadata/metadata.json",
    "TimePeriods.json": EH+"indicators/metadata/TimePeriods.json",
    "CD.geojson": EH+"geography/CD.geojson",
    "NTA2020.topo.json": EH+"geography/NTA2020.topo.json",
    "nta.geojson":"https://data.cityofnewyork.us/resource/9nt8-h7nd.geojson?$limit=5000",
    "LICENSE": EH+"LICENSE"
}

def data(file):
    return json.loads((RAW/file).read_bytes())

def shapes(file, key):
    result = {}
    for f in data(file)["features"]:
        p = f["properties"]
        code = str(p[key])
        assert code and code not in result
        result[code] = (p, make_valid(shape(f["geometry"])))
    return result

def health_ntas():
    # Decode delta and reverse arcs in Health's quantized, simplified TopoJSON.
    source = data("NTA2020.topo.json")
    (sx,sy),(tx,ty) = (source["transform"][k] for k in ("scale","translate"))
    arcs = []
    for a in source["arcs"]:
        x = y = 0
        line = []
        for dx,dy in a:
            x += dx
            y += dy
            line.append((tx+sx*x,ty+sy*y))
        arcs.append(line)
    def coords(ids):
        if isinstance(ids[0],list):
            return [coords(s) for s in ids]
        return [p for i in ids for p in (arcs[i] if i>=0 else arcs[~i][::-1])]
    out = {}
    for g in next(iter(source["objects"].values()))["geometries"]:
        p = g["properties"]
        code = p["NTACode"]
        assert code not in out
        out[code] = (p,make_valid(shape({"type":g["type"],"coordinates":coords(g["arcs"])})))
    return out

def indicators(file, measure, period, kind):
    d = data(f"{file}.json")
    assert len(set(map(len,d.values())))==1
    result = {}
    for row in zip(*d.values(),strict=True):
        r = dict(zip(d,row))
        if (r["MeasureID"],r["TimePeriodID"],r["GeoType"]) != (measure,period,kind):
            continue
        k = str(r["GeoID"])
        assert k not in result
        value = r["Value"]
        assert (isinstance(value,(float,int)) and value>=0) or (value is None and "suppress" in r["Note"])
        result[k] = value
    return result

def agree(a,b):
    # Smaller of the two directional overlap fractions. QC only, never allocation.
    return a.intersection(b).area / max(a.area,b.area)

def canopy(p, acres):
    percent=100*p["Can_Current_Acres"]/p[acres]
    assert abs(percent-p["CanCov"])<0.1 and 0<=p["CanCov"]<=100, (p.get("NTA_ID"),percent,p["CanCov"])
    return p["CanCov"]

def build():
    sha={k:hashlib.sha256((RAW/k).read_bytes()).hexdigest() for k in urls}
    meta=json.loads(Path("public/data/manifest.json").read_bytes())
    assert sha["nta.geojson"]==meta["sources"]["9nt8-h7nd"]["sha256"]
    labels={t["TimePeriodID"]:t["TimePeriod"] for t in data("TimePeriods.json")}
    assert labels[298]=="2023" and labels[312]=="2018-22"
    defs={m["MeasureID"]:m for r in data("metadata.json") for m in r["Measures"]}
    assert "100,000" in defs[1405]["how_calculated"] and "age-adjusted" in defs[1405]["MeasureName"]
    assert "10,000" in defs[1196]["how_calculated"] and "5 to 17" in defs[1196]["MeasureName"]
    hvi=indicators(2411,1288,298,"NTA2020")
    heat=indicators(2443,1405,312,"CD")
    asthma=indicators(2379,1196,298,"CD")
    assert len(hvi)==197 and set(hvi.values())==set(range(1,6))
    parks=shapes("1.geojson","NTA_ID")
    dcp=shapes("nta.geojson","nta2020")
    health=health_ntas()
    print("NTAs",len(parks),len(dcp),len(health),set(parks)^set(dcp),set(health)^set(dcp),flush=True)
    assert len(set(str(p["GEOCODE"]) for p,g in health.values()))==len(health)
    assert hvi.keys()<={str(p["GEOCODE"]) for p,g in health.values()}
    ntas={}
    scores=[]
    for k,(_,g) in dcp.items():
        if k not in parks or k not in health:
            continue
        p,a=parks[k]
        q,b=health[k]
        score=hvi.get(str(q["GEOCODE"]))
        x,y,z=agree(g,a),agree(g,b),agree(a,b)
        scores.append([min(x,y,z),k,score,x,y,z])
        ntas[k]=[canopy(p,"NTA_Acres") if x>=.95 else None,score if min(y,z)>=.95 else None]
    print("NTA",sorted(scores)[:4], sorted(r for r in scores if r[2])[:4],flush=True)
    cds=shapes("CD.geojson","GEOCODE")
    cbd=shapes("2.geojson","CBD")
    assert set(heat)==set(asthma)==set(cds)<=set(cbd) and len(cds)==59
    districts=[]
    for k,(p,g) in sorted(cds.items()):
        q,h=cbd[k]
        assert agree(g,h)>=.95
        rings=[r for poly in (g.geoms if g.geom_type=="MultiPolygon" else [g]) for r in [poly.exterior,*poly.interiors]]
        path="".join("M"+" ".join(f"{round((x+74.27)*1180)},{round((40.93-y)*1550)}" for x,y in r.coords)+"Z" for r in rings)
        districts.append(dict(path=path,id=int(k),name=p["GEONAME"],canopy=canopy(q,"CBD_Acres"),land=q["CBD_Acres"],acres=q["Can_Current_Acres"],heat=heat[k],asthma=asthma[k],agreement=round(agree(g,h),5)))
    assert len(heat)==59 and {k for k,v in heat.items() if v is None}=={"101","105"}
    assert all(v is not None for v in asthma.values())
    assert len(ntas)==262 and sum(all(r) for r in ntas.values())==197
    print("CD",sorted((r["agreement"],r["id"])for r in districts)[:14],flush=True)
    print("HVI",sum(bool(r[1]) for r in ntas.values()),"joint",sum(all(r) for r in ntas.values()))
    OUT.mkdir(exist_ok=True)
    (OUT/"context.json").write_text(json.dumps(dict(nta=ntas,cd=districts,hashes=sha),separators=(",",":")))
    (OUT/"Health-LICENSE.txt").write_bytes((RAW/"LICENSE").read_bytes())

if __name__=="__main__":
    if "--fetch" in sys.argv:
        RAW.mkdir(exist_ok=True,parents=True)
        for name,url in urls.items():
            subprocess.run(["curl","-fsSL","--retry","2",url,"-o",str(RAW/name)],check=True)
    build()
