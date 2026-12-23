// Compile stand-alone HTML. No MapLibre, city index or third-party calls on profile visits.
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  rmSync,
  copyFileSync,
} from "node:fs";
import { transformWithOxc } from "vite";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { byCount, districtPath, offices } from "../src/office.ts";
import {
  benchmarks,
  percent,
  delta,
  totals,
  type DistrictLayer,
  type Partition,
} from "../src/benchmarks.ts";

type Photo = {
  file: string;
  author: string;
  title: string;
  url: string;
  license: string;
  terms?: string;
};
type Person = {
  status: "serving" | "vacant" | "unknown";
  name?: string;
  party?: string;
  email?: string;
  phone?: string;
  site?: string;
  age?: number;
  bioguide?: string;
  wikidata?: string;
  photo?: Photo;
  statusSource?: string;
};
const out = "public/representatives/";
const {
  verified,
  offices: people,
}: { verified: string; offices: Record<string, Person> } = JSON.parse(
  read("data/offices.json", "utf8"),
);
const meta: {
  layers: DistrictLayer[];
  sources: Record<string, { updated: string; version: string }>;
  benchmarks: Partition[];
  boros: string[];
} = JSON.parse(read("public/data/manifest.json", "utf8"));
assert.equal(meta.layers.length, offices.length);
const planDate = meta.sources["82zj-84is"].updated;
const records = Object.values(people);
const coverage = (k: keyof Person) =>
  records.filter((r) => r[k] != null).length;
const fmt = (n: number) => n.toLocaleString("en-US");
const esc = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const link = (url: string, label: string) =>
  `<a href="${esc(url)}">${esc(label)}</a>`;
const name = (p: Person) =>
  p.status === "vacant"
    ? "Vacant seat"
    : p.status === "unknown"
      ? "Officeholder unverified"
      : p.name!;
const militaryNotice =
  "The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.";
const militaryPortraits = new Map([
  ["13-7.jpg", 9062503],
  ["13-30.jpg", 9685340],
  ["13-51.jpg", 9685343],
  ["14-49.jpg", 6477578],
  ["14-69.jpg", 9062784],
]);
const portraitSource = (file: string) => {
  if (file === "13-50.jpg")
    return " " + link("https://www.youtube.com/watch?v=dviGT7p-Spg", "Source video") + " · Unmodified Commons still.";
  const id = militaryPortraits.get(file);
  return id
    ? " " + link("https://www.dvidshub.net/image/" + id + "/", "Original military photograph") + " · Commons crop. " + militaryNotice
    : " Original thumbnail, displayed to fit.";
};
const photo = (p: Person, base: string, small = false) =>
  p.photo
    ? `<img class="portrait" src="${base}portraits/${p.photo.file}" alt="${small ? "" : "Portrait of " + esc(name(p))}" ${small ? 'loading="lazy"' : ""}>`
    : `<span class="portrait placeholder" aria-hidden="true">${
        p.name
          ? esc(
              p.name
                .split(" ")
                .filter((w) => !/^Jr/.test(w))
                .map((w) => w[0])
                .filter((_, i, a) => !i || i === a.length - 1)
                .join(""),
            )
          : "—"
      }</span>`;
const dateLabel = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
}).format(new Date(verified));
function shell(title: string, body: string, profile = false) {
  const root = profile ? "../../" : "../";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Tree Pit Atlas</title><link rel="icon" href="${root}tree.svg"><link rel="stylesheet" href="${profile ? "../" : ""}directory.css"></head>
 <body><header><nav aria-label="Atlas"><a class="brand" href="${root}"><img src="${root}tree.svg" alt="" width="34" height="34">Tree Pit Atlas</a><a href="${root}">Explore map →</a></nav></header>
 <main class="${profile ? "detail" : "rankings"}">${body}</main>
 <footer>Independent project · ${link("https://data.cityofnewyork.us/d/82zj-84is", "NYC Open Data")} · ${link((profile ? "../" : "") + "#method", "Sources & method")}</footer>
 ${profile ? "" : '<script type="module" src="directory.js"></script>'}</body></html>`;
}
type Polygon = number[][][];
// Match the fixed projection for the backdrop and the district highlight.
function paths(polygons: Polygon[]) {
  return polygons
    .map((poly) =>
      poly
        .map((ring) => {
          const points = ring.map(
            ([x, y]) =>
              Math.round((x + 74.27) * 590) +
              "," +
              Math.round((40.93 - y) * 775),
          );
          const simple = points.filter((p, i) => p !== points[i - 1]);
          return simple.length >= 3 ? "M" + simple.join(" ") + "Z" : "";
        })
        .join(""),
    )
    .join("");
}
const svg = (path: string, fill: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 350 350"><path fill-rule="evenodd" fill="${fill}" d="${path}"/></svg>`;
// Generated output only. A changed district list must not retain stale profiles.
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
copyFileSync("src/directory.css", out + "directory.css");
write(
  out + "directory.js",
  (await transformWithOxc(read("src/directory.ts", "utf8"), "src/directory.ts"))
    .code,
);
const boroughs = JSON.parse(read("public/data/boroughs.json", "utf8"));
write(
  out + "nyc.svg",
  svg(
    paths(
      boroughs.features.flatMap((b: any) =>
        b.geometry.type === "MultiPolygon"
          ? b.geometry.coordinates
          : [b.geometry.coordinates],
      ),
    ),
    "#c6dcd0",
  ),
);
const sections: string[] = [];
const seen = new Set<string>();
for (const layer of meta.layers) {
  const col = layer.column,
    office = offices[col - 13],
    label = office.label;
  const boundary = meta.sources[layer.source];
  const sourceUrl = "https://data.cityofnewyork.us/d/" + layer.source;
  const outlines = JSON.parse(
    gunzipSync(read("public/data/" + layer.source + ".bin")).toString(),
  );
  const { city, rows } = benchmarks(
    meta.benchmarks,
    col,
    0,
    Object.keys(layer.areas).map(Number),
  );
  const sorted = byCount(rows);
  const list = sorted
    .map((r) => {
      const key = col + "-" + r.id,
        slug = districtPath(col, r.id),
        p = people[key];
      assert(p && !seen.has(key), key);
      assert(["serving", "vacant", "unknown"].includes(p.status), key);
      if (p.site)
        assert(
          new URL(p.site).protocol === "https:" &&
            new URL(p.site).hostname.endsWith(".gov"),
          key,
        );
      if (p.age !== undefined)
        assert(
          Number.isInteger(p.age) && /^Q[0-9]+$/.test(p.wikidata ?? ""),
          key,
        );
      if (p.photo) {
        assert(
          p.photo.file.startsWith(key + ".") &&
            /^[0-9]+-[0-9]+\.(jpg|png|webp)$/.test(p.photo.file),
          key,
        );
        assert(
          p.photo.author &&
            p.photo.title &&
            p.photo.license &&
            p.photo.url.startsWith("https://"),
          key,
        );
      }
      seen.add(key);
      assert(
        p.status === "serving"
          ? p.name && p.party && p.site && (p.email || p.phone)
          : p.statusSource && !p.name && !p.photo && !p.age && !p.party,
        key,
      );
      const display = esc(name(p)),
        boroughs = layer.areas[r.id].map((n) => meta.boros[n]).join(" + ");
      const contact = [
        p.email && link("mailto:" + p.email, p.email),
        p.phone && link("tel:+1" + p.phone.replaceAll("-", ""), p.phone),
        p.site && link(p.site, "Official website →"),
      ]
        .filter(Boolean)
        .join("");
      const image = p.photo;
      const credits = image
        ? `<p>Portrait · ${esc(image.author)} · ${link(image.url, image.title)} · ${image.terms ? link(image.terms, image.license) : esc(image.license)}.${portraitSource(image.file)}</p>`
        : "";
      const cv = p.bioguide
        ? link(
            "https://bioguide.congress.gov/search/bio/" + p.bioguide,
            "Congressional biography",
          )
        : col === 15 && p.site
          ? link(p.site + "/contact", "Office contacts")
          : "";
      const age =
        p.age != null
          ? `<p>Age at review · ${p.age}. ${link(p.bioguide ? "https://unitedstates.github.io/congress-legislators/legislators-current.json" : "https://data.openstates.org/people/current/ny.csv", p.bioguide ? "Congress Legislators" : "Open States")} and ${link("https://www.wikidata.org/wiki/" + p.wikidata + "#P569", "Wikidata")}.</p>`
          : "";
      const bar = (title: string, value: number | null) =>
        `<div class="bar"><span>${title}</span><div><i style="width:${value ?? 0}%"></i></div><b>${percent(value)}</b></div>`;
      const path = paths(outlines[r.id]);
      assert(path);
      const portions = meta.benchmarks[col - 11][r.id] ?? [];
      const areaName = label + " " + r.id;
      const profile = `<div class="line"><a href="../?office=${office.slug}">← ${label} rankings</a><span>As of ${dateLabel}</span></div>
  <section class="identity">${photo(p, "../../")}<div><div class="kicker">${label} · District ${r.id}</div>
   <h1>${display}</h1><p>${esc(p.party || "Party unavailable")} <span>·</span> Age ${p.age ?? "unavailable"} <span>·</span> ${office.term}</p>
   <div class="contact">${contact || link(office.source, "Office directory")}</div></div></section>
  <section class="snapshot"><div class="stats"><div class="kicker">NYC portion · ${planDate}</div><h2>${areaName}</h2>
   <p>${boroughs}</p><div class="figures"><div><strong>${fmt(r.empty)}</strong>Recorded empty</div><div><strong>${fmt(r.total)}</strong>Street inventory</div><div><strong>#${r.rank}<small> / ${rows.length}</small></strong>Count rank</div></div>
   <h3>Recorded-empty share</h3>${bar("District", r.rate)}${bar(r.boroughs.length > 1 ? "Borough blend" : "Borough", r.reference)}${bar("NYC", city.rate)}
   <p class="delta">${r.rate === null ? "No comparable inventory" : delta(r.rate, city.rate) + " percentage points vs NYC"}</p></div>
   <div class="locator"><svg viewBox="0 0 350 350" role="img" aria-label="${areaName} within NYC"><path d="${path}" fill-rule="evenodd" fill="#006452" stroke="#005345" stroke-width="1"/></svg>
   <a class="primary" href="../../?district=${slug}">View district on map →</a></div></section>
   <p class="context">NYC Parks manages street trees. District records do not measure an official’s performance or confirm physical vacancy.</p>
   <details><summary>Inventory, sources & credits</summary>
   <p>Rank by recorded-empty count within ${label}. Street records marked Empty ÷ (Empty + Populated). ${fmt(r.emptyApprox)} Empty and ${fmt(r.approx)} inventory records use approximate locations.</p>
   ${portions.map((part) => `<p>${meta.boros[part[0]]} · ${fmt(part[1])} of ${fmt(part[2])} (${percent(totals([part]).rate)})</p>`).join("")}
   <p>${link(sourceUrl, "DCP " + boundary.version)} · ${boundary.updated} · ${office.plan}. NYC portions only.</p>
   <p>${link(office.source, label + " directory")} · ${dateLabel} ${cv ? "· " + cv : ""} ${p.statusSource ? link(p.statusSource, "Seat status") : ""}${col === 14 ? " · " + link("https://data.openstates.org/people/current/ny.csv", "Party source") : ""}</p>${age}${credits}</details>`;
      mkdirSync(out + slug, { recursive: true });
      write(
        out + slug + "/index.html",
        shell(name(p) + " · " + areaName, profile, true),
      );
      return `<li data-id="${r.id}" data-name="${display}" data-count="${r.empty}" data-total="${r.total}" data-share="${r.rate ?? -1}" data-search="${display} ${label} ${office.slug} district ${r.id} ${boroughs}"><a href="./${slug}/" class="entry">
  <span class="rank"><span class="sr">Count rank </span>${r.rank}</span>
  <span class="member">${photo(p, "../", true)}<span><strong>${display}</strong><small>District ${r.id} · ${boroughs}</small></span></span>
  <span class="quantity"><i aria-hidden="true"><b style="width:${(100 * r.empty) / Math.max(1, sorted[0].empty)}%"></b></i><span class="sr">Empty </span>${fmt(r.empty)}</span>
  <span class="rate"><span class="sr">Share </span>${percent(r.rate)}</span><span class="total"><span class="sr">Inventory </span>${fmt(r.total)}</span><span class="arrow" aria-hidden="true">›</span></a></li>`;
    })
    .join("");
  sections.push(
    `<section data-office="${office.slug}"><h2>${label} <small>${rows.length} districts</small></h2><div class="head entry" aria-hidden="true"><span>Rank</span><span>Representative</span><span>Empty</span><span class="rate">Share</span><span class="total">Inventory</span></div><ol>${list}</ol></section>`,
  );
}
assert.equal(seen.size, records.length);
const method = `<details id="method"><summary>Sources & method</summary>
 <p>Ranks use ${link("https://data.cityofnewyork.us/d/82zj-84is", "NYC planting spaces")} dated ${planDate}. Unassigned records stay outside the district rankings. Each office ranks NYC portions by street records marked Empty. Bar lengths compare counts with the highest count in that office. Equal counts share rank and skip subsequent positions. Search and sort preserve these ranks. District number breaks display ties.</p>
 <p>Inventory counts mapped, unambiguous Empty and Populated street records. Share divides Empty by this inventory. Borough blends weight each borough’s share by its inventory in the district. These figures are independent of map filters. Approximate points may cross boundaries. A recorded status does not establish vacancy, suitability or a plan.</p>
 <p>As of ${dateLabel} · ${coverage("name")} serving members across ${seen.size} districts. ${coverage("email")} office emails, ${coverage("phone")} office phones, ${coverage("site")} official websites, ${coverage("photo")} credited portraits and ${coverage("age")} ages. Initials indicate no verified reusable portrait. Age is calculated at review only when full birth dates agree across two sources. Unverified fields are omitted or labeled unavailable.</p>
 <p>${offices.map((o) => link(o.source, o.label)).join(" · ")}. Assembly party uses ${link("https://data.openstates.org/people/current/ny.csv", "Open States")} primary affiliation. Senate preserves all listed affiliations. Contacts and portraits are sourced on each page. ${militaryNotice}</p>
 <p>The 2025–26 state term and 119th Congress turn over in January 2027. Verify serving names and boundaries with each office before relying on this snapshot. ${link("https://www.house.gov/representatives/find-your-representative", "House district lookup")}</p></details>`;
write(
  out + "index.html",
  shell(
    "Representatives",
    `<div class="line"><span class="kicker">New York City</span><span>Roster · ${dateLabel}</span></div><h1>Representatives</h1>
<p class="intro">Ranked by recorded-empty street spaces within each office · NYC portions · ${planDate}</p>
<div class="filters"><label>Search<input type="search" id="person" placeholder="Name, district or borough"></label>
<label>Office<select id="office"><option value="">All offices</option>${offices.map((o) => `<option value="${o.slug}">${o.label}</option>`).join("")}</select></label>
<label>Sort by<select id="sort"><option value="count">Empty count ↓</option><option value="share">Empty share ↓</option><option value="total">Street inventory ↓</option><option value="name">Name A–Z</option><option value="district">District number</option></select></label>
<button id="clear">Reset</button></div>
<div class="line result"><span id="matches" role="status">${seen.size} districts</span><a href="#method">Sources & method</a></div>
<p class="explain">Ranks describe district records. They do not rate representatives or confirm physical vacancy.</p>
${sections.join("")}${method}`,
  ),
);
console.log(
  "Profiles",
  seen.size,
  "portraits",
  coverage("photo"),
  "ages",
  coverage("age"),
);
