// Alternate release order to reduce the impact of host load on mobile timing.
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const dirs = [process.argv[2] || "raw/v10", process.argv[3] || "dist"];
const servers = dirs.map((dir, i) =>
  spawn(
    "python3",
    ["-m", "http.server", String(4221 + i), "-b", "127.0.0.1", "-d", dir],
    { stdio: "ignore" },
  ),
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  await new Promise((resolve) => setTimeout(resolve, 350));
  for (let trial = 0; trial <= 8; trial++)
    for (const i of trial % 2 ? [0, 1] : [1, 0]) {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
      });
      try {
        await page.route("https://**", (r) => r.abort());
        const url = "http://127.0.0.1:" + (4221 + i) + "/";
        await page.goto(url, { waitUntil: "commit" });
        const sample = await page.evaluate(async () => {
          const frame = () =>
            new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(r)),
            );
          while (
            !document.querySelector("#count strong") &&
            performance.now() < 16000
          )
            await frame();
          await frame();
          const load = Math.round(performance.now());
          const value = () =>
            document.querySelector("#count strong").textContent;
          const original = value();
          const field = document.getElementById("evidence");
          if (!(field instanceof HTMLSelectElement))
            throw Error("Missing evidence selector");
          const start = performance.now();
          field.value = "256";
          field.dispatchEvent(new Event("change"));
          await frame();
          return {
            load,
            filter: Math.round(performance.now() - start),
            original,
            filtered: value(),
          };
        });
        assert.equal(sample.original, "135,993");
        assert.equal(sample.filtered, "46,923");
        await page.goto(url + "explore.html?view=scatter", {
          waitUntil: "commit",
        });
        const scatter = await page.evaluate(async () => {
          const frame = () => new Promise((r) => requestAnimationFrame(r));
          while (!document.body?.dataset.ready && performance.now() < 16000)
            await frame();
          if (!document.body?.dataset.ready)
            throw Error("Scatterplot unavailable");
          await frame();
          return Math.round(performance.now());
        });
        if (trial)
          console.log(
            JSON.stringify({
              trial,
              version: i ? "v11" : "v10",
              load: sample.load,
              filter: sample.filter,
              scatter,
            }),
          );
      } finally {
        await page.close();
      }
    }
} finally {
  await browser.close();
  servers.forEach((s) => s.kill());
}
