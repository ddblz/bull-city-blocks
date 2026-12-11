// Manual check for the game-over screen (#278, not run in CI). Start `pnpm play` and `pnpm dev:web`, then:
//   node apps/web/e2e/game-over.mjs [http://localhost:5173] [screenshot-dir]
// Finishes a bot game, then at 1280×800, 2000×1129 and 390×844 checks the map fits, the page scrolls and no felt strip is left.
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const web = process.argv[2] ?? "http://localhost:5173";
const shots = process.argv[3];
const check = (ok, what) => {
  if (!ok) throw new Error(`FAILED: ${what}`);
  console.log(`ok - ${what}`);
};

async function startGame(browser, width, bots, height = 900) {
  const touch = width < 600 ? { hasTouch: true, isMobile: true } : {};
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: "reduce",
    ...touch,
  });
  const page = await context.newPage();
  // a control that is not there fails in seconds, not half a minute
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(web);
  await page.getByLabel("Your name (optional)").fill("Ana");
  await page.getByRole("button", { name: "Create a room" }).click();
  await page.waitForURL(/#\/room\//);
  for (let i = 0; i < bots; i++)
    await page.getByRole("button", { name: `Add ${i % 2 ? "random" : "greedy"} bot` }).click();
  await page.getByText(`Seats (${bots + 1}/10)`).waitFor();
  await page.getByRole("button", { name: "Start game" }).click();
  await page.locator(".table").waitFor();
  return { page, errors };
}

/** One step of a human turn, through the cards and buttons. Returns false when there is nothing to do yet. */
async function step(page) {
  const nav = page.getByRole("button", { name: "Table" });
  // A dialog (payment, response) makes the rest of the page inert, nav included
  if (!(await page.locator("dialog[open]").count()) && (await nav.isVisible())) await nav.click();
  const mine = page.locator(".mine");
  const pay = mine.locator(".chooser", { hasText: "You owe" });
  const choose = mine.locator(".chooser").filter({ hasNotText: /You owe|Appeals so far/ });
  if (await pay.count()) {
    await pay.getByRole("button", { name: "Use suggestion" }).click();
    await pay.getByRole("button", { name: /^Pay/ }).click();
  } else if (await mine.getByRole("button", { name: "Accept" }).count()) {
    await mine.getByRole("button", { name: "Accept" }).first().click();
  } else if (await choose.count()) {
    await choose.getByRole("button").first().click();
  } else if (
    (
      (await page
        .locator(".status-line")
        .textContent({ timeout: 1000 })
        .catch(() => "")) ?? ""
    ).startsWith("You")
  ) {
    const cards = page.locator(".hand-fan .card-select");
    const actions = mine.locator(".hand-actions button");
    for (let i = 0; i < (await cards.count()); i++) {
      if ((await cards.nth(i).getAttribute("aria-pressed")) !== "true")
        await cards.nth(i).click({ position: { x: 16, y: 30 } });
      if (await actions.count()) {
        const names = await actions.allTextContents();
        const pick = names.filter((n) => n !== "Discard").length
          ? names.findIndex((n) => n !== "Discard")
          : 0;
        await actions.nth(pick).click();
        return true;
      }
    }
    if (await page.getByRole("button", { name: "End turn" }).count())
      await page.getByRole("button", { name: "End turn" }).click();
    else return false;
  } else return false;
  return true;
}

const SIZES = [
  [1280, 800],
  [2000, 1129],
  [390, 844],
];
const browser = await chromium.launch();
for (const [width, height] of SIZES) {
  const { page, errors } = await startGame(browser, width, 1, height);
  let idle = 0;
  for (let i = 0; i < 6000 && !(await page.getByText("Game over").count()); i++) {
    idle = (await step(page).catch(() => false)) ? 0 : idle + 1;
    await page.waitForTimeout(idle ? 120 : 50);
  }
  const at = `${width}×${height}`;
  check(await page.getByText("Game over").count(), `a full game finishes at ${at}`);
  await page.locator(".builds-map svg").first().waitFor();
  const box = await page.locator(".builds-map svg").first().boundingBox();
  check(
    box && box.x >= 0 && box.x + box.width <= width + 1,
    `${at}: the map is within the viewport width`,
  );
  if (width >= 1000)
    check(box && box.y + box.height <= height + 1, `${at}: the whole map is on screen on arrival`);
  check(
    (await page.evaluate(() => getComputedStyle(document.querySelector(".page")).overflowY)) !==
      "hidden",
    `${at}: the page is not overflow hidden`,
  );
  check(
    (await page.evaluate(() => document.querySelector(".table, .felt"))) === null,
    `${at}: no felt strip between the banner and the map`,
  );
  if (shots) await page.screenshot({ path: `${shots}/game-over-${width}x${height}.png` });
  await page.evaluate(() => window.scrollTo(0, 99999));
  await page.getByText("Move log").scrollIntoViewIfNeeded();
  check(await page.getByText("Move log").isVisible(), `${at}: the move log can be scrolled to`);
  check(errors.length === 0, `${at}: no console errors ${errors.join(" | ")}`);
  await page.context().close();
}
await browser.close();
