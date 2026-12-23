import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
const server = spawn(
  "python3",
  [
    "-m",
    "http.server",
    "4197",
    "-b",
    "127.0.0.1",
    "-d",
    process.env.TEST_DIR || "dist",
  ],
  { stdio: "ignore" },
);
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  await new Promise((r) => setTimeout(r, 300));
  for (const width of [1440, 390]) {
    const times = {};
    for (let i = 0; i < 3; i++) {
      const p = await b.newPage({
        viewport: { width, height: width === 390 ? 844 : 900 },
        reducedMotion: "reduce",
      });
      await p.route("https://**", (r) => r.abort());
      for (const view of [
        "map",
        "scatter",
        "compare",
        "activity",
        "gaps",
        "species",
        "species&scope=13-6",
        "inspect",
        "quality",
        "health",
        "changes",
      ]) {
        await p.goto("http://127.0.0.1:4197/explore.html?view=" + view, {
          waitUntil: "commit",
        });
        const t = await p.evaluate(async () => {
          const frame = () => new Promise((r) => requestAnimationFrame(r));
          while (!document.body?.dataset.ready && performance.now() < 16000)
            await frame();
          if (!document.body?.dataset.ready) throw Error("Not ready");
          await frame();
          return Math.round(performance.now());
        });
        (times[view] ??= []).push(t);
        if (view === "species") {
          const ms = await p.evaluate(async () => {
            const start = performance.now();
            const select = document.querySelector("select#records");
            if (!(select instanceof HTMLSelectElement))
              throw Error("Missing control");
            select.value = "both";
            select.dispatchEvent(new Event("change"));
            await new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(r)),
            );
            return Math.round(performance.now() - start);
          });
          (times["filter"] ??= []).push(ms);
        }
      }
      await p.close();
    }
    console.log(width, JSON.stringify(times));
  }
} finally {
  await b.close();
  server.kill();
}
