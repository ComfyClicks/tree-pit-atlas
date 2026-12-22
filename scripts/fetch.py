"""Download full public snapshots and independent exact row counts. No API keys."""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import subprocess
import json

DISTRICTS = {
    "872g-cjhh": ("City Council", "coundist"),
    "5yfv-9hkp": ("State Assembly", "assembly_district"),
    "afns-vxeu": ("State Senate", "st_sen_dist"),
    "j3u5-usz2": ("U.S. House", "cong_dist"),
}
NTA = "9nt8-h7nd"
RAW = Path("raw")
IDS = [
    "82zj-84is",
    "hn5i-inap",
    "bdjm-n7q4",
    "inkn-q76z",
    "h426-x5gi",
    "4pt5-3vv4",
    "gthc-hcne",
]


def get(path, dest):
    tmp = RAW / (dest + ".part")
    subprocess.run(
        [
            "curl",
            "--fail",
            "--silent",
            "--show-error",
            "--location",
            "--compressed",
            "--retry",
            "3",
            "--max-time",
            "1200",
            "https://data.cityofnewyork.us/" + path,
            "-o",
            str(tmp),
        ],
        check=True,
    )
    tmp.replace(RAW / dest)


def fetch(i):
    get("api/views/" + i, i + ".json")
    if i == NTA or i in DISTRICTS:
        get("resource/" + i + ".geojson?$limit=5000", "nta.geojson" if i == NTA else i + ".geojson")
        get("resource/" + i + ".json?%24select=count%28%2A%29", i + ".count")
    elif i == IDS[-1]:
        get("resource/" + i + ".geojson", "boroughs.json")
    else:
        get("api/v3/views/" + i + "/export.csv", i + ".full")
        get("resource/" + i + ".json?%24select=count%28%2A%29", i + ".count")
    get("api/views/" + i, i + ".after")
    if (
        json.loads((RAW / (i + ".json")).read_text())["rowsUpdatedAt"]
        != json.loads((RAW / (i + ".after")).read_text())["rowsUpdatedAt"]
    ):
        raise RuntimeError("Source changed during download, rerun fetch for " + i)
    print("Retrieved", i, flush=True)


if __name__ == "__main__":
    RAW.mkdir(exist_ok=True)
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(fetch, [*IDS, NTA, *DISTRICTS]))
