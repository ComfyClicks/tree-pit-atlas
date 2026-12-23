import fs from "node:fs";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const dir = process.env.TEST_DIR || "dist",
  base = "http://127.0.0.1:4836/";
const server = spawn(
  "python3",
  ["-m", "http.server", "4836", "-b", "127.0.0.1", "-d", dir],
  { stdio: "ignore" },
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({
  viewport: { width: 1280, height: 920 },
  reducedMotion: "reduce",
});
const errors = [],
  requests = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("request", (r) => requests.push(r.url()));
p.setDefaultTimeout(35000);
const q = (s) => p.locator(s);
const go = async (query, ready = query.split("&")[0]) => {
  await p.goto(base + "explore.html?view=" + query);
  await q(`body[data-ready="${ready}"]`).waitFor();
};
async function download() {
  const wait = p.waitForEvent("download", { timeout: 90000 });
  await q("#download").press("Enter");
  return fs
    .readFileSync(await (await wait).path(), "utf8")
    .trim()
    .split("\r\n");
}
const shot = async (title) =>
  p.screenshot({ path: "evidence/Atlas-v11.1-" + title + ".png" });
fs.mkdirSync("evidence", { recursive: true });
try {
  await p.waitForTimeout(400);
  await p.route("https://**", (r) => r.abort());
  for (const link of [
    "inspect&ids=6",
    "inspect&scope=13-999",
    "quality&scope=13-6&scope=11-4",
    "inspect&scope=12-01",
    "inspect&scope=13-6&office=senate",
    "quality&scope=13-6&ids=50",
    "quality&issue=missing",
    "inspect&cover=91",
    "inspect&minimum=100%25",
    "inspect&district=council-999",
    "inspect&inspectPrecision=bad",
    "inspect&scope=group-850",
    "changes&area=9999",
    "inspect&scope=13-999",
  ]) {
    await go(link, "invalid");
    assert.ok(await q("#download").isDisabled());
    assert.match(await q("#loading").innerText(), /invalid/);
  }
  await shot("Invalid");
  await q("#loading a").press("Enter");
  await q('body[data-ready="inspect"]').waitFor();
  const city = await download();
  assert.equal(city.length, 2088);
  assert.ok(
    city
      .slice(1)
      .every(
        (r) => r.includes("scope=citywide") && r.includes('"New York City"'),
      ),
  );
  assert.equal(
    city.filter((r) => r.includes("Full · living condition")).length,
    43,
  );
  assert.equal(
    city.filter((r) => r.includes("Tied date") && !r.includes("Criteria"))
      .length,
    33,
  );
  assert.ok(
    city.some(
      (r) =>
        r.includes('"432115"') &&
        r.includes("26657587") &&
        r.includes("Full / Excellent"),
    ),
  );
  assert.ok(
    city.some(
      (r) =>
        r.includes('"15005686"') &&
        r.includes("32132687") &&
        r.includes("Full / Critical"),
    ),
  );
  assert.equal(city.filter((r) => r.includes("2 at point")).length, 2);
  await shot("Inspection");
  await q("#observation").selectOption("structure");
  assert.equal((await download()).length, 196);
  await q("#observation").selectOption("full");
  assert.equal((await download()).length, 44);
  await q('[data-i="0"]').press("Enter");
  assert.match(await q("#picked").innerText(), /Full \//);
  await shot("Observation");
  await go("inspect&scope=13-6");
  assert.ok(await q("#download").isDisabled());
  await go("quality&scope=13-6");
  let six = await download();
  assert.equal(six.length, 226);
  assert.ok(
    six
      .slice(1)
      .every((r) => r.includes("scope=13-6") && r.includes("City Council 6")),
  );
  await go("inspect&scope=12-94");
  await q('#views a[href*="view=changes"]').press("Enter");
  await q("#area").selectOption("10");
  assert.match(await q("#mapLink").getAttribute("href"), /scope=12-10/);
  await q('#views a[href*="view=quality"]').press("Enter");
  await q('body[data-ready="quality"]').waitFor();
  assert.equal(await q("#scope").inputValue(), "12-10");
  const nta = await download();
  assert.ok(
    nta.length > 1 &&
      nta
        .slice(1)
        .every((r) => r.includes("scope=12-10") && r.includes("BK0301")),
  );
  await p.goBack();
  await q('body[data-ready="changes"]').waitFor();
  assert.equal(await q("#area").inputValue(), "10");
  console.log(
    "Invalid and conflicting URLs, city, zero, district and NTA exports, tied observations and Back passed",
  );
  // Hold one partition until all filter changes have reached the UI.
  const expectTrees = (rows, count, label) => {
    assert.equal(rows.length, count + 1);
    const ids = new Set();
    for (const row of rows.slice(1)) {
      const match = /^"Tree (\d+)","\d+","([^"]+)"/.exec(row);
      assert.ok(match && match[2] === label);
      ids.add(match[1]);
    }
    assert.equal(ids.size, count);
  };
  const detail = "**/forest/1.bin";
  let release;
  const gate = new Promise((resolve) => {
    release = () => resolve(true);
  });
  await p.route(
    detail,
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  await go("species");
  await q("#taxon").selectOption("109");
  assert.match(await q(".keys").innerText(), /13,583/);
  const pending = download();
  await q("#detailStatus").filter({ hasText: "Loading" }).waitFor();
  assert.ok(await q("#download").isDisabled());
  await q("#taxon").selectOption("213");
  await q("[data-species]").first().press("Enter");
  await q("#records").selectOption("empty");
  await q("#records").selectOption("living");
  await q("#taxon").selectOption("213");
  assert.match(await q(".keys").innerText(), /12,631/);
  release();
  expectTrees(await pending, 13583, "Fraxinus pennsylvanica · Green ash");
  assert.equal(await q("#taxon").inputValue(), "213");
  expectTrees(await download(), 12631, "Quercus bicolor · swamp white oak");

  let emitted = 0;
  const countDownloads = () => {
    emitted++;
  };
  p.on("download", countDownloads);
  await p.route(detail, (route) => route.abort(), { times: 1 });
  await go("species&taxon=205");
  await q("#download").press("Enter");
  await q("#detailStatus").filter({ hasText: "retry" }).waitFor();
  assert.ok(await q("#download").isEnabled());
  await q("#loadRecords").press("Enter");
  await q(".pager").waitFor();
  assert.equal(emitted, 0);
  p.off("download", countDownloads);
  expectTrees(await download(), 1879, "Prunus × yedoensis · Yoshino cherry");

  const tab = async (name) => {
    await q(`#views a[href*="view=${name}"]`).press("Enter");
    await q(`body[data-ready="${name}"]`).waitFor();
  };
  await tab("map");
  await q("#inspect").selectOption("6");
  await tab("species");
  const council = async () => {
    await q('body[data-ready="species"]').waitFor();
    assert.equal(await q("#scope").inputValue(), "13-6");
    assert.equal(await q("#taxon").inputValue(), "");
    assert.match(await q("#summary").innerText(), /7,106/);
  };
  await council();
  await p.goBack();
  await q('body[data-ready="map"]').waitFor();
  await p.goBack();
  await q('body[data-ready="species"]').waitFor();
  assert.equal(await q("#taxon").inputValue(), "205");
  await p.goForward();
  await q('body[data-ready="map"]').waitFor();
  await p.goForward();
  await council();
  for (const link of [
    "species&taxon=9999",
    "species&scope=13-6&taxon=205",
    "species&taxon=109&taxon=213",
    "species&records=invalid",
    "species&scope=13-999",
    "health&ids=999&office=house",
  ]) {
    await go(link, "invalid");
    assert.ok(await q("#download").isDisabled());
  }
  await go("health&ids=3&office=house");
  await tab("quality");
  assert.equal(await q("#scope").inputValue(), "16-3");
  const house = await download();
  assert.equal(house.length, 435);
  assert.ok(house.slice(1).every((r) => r.includes("scope=16-3")));
  // Synthetic changed total for the source note only, never written to dist.
  await p.route(
    "**/data/manifest.json",
    async (r) => {
      const manifest = await (await r.fetch()).json();
      manifest.inventory.mappedPopulated++;
      await r.fulfill({ json: manifest });
    },
    { times: 1 },
  );
  await go("activity");
  assert.match(await q("#sources").textContent(), /908,340 comparable/);
  console.log(
    "Species export intent, retry, district history and source total passed",
  );

  requests.length = 0;
  await go("species");
  assert.match(await q("#summary").innerText(), /707,303/);
  assert.match(await q("#summary").innerText(), /295,209/);
  assert.ok(
    requests.some((s) => s.endsWith("overview.bin")) &&
      !requests.some((s) => /forest\/\d.bin/.test(s)),
  );
  await shot("Species");
  await q("#records").selectOption("both");
  assert.match(await q("#summary").innerText(), /135,993/);
  await q("#records").selectOption("living");
  await q("[data-species]").first().click();
  const expected = Number(
    (await q(".keys").innerText()).split(" ")[0].replaceAll(",", ""),
  );
  const full = await download();
  assert.equal(full.length, expected + 1);
  assert.ok(
    full
      .slice(1)
      .every(
        (row) =>
          /^"Tree [0-9]+","[0-9]+",/.test(row) &&
          /,-7[34]\.\d{6},40\.\d{6}$/.test(row),
      ),
  );
  assert.equal(requests.filter((s) => /forest\/\d.bin/.test(s)).length, 5);
  console.log("Citywide overview and full filtered export", expected);
  await q("#taxon").selectOption("");
  await q("#records").selectOption("both");
  assert.match(await q(".pager").innerText(), /843,296/);
  await q('[data-i="0"]').press("Enter");
  await q("#picked h2").waitFor();
  await p.setViewportSize({ width: 390, height: 920 });
  await go("inspect");
  await shot("Mobile");
  await p.setViewportSize({ width: 1280, height: 800 });
  let working = false,
    success = 0,
    miss = 0;
  // Test only. A local style and TileJSON exercise the actual MapLibre worker.
  await p.route("https://tiles.openfreemap.org/**", async (r) => {
    const url = r.request().url();
    const root = "https://tiles.openfreemap.org/";
    if (url.includes("styles/positron"))
      return r.fulfill({
        json: {
          version: 8,
          sources: {
            openmaptiles: { type: "vector", url: root + "test.json" },
          },
          layers: [
            {
              id: "background",
              type: "background",
              paint: { "background-color": "#dbecdd" },
            },
            {
              id: "land",
              type: "fill",
              source: "openmaptiles",
              "source-layer": "landuse",
            },
          ],
        },
      });
    if (url.includes("test.json"))
      return r.fulfill({
        json: {
          tilejson: "3.0.0",
          minzoom: 0,
          maxzoom: 14,
          tiles: [root + "test/{z}/{x}/{y}.pbf"],
        },
      });
    if (!working) {
      miss++;
      return r.abort();
    }
    success++;
    return r.fulfill({ status: 204 });
  });
  for (const [page, notice] of [
    ["", "#notice"],
    ["explore.html?view=inspect", "#baseStatus"],
  ]) {
    working = false;
    miss = 0;
    success = 0;
    await p.goto(base + page);
    const retry = q(notice + " button");
    await retry.waitFor();
    assert.ok(miss >= 2);
    await p.waitForTimeout(600);
    await shot(page ? "ExploreOutage" : "MapOutage");
    working = true;
    await retry.press("Enter");
    await p.waitForTimeout(3200);
    assert.ok(success > 0 && (await q(notice).isHidden()));
    console.log(page || "Home", "fallback and retry", miss, success);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.kill();
}
