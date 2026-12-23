"""City overview. Keep every record’s layer, taxon and evidence flags.
Byte-sized cell indexes on a fixed 0.0025 degree grid. Never export cell centers.
"""
from collections import Counter
import gzip
from pathlib import Path
import struct

POINT = struct.Struct("<iiIIHHBBBBBB")
CELL = struct.Struct("<BBHH")
ROOT = Path("public/forest")

def encode(root):
    cells = Counter()
    for b in range(1,6):
        raw = gzip.decompress((root/f"{b}.bin").read_bytes())
        for row in POINT.iter_unpack(raw):
            x,y,_,tree,species = row[:5]
            assert species < 4096 and row[-2] < 8
            key = species | (row[-2] << 12) | (32768 if tree else 0)
            cells[(x+74280000)//2500,(y-40480000)//2500,key]+=1
    return b"".join(CELL.pack(*key,n) for key,n in sorted(cells.items()))

def write(root=ROOT):
    (root/"overview.bin").write_bytes(gzip.compress(encode(root),compresslevel=9,mtime=0))

if __name__=="__main__":
    write()
