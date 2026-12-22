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
const manifest = JSON.parse(fs.readFileSync("dist/data/manifest.json"));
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
  if (r.ok() && r.url().includes("/planet/") && true) tiles++;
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
      await axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
      })
    ).violations.map((v) => [v.id, v.nodes.map((n) => n.target).slice(0, 5)]),
  );
  console.log("axe", JSON.stringify(issues));
  if (issues.length) errors.push(JSON.stringify(issues));
}
try {
  await p.goto(base);
  await $("#count strong").waitFor({ timeout: 25000 });
  assert.equal(
    await $("#count strong").textContent(),
    manifest.audit.streetEmpty.total.toLocaleString("en-US"),
  );
  await $("#dots").waitFor();
  await capture("Atlas-NYC");
  await accessibility();
  const before = await $("#listTitle").textContent();
  const point = await $("#dots").evaluate((c) => {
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
  await p.mouse.click(...point);
  await p.waitForFunction(
    (s) => document.getElementById("listTitle").textContent !== s,
    before,
  );
  await $("#west").click();
  await capture("Atlas-Upper-West-Side");
  await $("#evidence").selectOption("256");
  await $(".entry").first().click();
  await $("#history h3").first().waitFor();
  assert.match(await $("#history").textContent(), /Order #/);
  await capture("Atlas-History");
  await $("#back").click();
  await $("#reset").click();
  await $("#evidence").selectOption("256");
  assert.equal(
    await $("#count strong").textContent(),
    manifest.audit.streetEmpty.openPlanting.toLocaleString("en-US"),
  );
  await $("#evidence").selectOption("-1");
  assert.equal(
    await $("#count strong").textContent(),
    (
      manifest.audit.streetEmpty.total - manifest.audit.streetEmpty.openPlanting
    ).toLocaleString("en-US"),
  );
  await $("#reset").click();
  for (let i = 1; i <= 5; i++) {
    await $("#boro").selectOption(String(i));
    assert.ok(
      Number((await $("#count strong").textContent()).replaceAll(",", "")) > 0,
    );
    console.log("Borough", i, await $("#count strong").textContent());
  }
  await $("#reset").click();
  await $("#precision").selectOption("1");
  assert.equal(
    await $("#count strong").textContent(),
    manifest.audit.streetEmpty.approximate.toLocaleString("en-US"),
  );
  await $("#precision").selectOption("-1");
  await $("#q").fill("10024");
  await $("#q").press("Enter");
  await p.waitForTimeout(350);
  const download = p.waitForEvent("download");
  await $("#export").click();
  const csv = fs.readFileSync(await (await download).path(), "utf8");
  assert.ok(csv.startsWith("space_id,") && csv.split("\r\n").length > 2);
  await $("#status").selectOption("1");
  await $("#site").selectOption("1");
  await $("#q").fill("ZZZNOMATCH");
  await $("#q").press("Enter");
  assert.equal(await $("#count strong").textContent(), "0");
  await $("#notes").click();
  await $("#sources a").first().waitFor();
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 844 });
  await $("#west").click();
  await capture("Atlas-Mobile");
  assert.ok(!(await $("#listTitle").textContent()).startsWith("12,702"));
  await accessibility();
  await $(".entry").first().click();
  await $("#history h3").first().waitFor();
  await $("#back").click();
  await p.route("https://tiles.openfreemap.org/**", (route) => route.abort());
  await p.reload();
  await $("#notice").waitFor();
  await $("#count strong").waitFor();
  await $("#west").click();
  await $(".entry").first().click();
  await $("#history h3").first().waitFor();
  assert.deepEqual(errors, []);
  console.log("UI PASS, remote basemap tiles", tiles);
} catch (e) {
  await p.screenshot({ path: "evidence/debug.png" });
  throw e;
} finally {
  server?.kill();
  await browser.close();
}
