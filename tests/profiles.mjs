import { spawn } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const base = "http://127.0.0.1:4196/";
const root = process.env.TEST_DIR || "dist";
const server = spawn(
  "python3",
  ["-m", "http.server", "4196", "--bind", "127.0.0.1", "--directory", root],
  { stdio: "ignore" },
);
const errors = [];
fs.mkdirSync("evidence", { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader"],
});
let scans = 0;
try {
  const context = await browser.newContext({
    viewport: { width: 1400, height: 960 },
    reducedMotion: "reduce",
  });
  context.setDefaultTimeout(6500);
  context.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  await context.route("**/*", (r) => {
    const req = r.request(),
      url = req.url();
    if (req.resourceType() === "image" || req.resourceType() === "fetch") {
      if (
        req.frame().url().includes("/representatives/") &&
        (!url.startsWith(base) || url.includes("/data/"))
      )
        errors.push(url);
    }
    return url.startsWith(base) ? r.continue() : r.abort();
  });
  const map = await context.newPage();
  await new Promise((resolve) => setTimeout(resolve, 300));
  await map.goto(base);
  const opened = map.waitForEvent("popup");
  await map.locator("#directory").press("Enter");
  const p = await opened;
  await p.waitForLoadState();
  const $ = (s) => p.locator(s);
  async function inspect(name = "") {
    await p.evaluate(() => document.fonts.ready);
    await p.evaluate(() =>
      Promise.all(
        [...document.images]
          .filter(
            (i) => i.getClientRects().length && i.y >= 0 && i.y < innerHeight,
          )
          .map((i) => i.decode()),
      ),
    );
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      p.url(),
    );
    if (name)
      await p.screenshot({
        fullPage: name === "Mobile-Profile",
        path: "evidence/Atlas-v6-" + name + ".png",
      });
    await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    const issues = await p.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        })
      ).violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target)]),
    );
    if (issues.length) errors.push([p.url(), issues]);
    scans++;
  }
  assert.equal(await $("li:visible").count(), 157);
  await inspect("Directory");
  for (const [office, first] of Object.entries({
    council: 27,
    assembly: 33,
    senate: 24,
    house: 5,
  })) {
    await $("#office").selectOption(office);
    assert.equal(
      await $("li:visible").first().getAttribute("data-id"),
      String(first),
    );
    for (const sort of ["total", "share", "district", "name", "count"]) {
      await $("#sort").selectOption(sort);
      const values = await $("li:visible").evaluateAll(
        (rows, key) => rows.map((r) => r.getAttribute("data-" + key)),
        sort === "district" ? "id" : sort,
      );
      const sorted = values
        .slice()
        .sort((a, b) =>
          sort === "name"
            ? a.localeCompare(b, "en")
            : sort === "district"
              ? Number(a) - Number(b)
              : Number(b) - Number(a),
        );
      assert.deepEqual(values, sorted);
    }
  }
  await $("#clear").press("Enter");
  await p.keyboard.type("council 6");
  assert.equal(await $("li:visible").count(), 1);
  await $("li:visible a").press("Enter");
  await p.waitForURL("**/council-6/");
  assert.match(await $("h1").innerText(), /Brewer/);
  await inspect("Council-6");
  await $("details summary").press("Space");
  await inspect();
  await p.goBack();
  assert.equal(await $("#person").inputValue(), "council 6");
  await $("#person").fill("nonsensezz");
  assert.equal(await $("#matches").textContent(), "No matching districts");
  await $("#clear").press("Enter");
  await $("#person").fill("Velazquez");
  assert.equal(await $('a[href="./house-7/"]:visible').count(), 1);
  await $("#clear").click();
  await $(".result a").click();
  await $("#method[open]").waitFor();
  for (const width of [390, 320, 768]) {
    await p.setViewportSize({ width, height: 844 });
    await p.goto(base + "representatives/?office=council");
    await inspect(width === 390 ? "Mobile-Ranks" : "");
    await $("#sort").selectOption("total");
    assert.ok(await $("li:visible .total").first().isVisible());
    await inspect();
    await $("#person").fill("50");
    await $("li:visible a").press("Enter");
    await p.waitForURL("**/council-50/");
    await inspect(width === 390 ? "Mobile-Profile" : "");
    await $("details summary").press("Enter");
    await inspect();
  }
  await p.setViewportSize({ width: 1400, height: 960 });
  for (const slug of ["house-7", "assembly-59", "senate-11", "council-50"]) {
    await p.goto(base + "representatives/" + slug + "/");
    await inspect(
      slug === "house-7"
        ? "House-7"
        : slug === "council-50"
          ? "Council-50"
          : "",
    );
  }
  await $(".primary").press("Enter");
  await $("#districtPage a").waitFor();
  assert.equal(await $("#count strong").textContent(), "5,440");
  const link = "./representatives/council-50/";
  assert.equal(await $("#districtPage a").getAttribute("href"), link);
  await $("#compare").click();
  await $("#live").click();
  await $('#comparison a[href="' + link + '"]')
    .first()
    .waitFor();
  await $("#fixed").click();
  const back = p.waitForEvent("popup");
  await $('.bench a[href="' + link + '"]').press("Enter");
  const profile = await back;
  await profile.waitForLoadState();
  assert.match(profile.url(), /council-50\/$/);
  assert.equal(await $("#fixed").getAttribute("aria-pressed"), "true");
  assert.equal(await $("#count strong").textContent(), "5,440");
  await profile.close();
  console.log(
    "Profile checks",
    scans,
    "axe scans",
    JSON.stringify(errors).slice(0, 500),
  );
  assert.deepEqual(errors, []);
  for (const path of ["representatives/", "representatives/council-50/"]) {
    const samples = [];
    for (let i = 0; i < 5; i++) {
      const t = await browser.newPage({
        viewport: { width: 1400, height: 960 },
      });
      await t.goto(base + path);
      samples.push(
        await t.evaluate(() =>
          Math.round(performance.getEntriesByType("navigation")[0].duration),
        ),
      );
      await t.close();
    }
    console.log(
      path,
      "loopback load ms",
      samples,
      "median",
      samples.slice().sort((a, b) => a - b)[2],
    );
  }
} finally {
  await browser.close();
  server.kill();
}
