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
        /\/(representatives|districts)\//.test(req.frame().url()) &&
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
        fullPage:
          name === "Full-District" ||
          name === "Mobile-Profile" ||
          name === "Mobile-NY7",
        path: "evidence/Atlas-v8-" + name + ".png",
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
  await $("li:visible a.entry").press("Enter");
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
  await p.clock.setFixedTime(new Date("2026-12-22T20:00:00Z"));
  await p.goto(base + "representatives/");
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
    await $("li:visible a.entry").press("Enter");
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
  await $("#districtPage a[href*=representatives]").waitFor();
  assert.equal(await $("#count strong").textContent(), "5,440");
  const link = "./representatives/council-50/";
  assert.equal(
    await $("#districtPage a[href*=representatives]").getAttribute("href"),
    link,
  );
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
  // Local clock drives automatic term selection. Pinned previews survive navigation.
  const home = base + "representatives/";
  // A page left open through the transition switches without a reload.
  const openPage = await browser.newPage();
  await openPage.clock.install({ time: new Date("2027-01-03T16:59:00Z") });
  await openPage.goto(home + "house-7/");
  assert.match(await openPage.locator("h1:visible").innerText(), /Velázquez/);
  await openPage.clock.fastForward(61000);
  assert.equal(
    await openPage.locator("h1:visible").innerText(),
    "Claire Valdez",
  );
  await openPage.close();
  const h7 = home + "house-7/";
  const houseName = () => $(".identity:visible h1").innerText();
  for (const [instant, assembly, house] of [
    ["2027-01-01T04:59:59.999Z", "Claire Valdez", "Nydia M. Velázquez"],
    ["2027-01-01T05:00:00.000Z", "Samantha Kattan", "Nydia M. Velázquez"],
    ["2027-01-03T16:59:59.999Z", "Samantha Kattan", "Nydia M. Velázquez"],
    ["2027-01-03T17:00:00.000Z", "Samantha Kattan", "Claire Valdez"],
  ]) {
    await p.clock.setFixedTime(new Date(instant));
    await p.goto(home);
    const names = await $(".member:visible strong").allTextContents();
    assert.equal(new Set(names).size, 157);
    for (const [slug, name] of [
      ["assembly-37", assembly],
      ["house-7", house],
      ["council-3", "Carl Wilson"],
    ]) {
      assert.equal(
        await $('a[href="./' + slug + '/"] .member:visible strong').innerText(),
        name,
      );
    }
    await p.goto(h7);
    assert.equal(await houseName(), house);
  }
  await $('input[name=year][value="2026"]').check();
  assert.equal(await houseName(), "Nydia M. Velázquez");
  await p.clock.setFixedTime(new Date("2026-12-22T20:00:00Z"));
  await p.goto(home + "?office=house");
  await $(".termPicker input:checked").press("ArrowRight");
  await $(".termPicker input:checked").press("ArrowRight");
  assert.equal(await $(".termPicker input:checked").inputValue(), "2027");
  await inspect("House-2027");
  assert.ok(
    await $(".member:visible").evaluateAll((nodes) =>
      nodes.every((node) => getComputedStyle(node).textAlign === "left"),
    ),
  );
  await $("#person").fill("Valdez");
  assert.equal(await $("li:visible").count(), 1);
  await $("li:visible a.entry").press("Enter");
  await p.waitForURL(h7 + "?year=2027");
  assert.equal(await houseName(), "Claire Valdez");
  assert.match(await $("#termStatus").innerText(), /Incoming/);
  assert.equal(
    await $(
      ".identity:visible a[href^='mailto:'], .identity:visible a[href^='tel:']",
    ).count(),
    0,
  );
  assert.equal(await $(".figures strong").first().innerText(), "11,096");
  await inspect("NY7-2027");
  await $('input[name=year][value="2026"]').check();
  assert.equal(await houseName(), "Nydia M. Velázquez");
  assert.equal(await $(".figures strong").first().innerText(), "11,096");
  await inspect("NY7-2026");
  await $('input[name=year][value="2027"]').check();
  await $(".primary").click();
  await $("#districtPage a[href*=representatives]").waitFor();
  assert.equal(
    await $("#districtPage a[href*=representatives]").getAttribute("href"),
    "./representatives/house-7/?year=2027",
  );
  assert.equal(
    await $("#directory").getAttribute("href"),
    "./representatives/?year=2027",
  );
  for (const width of [390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    await p.goto(h7 + "?year=2027");
    await inspect(width === 390 ? "Mobile-NY7" : "");
    await $("details summary").press("Enter");
    await inspect();
    await p.goto(home + "?year=2027&office=assembly");
    await inspect(width === 390 ? "Mobile-2027" : "");
    await $("#person").fill("37");
    await $("li:visible a.entry").press("Enter");
    await p.waitForURL(home + "assembly-37/?year=2027");
    assert.equal(await houseName(), "Samantha Kattan");
    await inspect();
  }
  // The same geography stays selected across map, ranking and both profile types.
  await p.setViewportSize({ width: 1360, height: 1040 });
  await p.goto(home + "?office=council&year=2027");
  await $("#person").fill("50");
  await $("li:visible a.jump").press("Enter");
  const cd50 = base + "districts/council-50/?year=2027";
  await p.waitForURL(cd50);
  await inspect("District-50");
  await inspect("Full-District");
  assert.deepEqual(await $("#reference option").allTextContents(), [
    "NYC",
    "Brooklyn",
    "Staten Island",
  ]);
  const fixed = await $("#trees").textContent();
  for (const name of ["Brooklyn", "Staten Island"]) {
    await $("#reference").press("ArrowDown");
    await $("#reference").press("Enter");
    assert.equal(
      await $("table:first-of-type thead tr th:last-child").first().innerText(),
      name,
    );
    assert.equal(await $("#trees").textContent(), fixed);
  }
  await inspect("Staten-Island");
  await $("a[href='#method']").press("Enter");
  assert.ok(await $("#method[open]").isVisible());
  await inspect();
  await $(".contact a.primary").press("Enter");
  await $("#districtPage a[href*=districts]").waitFor();
  assert.equal(await $("#count strong").textContent(), "5,440");
  const popup = p.waitForEvent("popup");
  await $("#districtPage a[href*=districts]").press("Enter");
  const dpage = await popup;
  await dpage.waitForURL(cd50);
  await dpage.close();
  for (const width of [320, 390, 768, 1360]) {
    await p.setViewportSize({ width, height: width < 500 ? 890 : 1040 });
    await p.goto(home + "house-3/?year=2027");
    const toComparison = new URL(
      await $(".districtJump a[href*=explore]").getAttribute("href"),
      p.url(),
    );
    assert.equal(toComparison.searchParams.get("ids"), "3");
    assert.equal(toComparison.searchParams.get("year"), "2027");
    assert.equal(toComparison.searchParams.get("scope"), "16-3");
    await $(".districtJump a[href*=districts]").press("Enter");
    await p.waitForURL(base + "districts/house-3/?year=2027");
    assert.deepEqual(await $("#reference option").allTextContents(), [
      "NYC",
      "Queens",
    ]);
    assert.equal(await $("dl dd").first().innerText(), "184,209");
    await inspect(width === 390 ? "Mobile-District" : "");
    await $("#margins").press("Space");
    assert.match(await $("dl dd").first().innerText(), /±4,249/);
    await $("#reference").selectOption("1");
    await p.reload();
    assert.equal(await $("#reference").inputValue(), "1");
    assert.ok(await $("#margins").isChecked());
    assert.match(await $("dl dd").first().innerText(), /±4,249/);
    await inspect(width === 1360 ? "NY3-Margins" : "");
    await $(".contact a[href*=representatives]").press("Enter");
    await p.waitForURL(home + "house-3/?year=2027");
  }
  await p.goto(base + "districts/senate-34/");
  await inspect();
  await p.goto(base + "districts/assembly-37/");
  await inspect();

  console.log(
    "Profile checks",
    scans,
    "axe scans",
    JSON.stringify(errors).slice(0, 500),
  );
  assert.deepEqual(errors, []);
  for (const path of [
    "representatives/",
    "representatives/council-50/",
    "districts/council-50/",
    "districts/house-3/",
  ]) {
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
