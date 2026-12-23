import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright-core";
import { bands, tier, picks } from "../src/distribution.ts";
assert.deepEqual(bands([5, 4, 1, 2, 2, 3]), [2, 3]);
assert.deepEqual(
  [2, 4, 5].map((x) => tier(x, [2, 4])),
  [0, 1, 2],
);
assert.deepEqual(picks([1, 2, 3, 4, 5], "2,2,81,1,3,4,5"), [2, 1, 3, 4]);
const base = "http://127.0.0.1:4195/";
const server = spawn(
  "python3",
  [
    "-m",
    "http.server",
    "4195",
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
fs.mkdirSync("evidence", { recursive: true });
const errors = [];
let audits = 0;
try {
  const ctx = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 1360, height: 1080 },
  });
  ctx.setDefaultTimeout(14000);
  ctx.on("page", (t) => t.on("pageerror", (e) => errors.push(e.message)));
  await ctx.route("https://**", (r) => r.abort());
  const home = await ctx.newPage();
  await new Promise((r) => setTimeout(r, 350));
  await home.goto(base + "?district=council-50&year=2027");
  await home.locator("#districtPage a").first().waitFor();
  assert.equal(await home.locator("#count strong").textContent(), "5,440");
  assert.equal(
    await home.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .some((r) => r.name.includes("/forest/")),
    ),
    false,
  );
  for (const width of [320, 360, 390, 768, 805, 900, 1040, 1165, 1280, 1440]) {
    await home.setViewportSize({ width, height: 900 });
    assert.ok(
      await home.evaluate(
        () =>
          document.body.scrollWidth <= innerWidth &&
          document.querySelector("header").scrollWidth <= innerWidth,
      ),
      String(width),
    );
  }
  const tab = home.waitForEvent("popup");
  await home.locator("#explore").press("Enter");
  const p = await tab;
  const q = (selector) => p.locator(selector);
  const ready = async (view) => {
    await q('body[data-ready="' + view + '"]').waitFor();
  };
  const goto = async (view, params = "") => {
    await p.goto(base + "explore.html?view=" + view + params);
    await ready(view);
  };
  async function check(name = "") {
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(180);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      p.url(),
    );
    if (name)
      await p.screenshot({ path: "evidence/Atlas-v9-" + name + ".png" });
    await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    const issues = await p.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        })
      ).violations.map((v) => [v.id, v.nodes[0].target]),
    );
    if (issues.length) errors.push([name, issues]);
    audits++;
  }
  async function download(lines) {
    const csv = p.waitForEvent("download");
    await q("#download").press("Enter");
    const f = await csv;
    const path = await f.path();
    const text = fs.readFileSync(path, "utf8").trim();
    assert.equal(text.split("\n").length, lines);
    return text;
  }
  await ready("map");
  assert.equal(await q("#inspect").inputValue(), "50");
  assert.match(await q("#inspectCard").innerText(), /34,439/);
  assert.equal(await q("[data-pick]").count(), 51);
  assert.equal(await q(".matrix i").count(), 9);
  assert.match(
    await q("#inspectCard a").first().getAttribute("href"),
    /year=2027/,
  );
  await q('[data-pick="6"]').press("Enter");
  assert.equal(await q("#inspect").inputValue(), "6");
  assert.equal(await q(".matrix .current").innerText(), "H/L");
  assert.match(
    await q("#mapLink").getAttribute("href"),
    /year=2027&district=council-6/,
  );
  await q(".graphic .skip").press("Enter");
  await p.waitForFunction(() => document.activeElement?.id === "inspect");
  await check("Districts");
  assert.match(await download(52), /City Council 50/);
  await q("nav a").nth(1).press("Enter");
  await ready("scatter");
  await q("#measure").selectOption("income");
  await p.waitForURL(/measure=income/);
  await ready("scatter");
  await q("circle").nth(6).click({ force: true });
  await q('[data-pick="50"]').press("Space");
  assert.equal(await q("#inspect").inputValue(), "50");
  await check("Scatter");
  await q(".pill").press("Enter");
  await ready("compare");
  assert.deepEqual(
    await q("[data-remove]").evaluateAll((es) =>
      es.map((e) => e.getAttribute("data-remove")),
    ),
    ["50", "7", "6"],
  );
  await q('[data-remove="7"]').press("Enter");
  await q("#add").selectOption("27");
  await q("#add").selectOption("3");
  assert.ok(await q("#add").isDisabled());
  await q('[data-remove="3"]').press("Enter");
  await p.reload();
  await ready("compare");
  assert.equal(await q("[data-remove]").count(), 3);
  await check("Compare");
  await q('[data-remove="50"]').press("Enter");
  assert.match(await q("#mapLink").getAttribute("href"), /district=council-6/);
  await q("#views a").nth(3).press("Enter");
  await ready("activity");
  assert.equal(await q("#scope").inputValue(), "13-6");
  assert.equal(
    await p.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .some((r) => r.name.includes("/districts/")),
    ),
    false,
  );
  for (const [office, count] of [
    ["assembly", 65],
    ["senate", 28],
    ["house", 13],
  ]) {
    await goto("map", "&office=" + office);
    assert.equal(await q("[data-pick]").count(), count);
    if (office === "house") {
      await q("#inspect").selectOption("3");
      await q("#inspectCard a").first().press("Enter");
      await p.waitForURL(/districts\/house-3\//);
      assert.match(await q("dl").innerText(), /184,209/);
      await q(".contact a[href*=explore]").press("Enter");
      await ready("compare");
      assert.equal(
        await q("[data-remove]").first().getAttribute("data-remove"),
        "3",
      );
    }
  }
  await goto("map", "&scope=16-3");
  assert.equal(await q("#office").inputValue(), "house");
  assert.equal(await q("#inspect").inputValue(), "3");
  await goto("activity");
  assert.match(await q(".events").innerText(), /126,327/);
  assert.match(await q(".events").innerText(), /3,089/);
  assert.match(await download(13), /2015/);
  await check("Activity");
  await goto("species", "&scope=13-6");
  assert.match(await q("#summary").innerText(), /7,106/);
  await check("Species");
  await q("[data-species]").first().press("Enter");
  assert.match(await q(".keys").innerText(), /1,444/);
  await download(1445);
  await q("#records").selectOption("both");
  assert.match(await q(".keys").innerText(), /806/);
  await q("#records").selectOption("empty");
  assert.ok(await q("#taxon").isDisabled());
  await q("#records").selectOption("both");
  await q("#taxon").selectOption("");
  await q('[data-i="0"]').press("Enter");
  await q("#picked h2").waitFor();
  await q("#fit").press("Enter");
  await check("Both");
  await goto("species", "&scope=group-0&records=empty");
  assert.match(await q(".keys").innerText(), /965/);
  await goto("gaps", "&scope=13-50");
  assert.match(await q("#summary").innerText(), /1,024/);
  await q("#streetMap").click({ position: { x: 410, y: 260 } });
  await q("#picked h2").waitFor();
  await check("Gaps");
  await q("#density").selectOption("zero");
  await q("#street").fill("no street called this");
  assert.match(await q(".pager").innerText(), /No matching/);
  await goto("gaps");
  await q("#density").selectOption("zero");
  assert.match(await q("#summary").innerText(), /225/);
  await download(226);
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 945 });
    for (const view of [
      "map",
      "scatter",
      "compare",
      "activity",
      "species",
      "gaps",
    ]) {
      await goto(
        view,
        view === "gaps" || view === "species" ? "&scope=13-6" : "",
      );
      await check(width === 390 ? "Mobile-" + view : "");
    }
  }
  await p.setViewportSize({ width: 1280, height: 960 });
  await goto("species");
  assert.match(await q(".keys").innerText(), /707,303/);
  await q("#records").selectOption("both");
  assert.match(await q(".keys").innerText(), /135,993/);
  await check("Citywide");
  // Geography and roster survive a round trip through the public entry points.
  await home.locator("#clearPlace").press("Enter");
  await home.locator("#adjust").press("Enter");
  await home.locator("#boro").selectOption("1");
  const borough = await home.locator("#explore").getAttribute("href");
  assert.match(borough, /scope=11-1/);
  await p.goto(borough);
  await ready("species");
  assert.equal(await q("#scope").inputValue(), "11-1");
  await q("#mapLink").press("Enter");
  await q("#count strong").waitFor();
  assert.equal(await q("#boro").inputValue(), "1");
  assert.equal(await q("#count strong").innerText(), "12,702");
  assert.match(await q("#directory").getAttribute("href"), /year=2027/);
  await goto("activity", "&scope=group-0");
  await q("#mapLink").press("Enter");
  await q("#count strong").waitFor();
  assert.equal(await q("#count strong").innerText(), "965");
  assert.match(await q("#explore").getAttribute("href"), /scope=group-0/);
  await p.route("**/districts/council.json", (route) => route.abort(), {
    times: 1,
  });
  await p.goto(base + "explore.html");
  await q("#retry").waitFor();
  assert.ok(await q("#download").isDisabled());
  await check();
  await q("#retry").press("Enter");
  await ready("map");
  await p.addInitScript(() => {
    const old = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (name, ...args) {
        if (name.startsWith("webgl")) return null;
        return old.call(this, name, ...args);
      },
    });
  });
  await goto("species", "&scope=13-6");
  assert.ok(await q("#limited").isVisible());
  await check();
  console.log(
    "Atlas Explore",
    audits,
    "axe scans",
    JSON.stringify(errors).slice(0, 450),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.kill();
}
