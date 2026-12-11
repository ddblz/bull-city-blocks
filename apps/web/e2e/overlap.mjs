// Geometry check for #221 (run in CI by the e2e job; see also worstcase.mjs): the draw pile, discard pile and play area must
// never intersect your row or an opponent's seat, whatever the tableau holds.
//   node apps/web/e2e/overlap.mjs [screenshot-dir]
// Starts its own Vite server on the fixture page (e2e/overlap.tsx): 6 sets with upgrades and a
// 10-card bank for you, at 1280×800, 1366×768 and 1024×768, against 2, 4 and 6 opponents.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { createServer } = require("vite");
const shots = process.argv[2];
const root = fileURLToPath(new URL("..", import.meta.url));
const server = await createServer({
  root,
  server: { port: 5199, strictPort: true },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch();
let failed = 0;
const meets = (a, b) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
for (const [width, height] of [
  [1280, 800],
  [1366, 768],
  [1024, 768],
]) {
  for (const opponents of [2, 4, 6]) {
    const page = await (
      await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" })
    ).newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`http://localhost:5199/e2e/overlap.html?opponents=${opponents}`);
    await page.locator(".your-row").waitFor();
    const found = await page.evaluate(() => {
      const box = (el) => {
        const r = el.getBoundingClientRect();
        return {
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          w: r.width,
          h: r.height,
        };
      };
      const mid = [
        ...document.querySelectorAll(".table > .piles .pile, .table > .piles .play-area"),
      ];
      const others = [...document.querySelectorAll(".your-row, .table-seat")];
      const name = (el) =>
        `${el.className.split(" ")[0]}${el.textContent ? ` "${el.textContent.trim().slice(0, 18)}"` : ""}`;
      return {
        mid: mid.map((el) => [name(el), box(el)]),
        others: others.map((el) => [name(el), box(el)]),
      };
    });
    const label = `${width}×${height}, ${opponents} opponents`;
    const hits = [];
    for (const [a, ra] of found.mid)
      for (const [b, rb] of found.others) if (meets(ra, rb)) hits.push(`${a} overlaps ${b}`);
    const tiny = found.mid.filter(([, r]) => r.h < 30).map(([n]) => `${n} is squeezed below 30px`);
    // every set can be reached: scrolling your row to the end brings the lowest set inside its box
    const reach = await page.evaluate(() => {
      const row = document.querySelector(".your-row");
      row.scrollTop = row.scrollHeight;
      const box = row.getBoundingClientRect();
      const end = Math.max(
        ...[...row.querySelectorAll(".piles > li")].map((li) => li.getBoundingClientRect().bottom),
      );
      return end <= box.bottom + 1 ? "" : "the last set is out of reach";
    });
    if (reach) hits.push(reach);
    // nothing shifts while a card is held
    const rects = () =>
      page.evaluate(() =>
        [".table > .piles", ".your-row", ".table-seats"]
          .map((q) => JSON.stringify(document.querySelector(q)?.getBoundingClientRect()))
          .join(),
      );
    await page.evaluate(() => (document.querySelector(".your-row").scrollTop = 0));
    const before = await rects();
    const card = page.locator(".card-select").first();
    const at = await card.boundingBox();
    await page.mouse.move(at.x + 20, at.y + 20);
    await page.mouse.down();
    await page.mouse.move(at.x + 120, at.y - 80, { steps: 5 });
    if ((await rects()) !== before) hits.push("the table shifted while a card was held");
    await page.mouse.up();
    if (hits.length || tiny.length || errors.length) {
      failed++;
      console.log(`FAILED ${label}:\n  ${[...hits, ...tiny, ...errors].join("\n  ")}`);
    } else console.log(`ok - ${label}`);
    if (shots)
      await page.screenshot({ path: `${shots}/overlap-${width}x${height}-${opponents}.png` });
    await page.close();
  }
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
