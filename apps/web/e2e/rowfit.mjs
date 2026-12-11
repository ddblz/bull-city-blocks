// Your row with many sets (#247): at 1280 and 390 px, 8 and 10 sets must each be at least partly
// visible without scrolling, keep a 44px tap target, and the row must not scroll sideways.
// (Phone: only ~230px is left for sets, so they wrap onto further lines, still compressed.)
//   node apps/web/e2e/rowfit.mjs
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { createServer } = require("vite");
const root = fileURLToPath(new URL("..", import.meta.url));
const server = await createServer({
  root,
  server: { port: 5196, strictPort: true },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch();
let failed = 0;
for (const [width, height] of [
  [1280, 800],
  [390, 844],
]) {
  for (const sets of [8, 10]) {
    const page = await (
      await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" })
    ).newPage();
    await page.goto(`http://localhost:5196/e2e/overlap.html?opponents=2&hand=5&sets=${sets}`);
    await page.locator(".your-row .piles .pile").first().waitFor();
    await page.waitForTimeout(300);
    const found = await page.evaluate(() => {
      const ul = document.querySelector(".your-row .piles");
      const box = ul.getBoundingClientRect();
      const row = document.querySelector(".your-row").getBoundingClientRect();
      const piles = [...ul.querySelectorAll(".pile")].map((b) => {
        const r = b.getBoundingClientRect();
        // the part of the set not covered by the next one
        const sib = b.closest("li").nextElementSibling?.getBoundingClientRect();
        // only a neighbour on the same line covers it
        const next = sib && Math.abs(sib.top - r.top) < 4 ? sib : null;
        return {
          visibleWidth: Math.min(r.right, next ? next.left : r.right) - Math.max(r.left, box.left),
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
        };
      });
      return {
        piles,
        compressed: ul.classList.contains("is-compressed"),
        scrolls: ul.scrollWidth > ul.clientWidth + 1,
        box: { left: box.left, right: box.right },
        row: { top: row.top, bottom: row.bottom },
      };
    });
    const problems = [];
    if (found.piles.length !== sets)
      problems.push(`expected ${sets} sets, found ${found.piles.length}`);
    if (found.scrolls) problems.push("the row scrolls sideways");
    found.piles.forEach((p, i) => {
      if (p.visibleWidth < 44)
        problems.push(`set ${i + 1} shows only ${Math.round(p.visibleWidth)}px`);
      if (p.right <= found.box.left || p.left >= found.box.right)
        problems.push(`set ${i + 1} is outside the row`);
      if (p.bottom - p.top < 44) problems.push(`set ${i + 1} is under 44px tall`);
    });
    const label = `${width}px, ${sets} sets${found.compressed ? " (compressed)" : ""}`;
    if (problems.length) {
      failed++;
      console.log(`FAILED ${label}:\n  ${problems.join("\n  ")}`);
    } else console.log(`ok - ${label}`);
  }
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
