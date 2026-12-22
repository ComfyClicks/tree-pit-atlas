import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
const dir = process.argv[2] || "dist";
const files = fs
  .readdirSync(dir, { recursive: true, encoding: "utf8" })
  .map(String)
  .filter((n) => fs.statSync(dir + "/" + n).isFile());
const bytes = (n) => fs.statSync(dir + "/" + n).size;
console.log({
  files: files.length,
  total: files.reduce((a, n) => a + bytes(n), 0),
  largest: Math.max(...files.map(bytes)),
  js: files
    .filter((n) => n.endsWith(".js") || n.endsWith(".mjs"))
    .reduce((a, n) => a + bytes(n), 0),
});
const server = spawn(
  "python3",
  ["-m", "http.server", "4187", "--bind", "127.0.0.1", "--directory", dir],
  { stdio: "ignore" },
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  await new Promise((r) => setTimeout(r, 500));
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const runs = [];
    for (let i = 0; i < 6; i++) {
      const p = await browser.newPage({ viewport: { width, height } });
      await p.route("https://tiles.openfreemap.org/**", (r) => r.abort());
      await p.goto("http://127.0.0.1:4187/", { waitUntil: "commit" });
      const data = await p.evaluate(async () => {
        const frame = () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          );
        const wait = async (query) => {
          while (!document.querySelector(query)) {
            if (performance.now() > 25000)
              throw new Error("Timed out waiting for " + query);
            await frame();
          }
          await frame();
        };
        const action = async (fn) => {
          const t = performance.now();
          fn();
          await frame();
          return Math.round(performance.now() - t);
        };
        const click = (id) => document.getElementById(id).click();
        await wait("#count strong");
        const load = Math.round(performance.now());
        const counts = [document.querySelector("#count strong").textContent];
        const filter = await action(() => {
          const e = /** @type {HTMLSelectElement} */ (
            document.querySelector("#evidence")
          );
          e.value = "256";
          e.dispatchEvent(new Event("change"));
        });
        counts.push(document.querySelector("#count strong").textContent);
        const reset = await action(() => click("reset"));
        const west = await action(() => click("west"));
        const t = performance.now();
        document
          .querySelector("button.entry")
          ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        await wait("#history h3");
        const detail = Math.round(performance.now() - t);
        const extra = {};
        if (document.getElementById("density")) {
          await action(() => click("back"));
          await action(() => click("home"));
          extra.density = await action(() => click("density"));
          extra.compare = await action(() => click("compare"));
          const level = /** @type {HTMLSelectElement} */ (
            document.getElementById("level")
          );
          if (document.getElementById("byArea") || level) {
            extra.ranking = await action(() => {
              if (!level) return click("byArea");
              level.value = "12";
              level.dispatchEvent(new Event("change"));
            });
            extra.picker = await action(() => click("neighborhood"));
            extra.uws = await action(() => {
              const e = /** @type {HTMLInputElement} */ (
                document.querySelector("#find")
              );
              e.value = "UWS";
              e.dispatchEvent(new Event("input"));
              document
                .querySelector("#options button")
                ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
            });
            if (document.querySelector("#count strong").textContent !== "965")
              throw Error("Incorrect UWS total");
            if (level) {
              extra.benchmark = await action(() => click("fixed"));
              extra.council = await action(() => {
                level.value = "13";
                level.dispatchEvent(new Event("change"));
              });
            }
          }
        }
        if (document.getElementById("heat")) {
          click("spaces");
          click("reset");
          click("home");
          await frame();
          const settled = async (fn) => {
            const t = performance.now();
            fn();
            await wait("#map:not([aria-busy])");
            return Math.round(performance.now() - t);
          };
          const evidence = /** @type {HTMLSelectElement} */ (
            document.querySelector("#evidence")
          );
          for (const mode of ["heat", "columns"]) {
            extra[mode] = await settled(() => click(mode));
            extra[mode + "Filter"] = await settled(() => {
              evidence.value = "256";
              evidence.dispatchEvent(new Event("change"));
            });
            if (
              document.querySelector("#count strong").textContent !== "46,923"
            )
              throw Error("Filter " + mode);
            await settled(() => {
              evidence.selectedIndex = 0;
              evidence.dispatchEvent(new Event("change"));
            });
          }
        }
        return {
          load,
          filter,
          reset,
          west,
          detail,
          ...extra,
          counts,
        };
      });
      assert.deepEqual(data.counts, ["135,993", "46,923"]);
      delete data.counts;
      if (i) runs.push(data);
      await p.close();
    }
    console.log(width, JSON.stringify(runs));
    console.log(
      "median",
      Object.fromEntries(
        Object.keys(runs[0]).map((k) => [
          k,
          runs.map((r) => r[k]).sort((a, b) => a - b)[2],
        ]),
      ),
    );
  }
} finally {
  server.kill();
  await browser.close();
}
