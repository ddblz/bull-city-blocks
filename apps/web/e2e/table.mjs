// Manual check for the table layout (#58, not run in CI). Start `pnpm play` and `pnpm dev:web`, then:
//   node apps/web/e2e/table.mjs [http://localhost:5173] [screenshot-dir]
// At 1280 and 820 px it checks a 2- and a 10-seat table (no horizontal scroll, tap targets of 44 px,
// keyboard selection), then plays a full game against bots through the cards and buttons.
// PHONE=1 runs the phone layout (#59) instead: 390 px, 6 and 10 seats, tapping only.
// TOUCHDRAG=1 runs only the finger drag on a touch tablet (#167): 820 px, long press then drag.
// MOUSEDRAG=1 runs only the laptop mouse drag (#193): 1280×800, a drop 30 px outside the play area plays the card.
// LANDSCAPE=1 does the same on a phone on its side (#79): 844×390.
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const web = process.argv[2] ?? "http://localhost:5173";
const shots = process.argv[3];
const landscape = process.env.LANDSCAPE === "1";
const phone = process.env.PHONE === "1" || landscape;
const check = (ok, what) => {
  if (!ok) throw new Error(`FAILED: ${what}`);
  console.log(`ok - ${what}`);
};

async function startGame(browser, width, bots) {
  const touch = phone ? { hasTouch: true, isMobile: true } : {};
  const context = await browser.newContext({
    viewport: { width, height: landscape ? 390 : 900 },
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
  await page.getByRole("button", { name: "Create a room" }).click();
  await page.getByLabel("Your name").fill("Ana");
  await page.getByRole("button", { name: "Join" }).click();
  await page.locator(".editor").waitFor();
  for (let i = 0; i < bots; i++)
    await page.getByRole("button", { name: `Add ${i % 2 ? "random" : "greedy"} bot` }).click();
  await page.getByText(`Seats (${bots + 1}/10)`).waitFor();
  await page.getByRole("button", { name: "Start game" }).click();
  await page.locator(".table").waitFor();
  return { page, errors };
}

const tooSmall = (page) =>
  page.evaluate(() =>
    [
      ...document.querySelectorAll(
        "button, summary, select, input:not([type=checkbox]), label:has(input[type=checkbox])",
      ),
    ]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (r.width < 43.5 || r.height < 43.5);
      })
      .map((el) => `${el.tagName} "${(el.textContent || "").trim().slice(0, 20)}"`),
  );
const overflows = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);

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

/** A finger drag on a touch tablet (#167): a quick swipe scrolls, a long press lifts the card and the page stays put. */
async function touchDragChecks(browser) {
  const context = await browser.newContext({
    viewport: { width: 820, height: 1180 },
    reducedMotion: "reduce",
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(web);
  await page.getByRole("button", { name: "Create a room" }).click();
  await page.getByLabel("Your name").fill("Ana");
  await page.getByRole("button", { name: "Join" }).click();
  await page.locator(".editor").waitFor();
  await page.getByRole("button", { name: "Add greedy bot" }).click();
  await page.getByRole("button", { name: "Start game" }).click();
  await page.locator(".table").waitFor();
  await page.waitForTimeout(500);
  const cdp = await context.newCDPSession(page);
  // whether the page let a touchmove scroll: false means something cancelled it
  await page.evaluate(() => {
    window.__moves = [];
    addEventListener(
      "touchmove",
      (e) => setTimeout(() => window.__moves.push(e.defaultPrevented)), // after the app's listeners
      { passive: true },
    );
  });
  const box = await page.locator(".hand-fan .card-select").first().boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const touch = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const drag = async (hold) => {
    await touch("touchStart", [{ x, y }]);
    if (hold) await page.waitForTimeout(400);
    for (let i = 1; i <= 8; i++) {
      await touch("touchMove", [{ x, y: y - i * 12 }]);
      await page.waitForTimeout(16);
    }
  };
  await drag(false);
  check((await page.locator(".drag-ghost").count()) === 0, "a quick swipe does not lift a card");
  await touch("touchEnd", []);
  await page.waitForTimeout(100);
  await page.evaluate(() => (window.__moves = []));
  await drag(true);
  check((await page.locator(".drag-ghost").count()) === 1, "a long press then drag lifts the card");
  const moves = await page.evaluate(() => window.__moves);
  check(moves.length > 0 && moves.every(Boolean), "the page does not scroll under a lifted card");
  await touch("touchEnd", []);
  await context.close();
}

/** Forgiving drop targets on a laptop (#193). */
async function mouseDragChecks(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(web);
  await page.getByRole("button", { name: "Create a room" }).click();
  await page.getByLabel("Your name").fill("Ana");
  await page.getByRole("button", { name: "Join" }).click();
  await page.getByRole("button", { name: "Add greedy bot" }).waitFor();
  await page.getByRole("button", { name: "Add greedy bot" }).click();
  await page.getByRole("button", { name: "Start game" }).click();
  await page.locator(".table").waitFor();
  await page.waitForTimeout(500);
  const cards = page.locator(".hand-fan .card-select");
  const n = await cards.count();
  for (let i = 0; i < n; i++) {
    const b = await cards.nth(i).boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + 20, b.y - 40, { steps: 4 });
    const lit = await page
      .locator('.play-area[data-drop-state="valid"], .play-area[data-drop-state="hover"]')
      .count();
    if (!lit) {
      await page.keyboard.press("Escape");
      await page.mouse.up();
      continue;
    }
    const reach = await page.locator(".drop-reach").boundingBox();
    const table = await page.locator(".table").boundingBox();
    check(reach.height >= 127, "dragging: the play area's lit zone is at least 8rem high");
    check(
      Math.abs(reach.width / table.width - 0.6) < 0.05,
      "dragging: the lit zone is about 60% of the table wide",
    );
    const area = await page.locator(".play-area").boundingBox();
    const before = await cards.count();
    await page.mouse.move(area.x + area.width / 2, area.y + area.height + 30, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(500);
    check((await cards.count()) < before, "a drop 30 px outside the play area plays the card");
    await context.close();
    return;
  }
  throw new Error("FAILED: no card in the opening hand can be played to the play area");
}

const browser = await chromium.launch();
if (process.env.MOUSEDRAG === "1") {
  try {
    await mouseDragChecks(browser);
  } finally {
    await browser.close();
  }
  process.exit(0);
}
if (process.env.TOUCHDRAG === "1") {
  try {
    await touchDragChecks(browser);
  } finally {
    await browser.close();
  }
  process.exit(0);
}
try {
  for (const width of landscape ? [844] : phone ? [390] : [1280, 820]) {
    for (const bots of phone ? [5, 9] : [1, 9]) {
      const { page, errors } = await startGame(browser, width, bots);
      await page.waitForTimeout(500);
      check(!(await overflows(page)), `${bots + 1} seats at ${width}px: no horizontal scroll`);
      check(
        (await page.locator(width >= 1024 ? ".table-seat" : ".tray").count()) === bots,
        `${bots + 1} seats at ${width}px: a tray for each opponent`,
      );
      const small = await tooSmall(page);
      check(
        small.length === 0,
        `${bots + 1} seats at ${width}px: every control is 44px (${small.join(", ")})`,
      );
      if (shots)
        await page.screenshot({ path: `${shots}/table-${bots + 1}p-${width}.png`, fullPage: true });
      if (phone) await phoneChecks(page, bots);
      await page
        .getByRole("button", { name: "Neighborhoods" })
        .filter({ visible: true })
        .first()
        .click();
      check(
        (await page.locator(".durham-map .tile").count()) === 14,
        `${bots + 1} seats: the map has 14 tiles`,
      );
      check(!(await overflows(page)), `${bots + 1} seats: the map has no horizontal scroll`);
      await page.keyboard.press("Escape");
      check(!(await page.locator("dialog[open]").count()), `${bots + 1} seats: Esc closes the map`);
      check(
        errors.length === 0,
        `${bots + 1} seats at ${width}px: no console errors ${errors.join(" | ")}`,
      );
      await page.context().close();
    }

    const { page, errors } = await startGame(browser, width, 2);
    if (!phone) await keyboardChecks(page);
    await playOut(page, width, errors);
  }
} finally {
  await browser.close();
}

async function keyboardChecks(page) {
  await page.keyboard.press("Tab");
  for (
    let i = 0;
    i < 40 &&
    !(await page.evaluate(() => document.activeElement?.classList.contains("card-select")));
    i++
  )
    await page.keyboard.press("Tab");
  check(
    await page.evaluate(() => document.activeElement?.classList.contains("card-select")),
    "Tab reaches a hand card",
  );
  check(
    await page.evaluate(
      () => parseFloat(getComputedStyle(document.activeElement).outlineWidth) > 0,
    ),
    "a focused card has a visible focus ring",
  );
  await page.keyboard.press("Enter");
  check(
    (await page.locator(".card-select[aria-pressed=true]").count()) === 1,
    "Enter selects the card",
  );
  await page.keyboard.press("Enter");
  check(
    (await page.locator(".card-select[aria-pressed=true]").count()) === 0,
    "Enter again deselects it",
  );
}

async function playOut(page, width, errors) {
  let idle = 0;
  for (let i = 0; i < 6000 && !(await page.getByText("Game over").count()); i++) {
    idle = (await step(page).catch(() => false)) ? 0 : idle + 1;
    await page.waitForTimeout(idle ? 120 : 50);
  }
  if (shots) await page.screenshot({ path: `${shots}/game-over-${width}.png`, fullPage: true });
  check(await page.getByText("Game over").count(), `a full game finishes at ${width}px`);
  check(!(await overflows(page)), `game over at ${width}px: no horizontal scroll`);
  check(errors.length === 0, `full game at ${width}px: no console errors ${errors.join(" | ")}`);
  await page.context().close();
}

/** The phone layout: strip of opponents, the nav's three views, the bottom action bar. */
async function phoneChecks(page, bots) {
  const n = `${bots + 1} seats`;
  check((await page.locator(".strip-chip").count()) === bots, `${n}: a chip for each opponent`);
  await page.locator(".strip-chip").first().tap();
  check(await page.locator(".peek .tray").count(), `${n}: tapping a chip opens that player`);
  check(!(await overflows(page)), `${n}: no horizontal scroll with a player open`);
  await page.getByRole("button", { name: "Players" }).tap();
  check((await page.locator(".trays .tray").count()) === bots, `${n}: Players lists everyone`);
  check(!(await overflows(page)), `${n}: Players has no horizontal scroll`);
  await page.getByRole("button", { name: "Log" }).tap();
  check(await page.locator("dialog[open] .log").isVisible(), `${n}: Log is one tap away`);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Table" }).tap();
  await page
    .locator(".hand-fan .card-select")
    .first()
    .tap({ position: { x: 16, y: 30 } });
  check(
    (await page.locator(".card-select[aria-pressed=true]").count()) === 1,
    `${n}: a tap selects`,
  );
  const shown = await page.locator(".card-detail").evaluate((el) => ({
    text: (el.textContent ?? "").trim(),
    cut: el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1,
  }));
  check(shown.text.length > 0 && !shown.cut, `${n}: a selected card shows its full text`);
  const bar = await page.locator(".hand-actions").boundingBox();
  check(
    bar && bar.y + bar.height <= (landscape ? 390 : 900) && bar.height >= 44,
    `${n}: the action bar is on screen`,
  );
}
