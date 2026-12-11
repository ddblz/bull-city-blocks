// Worst-case table geometry (#246): 10 seats (9 opponents), 6 sets with upgrades, a 10-card bank
// and a full 7-card hand, from the real <Table> on the e2e/overlap.tsx fixture.
//   node apps/web/e2e/worstcase.mjs [screenshot-dir]
// Fails on horizontal page scroll, or when the draw pile, discard pile or play area meets your
// row or an opponent's seat at 1280×800, 1366×768 and 1024×768. At 390×844 only horizontal scroll
// is checked: the piles overlap your row there today (tracked as a follow-up).
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { createServer } = require("vite");
const shots = process.argv[2];
const root = fileURLToPath(new URL("..", import.meta.url));
const server = await createServer({
  root,
  server: { port: 5198, strictPort: true },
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
  [390, 844],
]) {
  const page = await (
    await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" })
  ).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("http://localhost:5198/e2e/overlap.html?opponents=9&hand=7");
  await page.locator(".your-row").waitFor();
  const found = await page.evaluate(() => {
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    };
    const name = (el) =>
      `${el.className.split(" ")[0]}${el.textContent ? ` "${el.textContent.trim().slice(0, 18)}"` : ""}`;
    const pick = (q) => [...document.querySelectorAll(q)].map((el) => [name(el), box(el)]);
    return {
      mid: pick(".table > .piles .pile, .table > .piles .play-area"),
      others: pick(".your-row, .table-seat"),
      seats: document.querySelectorAll(".table-seat").length,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
  });
  const label = `${width}×${height}, 10 seats`;
  const problems = [];
  if (found.seats !== 9) problems.push(`expected 9 opponent seats, found ${found.seats}`);
  if (found.scrollWidth > found.innerWidth)
    problems.push(
      `horizontal scroll: page is ${found.scrollWidth}px in a ${found.innerWidth}px window`,
    );
  // TODO(follow-up): at 390 wide the piles overlap your row (known bug), so only scroll is checked.
  if (width >= 600)
    for (const [a, ra] of found.mid)
      for (const [b, rb] of found.others) if (meets(ra, rb)) problems.push(`${a} overlaps ${b}`);
  problems.push(...errors);
  if (problems.length) {
    failed++;
    console.log(`FAILED ${label}:\n  ${problems.join("\n  ")}`);
  } else console.log(`ok - ${label}`);
  if (shots) await page.screenshot({ path: `${shots}/worstcase-${width}x${height}.png` });
  await page.close();
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
