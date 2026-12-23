import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
const server = spawn(
  "python3",
  [
    "-m",
    "http.server",
    "4212",
    "--bind",
    "127.0.0.1",
    "--directory",
    process.env.TEST_DIR || "dist",
  ],
  { stdio: "ignore" },
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader"],
});
const root = "http://127.0.0.1:4212/";
const ctx = await browser.newContext({
  reducedMotion: "reduce",
  hasTouch: true,
  viewport: { width: 1390, height: 1050 },
});
await ctx.route("https://**", (r) => r.abort());
const errors = [];
ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
ctx.setDefaultTimeout(16000);
fs.mkdirSync("evidence", { recursive: true });
let scans = 0;
try {
  await new Promise((r) => setTimeout(r, 350));
  const map = await ctx.newPage();
  await map.goto(root);
  await map.locator("#count strong").waitFor();
  const popup = map.waitForEvent("popup");
  await map.locator("#explore").press("Enter");
  const p = await popup;
  const q = (s) => p.locator(s);
  const ready = async (v) => q('body[data-ready="' + v + '"]').waitFor();
  const go = async (v, query = "") => {
    await p.goto(root + "explore.html?view=" + v + query);
    await ready(v);
  };
  async function check(name) {
    await p.waitForTimeout(240);
    console.log(
      name,
      await p.evaluate(() => [
        document.documentElement.scrollWidth,
        Math.round(
          performance
            .getEntriesByType("resource")
            .reduce(
              (n, r) =>
                n +
                (r instanceof PerformanceResourceTiming ? r.transferSize : 0),
              0,
            ),
        ),
      ]),
    );
    await p.screenshot({ path: "evidence/Atlas-v11-" + name + ".png" });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name,
    );
    await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    const issues = await p.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        })
      ).violations.map((v) => [v.id, v.nodes[0].target]),
    );
    if (issues.length) errors.push([name, issues]);
    scans++;
  }
  const count = () => q(".reviewCount strong").textContent();
  async function download() {
    const wait = p.waitForEvent("download");
    await q("#download").press("Enter");
    const f = await wait;
    return fs
      .readFileSync(await f.path(), "utf8")
      .trim()
      .split("\r\n");
  }
  await ready("map");
  await q('#views a[href*="view=inspect"]').press("Enter");
  await ready("inspect");
  console.log("Candidates", await count());
  await check("Inspection");
  const rows = await download();
  assert.equal(rows.length - 1, Number((await count()).replaceAll(",", "")));
  assert.match(rows[1], /Field inspection only/);
  await q('[data-i="0"]').press("Enter");
  await q("#picked h2").waitFor();
  await q("#cover").selectOption("100");
  await q("#hvi").selectOption("0");
  await q("#minimum").selectOption("0");
  assert.equal(await count(), "7,866");
  await q("#restore").press("Enter");
  await q('#views a[href*="view=quality"]').press("Enter");
  await ready("quality");
  assert.equal(await count(), "26,435");
  assert.match(await q("#summary").innerText(), /26,438/);
  await check("Quality");
  for (const [issue, n] of [
    ["conflict", "27,215"],
    ["approx", "52,489"],
    ["stale", "53,167"],
    ["unknown", "17,621"],
    ["closed", "5,704"],
    ["all", "135,993"],
  ]) {
    await q("#issue").selectOption(issue);
    assert.equal(await count(), n);
  }
  await q("#issue").selectOption("approx");
  await q("#precision").selectOption("source");
  assert.equal(await count(), "0");
  assert.ok(await q("#download").isDisabled());
  await go("quality", "&scope=13-6");
  const result = await download();
  assert.equal(result.length, 226);
  await p.reload();
  await ready("quality");
  await q("#streetMap").tap({ position: { x: 200, y: 210 } });
  await q("#picked h2").waitFor();
  await q('#views a[href*="view=health"]').press("Enter");
  await ready("health");
  assert.match(await q("#context").innerText(), /57\/59/);
  assert.equal(await q("circle").count(), 57);
  assert.equal(await q(".cdMap path").count(), 59);
  await check("Health");
  const heat = await download();
  assert.equal(heat.length, 60);
  assert.equal(heat.filter((r) => r.includes("Suppressed")).length, 2);
  await q("#cd").selectOption("101");
  assert.match(await q("#cdInfo").innerText(), /Suppressed/);
  await q("#outcome").selectOption("asthma");
  assert.equal(await q("circle").count(), 59);
  assert.match(await q("#cdInfo").innerText(), /73\.8/);
  await q('svg a[data-cd="301"]').press("Enter");
  assert.equal(await q("#cd").inputValue(), "301");
  await p.reload();
  await ready("health");
  assert.match(await q("#cdInfo").innerText(), /72\.5/);
  await q('button[data-cd="102"]').press("Enter");
  assert.equal(await q("#cd").inputValue(), "102");
  await go("changes");
  assert.match(await q(".statusBoard").innerText(), /No later/);
  assert.equal(await q(".diffList").count(), 0);
  await check("Changes");
  const inventory = await download();
  assert.equal(inventory.length, 264);
  assert.deepEqual(await q(".totals b").allTextContents(), [
    "135,993",
    "772,346",
    "707,303",
  ]);
  await q("button[data-area]").first().press("Enter");
  assert.equal((await download()).length, 2);
  await p.reload();
  await ready("changes");
  assert.equal(await q("tbody tr").count(), 1);
  // Synthetic two-period response confined to this browser test.
  await p.route("**/field/changes.json", async (route) => {
    const data = JSON.parse(
      fs.readFileSync(
        (process.env.TEST_DIR || "dist") + "/field/changes.json",
        "utf8",
      ),
    );
    data.prior = structuredClone(data.now);
    data.prior.digest = "synthetic prior";
    data.prior.totals[1][0]++;
    data.prior.totals[1][1]--;
    data.prior.totals[1][2]++;
    data.delta = data.now.codes.map((_, i) =>
      i === 1 ? { toPopulated: 1, missingtree: 1 } : {},
    );
    await route.fulfill({ json: data });
  });
  await go("changes", "&area=1");
  assert.match(await q(".diffList").innerText(), /Empty → Populated\s*1/);
  assert.match(await q(".diffList").innerText(), /Living tree · ID absent\s*1/);
  assert.match((await download())[0], /Prior SHA256/);
  await p.unroute("**/field/changes.json");
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 940 });
    for (const view of ["inspect", "quality", "health", "changes"]) {
      await go(view);
      await check(view + "-" + width);
    }
  }
  console.log("Field checks", scans, "axe scans", JSON.stringify(errors));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.kill();
}
