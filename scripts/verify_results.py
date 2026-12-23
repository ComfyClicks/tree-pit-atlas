"""Check the pinned NYS BOE workbook offline. No network or Excel dependency."""
from hashlib import sha256
from pathlib import Path
import json
import re
import sys
from xml.etree import ElementTree
from zipfile import ZipFile

DIGEST = "b8a1dbed1fd9f60e3bc346fdee4963a0bf65f51417e4486a2143268e725b9963"
CHAMBERS = {"CD": 16, "AD": 14, "SD": 15}


def winners(path):
    # Only parse the reviewed, certified workbook.
    assert sha256(path.read_bytes()).hexdigest() == DIGEST, "Review workbook revision"
    with ZipFile(path) as book:
        def xml(name):
            return ElementTree.fromstring(book.read("xl/" + name + ".xml"))

        strings = ["".join(item.itertext()) for item in xml("sharedStrings")]
        sheets = xml("workbook").findall(".//{*}sheet")
        found = {}
        for index, sheet in enumerate(sheets, 1):
            match = re.fullmatch(r"(CD|AD|SD) (\d+)", sheet.get("name"))
            if not match:
                continue
            chamber, number = match.groups()
            records = []
            for row in xml(f"worksheets/sheet{index}").findall(".//{*}row"):
                values = {}
                for cell in row:
                    value = cell.findtext("{*}v")
                    if value:
                        col = cell.get("r").rstrip("0123456789")
                        values[col] = strings[int(value)] if cell.get("t") == "s" else value
                records.append(values)
            heading, fields, *rows = records
            if not any(re.search(r"\b(Bronx|Kings|New York|Richmond|Queens) County", v)
                       for v in fields.values()):
                continue
            key = f"{CHAMBERS[chamber]}-{number}"
            assert key not in found and f"District {number} - General Election - November 3, 2026" in " ".join(heading["A"].split())
            candidate = next(c for c, v in fields.items() if v == "Total Votes by Candidate")
            party = next(c for c, v in fields.items() if v == "Total Votes by Party")
            # The same candidate may appear on several lines. Never add county
            # columns to totals or count a fusion candidate twice.
            totals = sorted(((int(row[candidate]), row["A"]) for row in rows
                             if candidate in row), reverse=True)
            votes, line = totals[0]
            assert votes > 0 and (len(totals) == 1 or votes > totals[1][0]), key
            assert votes > sum(int(row[party]) for row in rows if row.get("A") == "Scattering")
            name = line.rsplit(" (", 1)[0]
            lines = [r for r in rows if r.get("A", "").rsplit(" (", 1)[0] == name]
            assert sum(int(r[party]) for r in lines) == votes, key
            found[key] = dict(winner=name, votes=votes,
                              lines=[r["A"].rsplit(" (", 1)[1].rstrip(")") for r in lines])
    assert len(found) == 106
    return found


if __name__ == "__main__":
    actual = winners(Path(sys.argv[1]))
    expected = json.loads(Path("data/election-2026.json").read_text())["districts"]
    assert actual.keys() == expected.keys()
    for district, result in actual.items():
        assert all(result[k] == expected[district][k] for k in result), district
    print("Certified full-district winners, ballot lines and candidate totals checked", len(actual))
