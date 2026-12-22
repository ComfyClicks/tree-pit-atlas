import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader"],
  proxy: process.env.HTTPS_PROXY
    ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" }
    : undefined,
});
const base = process.env.TEST_URL || "http://127.0.0.1:4173/";
const server = process.env.TEST_URL
  ? null
  : spawn(
      "python3",
      [
        "-m",
        "http.server",
        "4173",
        "--bind",
        "127.0.0.1",
        "--directory",
        process.env.TEST_DIR || "dist",
      ],
      { stdio: "ignore" },
    );
if (server) await new Promise((resolve) => setTimeout(resolve, 500));
const manifest = JSON.parse(fs.readFileSync("dist/data/manifest.json", "utf8"));
fs.mkdirSync("evidence", { recursive: true });
const errors = [];
const p = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  ignoreHTTPSErrors: !!process.env.TEST_PROXY_CA,
});
p.on("console", (m) => {
  if (["warning", "error"].includes(m.type()))
    console.log(m.text().slice(0, 180));
});
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e);
});
let tiles = 0;
p.on("response", (r) => {
  if (r.ok() && r.url().includes("/planet/")) tiles++;
});
p.on("requestfailed", (r) => {
  if (!r.failure().errorText.includes("ABORTED"))
    console.log("Failed", r.url().slice(0, 100), r.failure());
});
const $ = (s) => p.locator(s);
async function capture(name) {
  await p.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(700);
  assert.equal(
    await p.evaluate(() => document.body.scrollWidth <= innerWidth),
    true,
  );
  if (!process.env.OFFLINE)
    await p.screenshot({ path: "evidence/" + name + ".png" });
  console.log(
    name,
    await $("#count").textContent(),
    await $("#listTitle").textContent(),
    "tile responses",
    tiles,
  );
}
async function accessibility() {
  await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const issues = await p.evaluate(async () =>
    (
      await window.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
      })
    ).violations.map((v) => [v.id, v.nodes.map((n) => n.target).slice(0, 5)]),
  );
  console.log("axe", JSON.stringify(issues));
  if (issues.length) errors.push(JSON.stringify(issues));
}
async function toggle(id) {
  await $("#" + id).focus();
  await p.keyboard.press("Enter");
  assert.equal(await $("#" + id).getAttribute("aria-pressed"), "true");
}
const count = async () =>
  Number((await $("#count strong").textContent()).replaceAll(",", ""));
async function filters(open) {
  if ((await $("#adjust").getAttribute("aria-expanded")) !== String(open))
    await $("#adjust").click();
}
async function noClip() {
  const overflow = await p.evaluate(() =>
    ["#canvas", "#side", "#comparison", "header", "#scope"].filter((s) => {
      const e = document.querySelector(s);
      return e.scrollWidth > e.clientWidth + 2;
    }),
  );
  assert.deepEqual(overflow, []);
}
try {
  if (process.env.OFFLINE)
    await p.route("https://tiles.openfreemap.org/**", (r) => r.abort());
  await p.goto(base);
  await $("#count strong").waitFor({ timeout: 25000 });
  const a = manifest.audit.streetEmpty;
  assert.equal(await count(), a.total);
  await $("#dots").waitFor();
  await capture("Atlas-v5-Spaces");
  async function surfaces(mobile = false) {
    await $("#home").click();
    for (const mode of ["heat", "columns"]) {
      await toggle(mode);
      await noClip();
      assert.equal(await count(), a.total);
      assert.equal(await $("#cells strong").first().textContent(), "557");
      assert.equal(await $("#camera").isVisible(), mode === "columns");
      if (mobile && p.viewportSize().width !== 390) continue;
      await capture(
        "Atlas-v5-" +
          (mobile ? "Mobile-" : "") +
          (mode === "heat" ? "Heatmap" : "Columns"),
      );
      await accessibility();
      if (mode === "columns") {
        for (const button of ["right", "left", "tilt", "north"]) {
          await $("#" + button).focus();
          await p.keyboard.press("Enter");
          if (button === "tilt")
            assert.match(await $("#tilt").textContent(), /58/);
        }
        assert.match(await $("#tilt").textContent(), /45/);
        assert.equal(await count(), a.total);
      }
    }
    await toggle("spaces");
    assert.equal(await count(), a.total);
    assert.equal(await $("#camera").isHidden(), true);
  }
  await surfaces();
  await accessibility();
  await toggle("density");
  await capture("Atlas-v5-Density");
  await accessibility();
  assert.equal(await count(), a.total);
  await toggle("compare");
  await capture("Atlas-v5-Compare");
  await accessibility();
  const totals = await $("#comparison tbody tr").evaluateAll((rows) =>
    rows.map((r) =>
      [...r.querySelectorAll("td")].map((c) =>
        Number(c.textContent.replaceAll(",", "")),
      ),
    ),
  );
  for (const [i, x] of [a.total, a.openPlanting, a.conflict].entries())
    assert.equal(
      totals.reduce((n, r) => n + r[i], 0),
      x,
    );
  const level = async (n) => $("#level").selectOption(String(n));
  const row4 = (i) => $(".bench [data-id='" + i + "']");
  const city4 = async () =>
    assert.equal(await $(".reference strong").textContent(), "14.97%");
  async function district(col, id) {
    await $("#district").focus();
    await p.keyboard.press("Enter");
    await $("#districtKind").selectOption(String(col));
    await $("#find").fill(String(id));
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    const parts = manifest.benchmarks[col - 11][id];
    assert.equal(
      await count(),
      parts.reduce((s, v) => s + v[1], 0),
    );
    assert.equal(await $("#level").inputValue(), String(col));
  }
  await toggle("fixed");
  await city4();
  assert.equal(await $(".bench tbody tr").count(), 5);
  await capture("Atlas-v5-Boroughs");
  await accessibility();
  await level(12);
  await city4();
  await accessibility();
  await $("#chartMode").click();
  await noClip();
  await $("#chartMode").click();
  await level(13);
  await city4();
  assert.match(await row4(6).textContent(), /806 of 8,216.*9.81%/s);
  await row4(6).locator("button").click();
  assert.equal(await count(), 806);
  await capture("Atlas-v5-Council6");
  await accessibility();
  await $("#list .entry").first().click();
  await $("#history h3").first().waitFor();
  assert.match(
    await $(".districtInfo").textContent(),
    /City Council 6.*State Assembly.*State Senate.*U.S. House/,
  );
  await $("#back").click();
  await toggle("heat");
  assert.equal(await count(), 806);
  await toggle("columns");
  assert.equal(await count(), 806);
  const exp4 = p.waitForEvent("download");
  await $("#export").click();
  const csv4 = fs.readFileSync(await (await exp4).path(), "utf8").split("\r\n");
  assert.match(csv4.shift(), /city_council,ny_assembly,ny_senate,us_house/);
  assert.equal(csv4.length, 806);
  assert.ok(csv4.every((l) => /,"6","\d+","\d+","\d+"$/.test(l)));
  await toggle("compare");
  await city4();
  await capture("Atlas-v5-Share");
  const shareDownload = p.waitForEvent("download");
  await $("#shareCsv").click();
  const shares = fs
    .readFileSync(await (await shareDownload).path(), "utf8")
    .split("\r\n");
  assert.match(shares[0], /gap_city_pp,gap_borough_pp/);
  assert.match(
    shares[1],
    /"City Council","6","City Council 6","NYC","806","8216"/,
  );
  assert.equal(shares.length, 53);

  await accessibility();
  await filters(true);
  await $("#evidence").selectOption("16");
  await city4();
  assert.match(await row4(6).textContent(), /806 of 8,216/);
  await $("#reset").click();
  await filters(false);
  await district(13, 50);
  await city4();
  assert.match(await row4(50).textContent(), /5,440 of 44,007.*blend/s);
  for (const [b, n, t] of [
    [3, 214, "1,640"],
    [5, 5226, "42,367"],
  ]) {
    await filters(true);
    await $("#boro").selectOption(String(b));
    await filters(false);
    await city4();
    assert.equal(await count(), n);
    assert.ok((await row4(50).textContent()).includes(String(t)));
  }
  await filters(true);
  await $("#reset").click();
  await filters(false);
  for (const [col, id] of [
    [13, 6],
    [14, 33],
    [15, 17],
    [16, 13],
  ]) {
    await level(col);
    await city4();
    await toggle("live");
    assert.equal(
      await $(".areas tbody tr").count(),
      Object.keys(manifest.layers[col - 13].areas).length,
    );
    await district(col, id);
    await toggle("density");
    await noClip();
    await toggle("compare");
    assert.equal(await $(".areas tbody tr").count(), 1);
    await toggle("fixed");
    await city4();
    await $("#clearPlace").click();
  }
  await toggle("live");
  await level(11);

  const geo = manifest.neighborhoods;
  const nTotal = (query, col = 2) =>
    geo.totals[geo.areas.findIndex((a) => a.code === query)][col];
  const groupTotal = (prefix) =>
    geo.groups
      .find((g) => g.alias === prefix)
      .members.reduce((n, i) => n + geo.totals[i][2], 0);
  const search = async (q) => {
    await $("#neighborhood").focus();
    await p.keyboard.press("Enter");
    assert.ok(await $("#find").evaluate((e) => document.activeElement === e));
    await $("#find").fill(q);
  };
  async function pick(q, expected) {
    await search(q);
    await p.keyboard.press("Enter");
    assert.equal(await count(), expected, q);
    console.log("Picked", q, expected);
  }
  await level(12);
  const ranked = await $(".areas tbody tr").evaluateAll((rows) =>
    rows.map((row) =>
      [...row.querySelectorAll("td")].map((c) =>
        Number(c.textContent.replaceAll(",", "")),
      ),
    ),
  );
  assert.equal(ranked.length, geo.totals.filter((t) => t[2]).length);
  for (const [i, x] of [a.total, a.openPlanting, a.conflict].entries())
    assert.equal(
      ranked.reduce((sum, t) => sum + t[i], 0),
      x,
    );
  assert.ok(ranked.every((t, i) => !i || t[0] <= ranked[i - 1][0]));
  await capture("Atlas-v5-Neighborhoods");
  await accessibility();
  await $(".areas button").first().click();
  assert.equal(await count(), ranked[0][0]);
  await $("#clearPlace").click();
  await search("U.W.S.");
  assert.equal(await $("#options button").count(), 4);
  await accessibility();
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  assert.equal(await count(), groupTotal("UWS"));
  await $("#members summary").click();
  assert.match(
    await $("#members").textContent(),
    /Lincoln Square.*Central.*Manhattan Valley/,
  );
  await capture("Atlas-v5-UWS");
  await toggle("compare");
  assert.equal(await $(".areas tbody tr").count(), 3);
  await toggle("density");
  assert.equal(await count(), groupTotal("UWS"));
  await pick("ues", groupTotal("UES"));
  await pick("LES", nTotal("MN0302"));
  await pick("Flatiron", nTotal("MN0501"));
  assert.match(
    await $("#neighborhood").textContent(),
    /Midtown South-Flatiron-Union Square/,
  );
  await pick("Williamsburg", nTotal("BK0102"));
  await search("Williamsburg");
  assert.equal(await $("#options button").count(), 4);
  await capture("Atlas-v5-Picker");
  await $("#options button").filter({ hasText: "Group" }).click();
  assert.equal(await count(), groupTotal("Greater Williamsburg"));
  await capture("Atlas-v5-Williamsburg");
  const save = p.waitForEvent("download");
  await $("#export").click();
  const lines = fs
    .readFileSync(await (await save).path(), "utf8")
    .split("\r\n");
  assert.match(lines.shift(), /nta2020,nta_name,nta_snapshot/);
  assert.equal(lines.length, await count());
  for (const code of ["BK0102", "BK0103", "BK0104"])
    assert.equal(
      lines.filter((line) => line.includes('"' + code + '"')).length,
      nTotal(code),
    );
  await filters(true);
  await $("#precision").selectOption("1");
  assert.equal(
    await count(),
    ["BK0102", "BK0103", "BK0104"].reduce((n, code) => n + nTotal(code, 3), 0),
  );
  await $("#boro").selectOption("1");
  assert.ok(await $("#clearPlace").isHidden());
  await search("Williamsburg");
  assert.equal(await $("#options button").count(), 0);
  await p.keyboard.press("Escape");
  assert.ok(await $("#picker").isHidden());
  await $("#reset").click();
  await filters(false);
  await pick("Unassigned", nTotal(""));
  await $("#clearPlace").click();
  await pick("Marble Hill", nTotal("BX0802"));
  await filters(true);
  await $("#boro").selectOption("2");
  const bronx = await count();
  await $("#boro").selectOption("1");
  assert.equal(bronx + (await count()), nTotal("BX0802"));
  assert.equal(await count(), 27);
  await filters(false);
  await toggle("spaces");
  await $("#list .entry").first().click();
  await $("#history h3").first().waitFor();
  assert.match(
    await $("#detail").textContent(),
    /Kingsbridge-Marble Hill.*Listed under Bronx/,
  );
  await $("#back").click();
  await filters(true);
  await $("#reset").click();
  await filters(false);
  await toggle("compare");
  await level(11);
  assert.equal(await count(), a.total);

  await filters(true);
  await $("#evidence").selectOption("256");
  assert.equal(await count(), a.openPlanting);
  for (const view of ["heat", "columns", "density"]) {
    await toggle(view);
    assert.equal(await count(), a.openPlanting);
  }
  await toggle("heat");
  assert.equal(await count(), a.openPlanting);
  assert.equal(await $("#evidence").inputValue(), "256");
  await filters(false);
  await $("#cells .entry").first().focus();
  await p.keyboard.press("Enter");
  assert.ok((await count()) < a.openPlanting);
  await toggle("spaces");
  await filters(true);
  await $("#reset").click();
  assert.equal(await count(), a.total);
  await accessibility();
  await $("#boro").focus();
  await p.keyboard.press("Escape");
  assert.equal(await $("#adjust").getAttribute("aria-expanded"), "false");
  const point = await $("#dots").evaluate((c) => {
    if (!(c instanceof HTMLCanvasElement)) throw Error("Missing map canvas");
    const a = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    for (let y = Math.round(c.height * 0.3); y < c.height * 0.8; y++)
      for (let x = Math.round(c.width * 0.3); x < c.width * 0.7; x++) {
        const i = 4 * (x + y * c.width);
        if (
          a[i] === 7 &&
          a[i + 1] === 89 &&
          a[i + 2] === 78 &&
          a[i + 3] === 255
        )
          return [
            x + c.getBoundingClientRect().x,
            y + c.getBoundingClientRect().y,
          ];
      }
  });
  assert.ok(point);
  await p.mouse.click(point[0], point[1]);
  assert.ok((await count()) < a.total);
  await $("#west").click();
  await capture("Atlas-v5-West");
  const before = await count();
  await p.mouse.move(850, 450);
  await p.mouse.down();
  await p.mouse.move(1020, 510, { steps: 8 });
  await p.mouse.up();
  await p.waitForTimeout(800);
  assert.notEqual(await count(), before);
  await $("#west").click();
  await filters(true);
  await $("#evidence").selectOption("256");
  await filters(false);
  await $("#list .entry").first().click();
  await $("#history h3").first().waitFor();
  assert.match(await $("#history").textContent(), /Order #/);
  await capture("Atlas-v5-History");
  await accessibility();
  await p.keyboard.press("Escape");
  await $("#home").click();
  assert.equal(await count(), a.openPlanting);
  await filters(true);
  await $("#evidence").selectOption("-1");
  assert.equal(await count(), a.total - a.openPlanting);
  await $("#reset").click();
  for (let i = 1; i <= 5; i++) {
    await $("#boro").selectOption(String(i));
    assert.ok((await count()) > 0);
    console.log("Borough", i, await count());
  }
  await $("#reset").click();
  await $("#precision").selectOption("1");
  assert.equal(await count(), a.approximate);
  await $("#precision").selectOption("-1");
  await $("#q").fill("10024");
  await $("#q").press("Enter");
  await toggle("density");
  const expected = await count();
  const download = p.waitForEvent("download");
  await $("#export").click();
  const csv = fs.readFileSync(await (await download).path(), "utf8");
  assert.ok(csv.startsWith("space_id,") && expected > 0);
  assert.equal(csv.split("\r\n").length - 1, expected);
  await filters(true);
  await $("#status").selectOption("1");
  await $("#site").selectOption("1");
  await $("#q").fill("ZZZNOMATCH");
  await $("#q").press("Enter");
  assert.equal(await count(), 0);
  for (const view of ["heat", "columns"]) {
    await toggle(view);
    assert.equal(await count(), 0);
    assert.ok(await $("#export").isDisabled());
    assert.match(await $("#cells").textContent(), /No matching/);
  }
  await toggle("compare");
  assert.equal(await count(), 0);
  await $("#reset").click();
  await filters(false);
  await $("#notes").click();
  await $("#sources a").first().waitFor();
  await accessibility();
  await p.keyboard.press("Escape");
  await toggle("spaces");
  for (const [width, height] of [
    [320, 640],
    [768, 1024],
    [1024, 768],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(350);
    await surfaces(true);
    await $("#west").click();
    await noClip();
    if (width === 390) {
      await capture("Atlas-v5-Mobile");
      await accessibility();
    }
    await toggle("compare");
    await noClip();
    if (width === 390) {
      await capture("Atlas-v5-Mobile-Compare");
      await accessibility();
    }
    await level(13);
    await toggle("fixed");
    await noClip();
    await district(13, 6);
    await city4();
    await noClip();
    if (width === 390) {
      await capture("Atlas-v5-Mobile-Council");
      await accessibility();
    }
    await $("#clearPlace").click();
    await toggle("live");
    await level(12);
    await noClip();
    await search("UWS");
    if (width === 390) await accessibility();
    await p.keyboard.press("Enter");
    assert.equal(await count(), groupTotal("UWS"));
    await noClip();
    if (width === 390) {
      await toggle("fixed");
      await capture("Atlas-v5-Mobile-Share");
      await accessibility();
      await toggle("live");
      await capture("Atlas-v5-Mobile-Group");
      await accessibility();
    }
    await level(11);
    await toggle("spaces");
    await $("#clearPlace").click();
    if (width === 390) {
      await pick("LES", nTotal("MN0302"));
      await capture("Atlas-v5-Mobile-LES");
      await $("#clearPlace").click();
    }
    await toggle("density");
    await noClip();
    await filters(true);
    await noClip();
    if (width === 390) await accessibility();
    await filters(false);
    await toggle("spaces");
  }
  await $("#list .entry").first().click();
  await $("#history h3").first().waitFor();
  await $("#back").click();
  await p.route("https://tiles.openfreemap.org/**", (r) => r.abort());
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.reload();
  await $("#notice").waitFor();
  await $("#count strong").waitFor();
  for (const view of ["heat", "columns"]) {
    await toggle(view);
    await $("#map:not([aria-busy])").waitFor({ timeout: 8000 });
    await $("#west").click();
    await $("#map:not([aria-busy])").waitFor({ timeout: 8000 });
    const rect = await $("#map").boundingBox();
    let clicked = false;
    for (let x = 60; x < rect.width - 50 && !clicked; x += 7) {
      const y = rect.y + rect.height * 0.5;
      await p.mouse.move(rect.x + x, y);
      if (await $("#tooltip").isVisible()) {
        assert.match(await $("#tooltip").textContent(), /Cell .*approximate/);
        await p.mouse.click(rect.x + x, y);
        clicked = true;
      }
    }
    assert.ok(clicked, "Clickable " + view);
    assert.match(await $("#legend").textContent(), /50 m/);
    await $("#home").click();
    assert.equal(await count(), a.total);
  }
  await toggle("density");
  assert.ok((await count()) > 0);
  await toggle("spaces");
  await $("#west").click();
  await $("#list .entry").first().click();
  await $("#history h3").first().waitFor();
  await p.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type, ...args) {
        return type.includes("webgl")
          ? null
          : original.call(this, type, ...args);
      },
    });
  });
  await p.reload();
  await $("#count strong").waitFor();
  assert.equal(await count(), a.total);
  for (const mode of ["density", "heat", "columns"])
    assert.ok(await $("#" + mode).isDisabled());
  await toggle("compare");
  await toggle("fixed");
  await city4();
  await toggle("spaces");
  await $("#list .entry").first().click();
  await $("#history h3").first().waitFor();
  assert.deepEqual(errors, []);
  console.log("UI PASS, remote basemap tiles", tiles);
} catch (e) {
  await p.screenshot({ path: "evidence/v5-debug.png" });
  throw e;
} finally {
  server?.kill();
  await browser.close();
}
