"""Check every generated district against independently summed benchmark portions."""
import html
import json
from pathlib import Path
import re
import unittest
from urllib.parse import urlsplit


class Profiles(unittest.TestCase):
    def test_pages(self):
        root = Path("dist")
        directory = root / "representatives"
        index = (directory / "index.html").read_text()
        data = json.loads((root / "data/manifest.json").read_text())
        people = json.loads(Path("data/offices.json").read_text())["offices"]
        profiles = json.loads(Path("data/population.json").read_text())["profiles"]
        fields = ("population", "age", "income", "college", "poverty", "renter")
        routes, photos = set(), set()
        for layer, slug, size in zip(data["layers"], ("council", "assembly", "senate", "house"), (51,65,28,13), strict=True):
            col = layer["column"]
            raw = data["benchmarks"][col-11]
            group = index.split(f'data-office="{slug}"')[1].split("</section>")[0]
            order = [int(v) for v in re.findall(r'<li data-id="(\d+)"', group)]
            ids = list(map(int, layer["areas"]))
            self.assertEqual(len(ids),size)
            metrics = json.loads((root / "districts" / f"{slug}.json").read_text())
            self.assertEqual(set(metrics), {f"{col}-{i}" for i in ids})
            def sumfield(i, field):
                return sum(p[field] for p in raw.get(str(i), []))
            self.assertEqual(order, sorted(ids, key=lambda i:(-sumfield(i,1),i)))
            for field, city in [(1,135993),(2,908339)]:
                self.assertEqual(sum(sumfield(i,field) for i in [0,*ids]),city)
            for i in ids:
                k = f"{col}-{i}"
                self.assertEqual(metrics[k], {f: profiles[k][f] for f in fields})
                p = people[k]
                route = f"{slug}-{i}"
                routes.add(route)
                self.assertEqual(group.count(f'href="./{route}/"'),1)
                page = html.unescape((directory / route / "index.html").read_text())
                self.assertIn(f'?district={route}"',page)
                district = html.unescape((root / "districts" / route / "index.html").read_text())
                self.assertIn(f'href="../districts/{route}/"',group)
                self.assertIn(f'href="../../districts/{route}/"',page)
                self.assertIn(f'href="../../representatives/{route}/"',district)
                self.assertIn(f'?district={route}"',district)
                self.assertEqual(district.count("<table>"),7)
                self.assertNotIn("maplibre",district.lower())
                empty, total = sumfield(i,1), sumfield(i,2)
                rank = 1 + sum(sumfield(j,1)>empty for j in ids)
                for s in [f"<strong>{empty:,}</strong>",f"<strong>{total:,}</strong>",f"#{rank}<small> / {size}", "14.97%", f"{100*empty/total:.2f}%" if total else "—"]:
                    self.assertIn(s,page,k)
                    self.assertIn(s,district,k)
                if k=="13-50":
                    self.assertEqual((empty,total,rank),(5440,44007,3))
                    self.assertIn("Brooklyn · 214 of 1,640",page)
                    self.assertIn("Staten Island · 5,226 of 42,367",page)
                if p["status"] != "serving":
                    self.assertIn(p["statusSource"],page)
                    continue
                for field in ("name","site","party","email","phone"):
                    if field in p:
                        self.assertIn(p[field], page, k)
                self.assertTrue(urlsplit(p["site"]).hostname.endswith(".gov"))
                if "phone" in p:
                    self.assertRegex(p["phone"],r"^(518-455|202-225)-\d{4}$")
                if "email" in p:
                    self.assertRegex(p["email"],r"^[\w.-]+@(council\.nyc|nyassembly|nysenate)\.gov$")
                self.assertIn("Age "+str(p.get("age","unavailable")),page)
                if "age" in p:
                    self.assertIn(p["wikidata"]+"#P569",page)
                if "photo" in p:
                    photo=p["photo"]
                    photos.add(photo["file"])
                    for field in ("file","author","url","license","title"):
                        self.assertIn(photo[field],page)
                    if photo["license"]!="Public domain":
                        self.assertTrue(photo["terms"].startswith("https://creativecommons.org/"))
                else:
                    self.assertIn("portrait placeholder",page)
        self.assertEqual(routes,{x.name for x in directory.iterdir() if x.is_dir()})
        results = json.loads(Path("data/election-2026.json").read_text())["districts"]
        self.assertEqual(set(results), {k for k in people if not k.startswith("13-")})
        self.assertEqual(results["16-7"]["votes"],151437)
        self.assertEqual(results["16-7"]["person"],"14-37")
        self.assertEqual(len({v["winner"] for v in results.values()}),106)
        self.assertEqual(sum(k != v.get("person") for k,v in results.items()),23)
        for k,v in results.items():
            col, num = k.split("-")
            slug = {"14":"assembly","15":"senate","16":"house"}[col]
            page=html.unescape((directory / f"{slug}-{num}" / "index.html").read_text())
            self.assertIn(v["winner"],page)
            self.assertIn(f'{v["votes"]:,} votes districtwide',page)
            incoming=page.split('class="identity" data-cycle="2027" hidden>')[1].split("</section>")[0]
            bio=people.get(v.get("person"),{})
            self.assertIn("<h1>"+bio.get("name",v["winner"])+"</h1>",incoming)
            if k != v.get("person"):
                self.assertNotRegex(incoming,r'mailto:|tel:|Official website')
                self.assertIn("New office contacts unverified",incoming)
            else:
                self.assertIn(people[k]["site"],incoming)
            if "photo" in v:
                photos.add(v["photo"]["file"])
                for value in v["photo"].values():
                    self.assertIn(value,page)
            elif "photo" in bio:
                self.assertIn(bio["photo"]["file"],incoming)
        self.assertEqual(photos,{x.name for x in (root/"portraits").iterdir()})
        self.assertEqual(len(routes),len(people))
