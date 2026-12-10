// Measuring script for the phone UX study (#75, not run in CI). Start `pnpm play` and `pnpm dev:web`, then:
//   node apps/web/e2e/phone-study.mjs [http://localhost:5173] [screenshot-dir]
// Plays games with 2, 6 and 10 seats in portrait and landscape phones and prints, for each, how many
// screens tall the table is, where its parts sit, and the taps and scrolls a turn takes.
// GAME_MS caps a game's time; ORIENTATION=portrait|landscape, PHONE=<name, e.g. 740x360>, SEATS=2,6,10 and TURNS=<n> narrow or shorten the run.
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const web = process.argv[2] ?? "http://localhost:5173";
const shots = process.argv[3];
const PHONES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x740", width: 360, height: 740 },
  { name: "844x390", width: 844, height: 390 },
  { name: "740x360", width: 740, height: 360 },
].filter(
  (p) =>
    (!process.env.PHONE || p.name === process.env.PHONE) &&
    (!process.env.ORIENTATION || p.width > p.height === (process.env.ORIENTATION === "landscape")),
);
const SEATS = (process.env.SEATS ?? "2,6,10").split(",").map(Number);
const TURNS = Number(process.env.TURNS ?? 12);
/** A game that has not reached TURNS by then is measured as it stands. */
const GAME_MS = Number(process.env.GAME_MS ?? 240000);

/** Where the parts of the table sit: the document's height in screens, and the screen each part starts on. */
const PARTS = {
  header: ".table-bar",
  opponents: ".strip, .trays",
  districts: "#districts-h",
  bank: "#bank-h",
  hand: ".hand-fan",
  actions: ".hand-actions",
  nav: ".table-nav",
};
const measure = (page) =>
  page.evaluate((parts) => {
    const h = innerHeight;
    const out = { screens: +(document.documentElement.scrollHeight / h).toFixed(1), parts: {} };
    let pinned = 0;
    const counted = new Set();
    const pinnedAncestor = (el) => {
      for (let e = el; e; e = e.parentElement)
        if (["fixed", "sticky"].includes(getComputedStyle(e).position)) return e;
      return null;
    };
    for (const [name, sel] of Object.entries(parts)) {
      const el = [...document.querySelectorAll(sel)].find(
        (e) => e.offsetParent !== null || getComputedStyle(e).position === "fixed",
      );
      if (!el) continue;
      const fixed = pinnedAncestor(el);
      const top = el.getBoundingClientRect().top + scrollY;
      // the side rail on a phone on its side is beside the table, not on top of it
      if (fixed && !counted.has(fixed) && fixed.getBoundingClientRect().width > innerWidth / 2) {
        counted.add(fixed);
        pinned += fixed.getBoundingClientRect().height;
      }
      out.parts[name] = fixed ? "pinned" : `screen ${Math.floor(top / h) + 1}`;
    }
    // the moves bar only shows while a card is selected, so "idle" is the pinned height less the bar
    const bar = document.querySelector(".hand-actions");
    const barPx =
      bar && bar.offsetParent !== null && getComputedStyle(bar).position !== "static"
        ? bar.getBoundingClientRect().height
        : 0;
    // the felt table (#123) fills the screen and does not scroll: its chrome is the header and the hand tray
    for (const sel of [".table-bar", ".hand"]) {
      const el = document.querySelector(sel);
      if (el && !counted.has(pinnedAncestor(el) ?? el) && !pinnedAncestor(el))
        pinned += el.getBoundingClientRect().height;
    }
    // the felt table has overflow hidden: anything past the page's edge would be cut off
    const page = document.querySelector(".page");
    out.clipped = Boolean(page && page.scrollHeight > page.clientHeight + 1);
    out.hscroll = document.documentElement.scrollWidth > innerWidth;
    out.pinnedPx = Math.round(pinned);
    out.pinnedIdlePct = Math.round((100 * (pinned - barPx)) / h);
    out.pinnedPct = Math.round((100 * pinned) / h);
    // how tall four sets and the bank, and five opponents, would be: the block as it is now, plus
    // the rows still missing at the block's own row height
    const cols = (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length;
    const rowsFor = (el, n) => Math.ceil(n / cols(el));
    const hold = document.querySelector(".holdings");
    const sets = document.querySelector(".stacks");
    const strip = document.querySelector(".strip");
    if (hold && sets?.children.length) {
      const row = sets.getBoundingClientRect().height / rowsFor(sets, sets.children.length);
      const extra = Math.max(0, rowsFor(sets, 4) - rowsFor(sets, sets.children.length));
      out.districtsBankScreens = +((hold.getBoundingClientRect().height + extra * row) / h).toFixed(
        2,
      );
    }
    if (strip?.children.length) {
      const row = strip.getBoundingClientRect().height / rowsFor(strip, strip.children.length);
      const extra = rowsFor(strip, 5) - rowsFor(strip, strip.children.length);
      out.fiveOpponentsScreens = +(
        (strip.getBoundingClientRect().height + extra * row) /
        h
      ).toFixed(2);
    }
    return out;
  }, PARTS);

async function start(browser, phone, bots) {
  const context = await browser.newContext({
    viewport: { width: phone.width, height: phone.height },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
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
  return page;
}

/** Plays one of my turns by tapping, counting the taps and the scrolls that were needed to reach each target. */
async function playTurn(page, count) {
  const tap = async (locator, options = {}) => {
    const before = await page.evaluate(() => scrollY);
    count.taps++;
    await locator.click({ timeout: 4000, ...options });
    // a scroll is any tap that had to move the page (or a scrolling panel) to reach its target
    if ((await page.evaluate(() => scrollY)) !== before) count.scrolls++;
  };
  const cards = page.locator(".hand-fan .card-select");
  const actions = page.locator(".hand-actions button");
  for (let plays = 0; plays < 3; plays++) {
    let moved = false;
    for (let i = 0; i < (await cards.count()) && !moved; i++) {
      await tap(cards.nth(i), { position: { x: 16, y: 30 } });
      const names = await actions.allTextContents();
      const pick = names.findIndex((n) => n !== "Discard" && n !== "End turn");
      if (pick >= 0) {
        await tap(actions.nth(pick));
        const chooser = page.locator("dialog[open] .chooser");
        for (let k = 0; k < 4 && (await chooser.count()); k++)
          await tap(chooser.getByRole("button").first());
        moved = true;
      }
    }
    if (!moved) break;
    await page.waitForTimeout(150);
  }
  const end = page.getByRole("button", { name: "End turn" });
  if (await end.count()) await tap(end);
}

/** Answers whatever the game is waiting on; returns "pay" or "respond" the first time a dialog is measured. */
async function answerDialog(page, seen) {
  const dialog = page.locator("dialog[open]");
  if (!(await dialog.count())) return false;
  const kind = (await dialog.getByText("You owe").count())
    ? "pay"
    : (await dialog.getByRole("button", { name: "Accept" }).count())
      ? "respond"
      : null;
  if (kind && !seen[kind])
    seen[kind] = await page.evaluate(() => {
      const d = document.querySelector("dialog[open]");
      return {
        dialogPx: Math.round(d.getBoundingClientRect().height),
        screenPx: innerHeight,
        scrolls: d.scrollHeight > d.clientHeight,
      };
    });
  if (kind === "pay") {
    for (const box of await dialog.getByRole("checkbox").all()) {
      if (await dialog.getByRole("button", { name: /^Pay/ }).isEnabled()) break;
      await box.check();
    }
    await dialog.getByRole("button", { name: /^Pay/ }).click();
  } else if (kind === "respond") await dialog.getByRole("button", { name: "Accept" }).click();
  else
    await dialog
      .getByRole("button", { name: /Close|Cancel/ })
      .first()
      .click();
  return true;
}

const rows = [];
const browser = await chromium.launch();
try {
  for (const phone of PHONES)
    for (const seats of SEATS) {
      const page = await start(browser, phone, seats - 1);
      const mine = async () =>
        (
          (await page
            .locator(".status-line")
            .textContent({ timeout: 1000 })
            .catch(() => "")) ?? ""
        ).startsWith("You");
      const count = { taps: 0, scrolls: 0, turns: 0 };
      const seen = {};
      let first = null;
      let mid = null;
      const began = Date.now();
      for (let i = 0; i < 4000 && count.turns < TURNS && Date.now() - began < GAME_MS; i++) {
        if (await answerDialog(page, seen).catch(() => true)) continue;
        if (await mine()) {
          if (!first) first = await measure(page);
          await playTurn(page, count).catch(() => {});
          count.turns++;
          if (count.turns === TURNS - 1) mid = await measure(page);
        } else await page.waitForTimeout(150);
      }
      mid ??= await measure(page);
      if (shots && [6, 10].includes(seats)) {
        await page.screenshot({ path: `${shots}/${phone.name}-${seats}p-mid.png`, fullPage: true });
        // what is on screen without scrolling
        await page.screenshot({ path: `${shots}/${phone.name}-${seats}p-view.png` });
      }
      rows.push({
        phone: phone.name,
        seats,
        first,
        mid,
        perTurn: {
          taps: +(count.taps / Math.max(1, count.turns)).toFixed(1),
          scrolls: +(count.scrolls / Math.max(1, count.turns)).toFixed(1),
        },
        dialogs: seen,
      });
      console.log(JSON.stringify(rows.at(-1)));
      await page.context().close();
    }
} finally {
  await browser.close();
}
console.log(
  "\n| phone | seats | screens (mid) | pinned, idle | pinned, card selected | 4 sets + bank | 5 opponents | scrolls/turn | h-scroll | clipped |\n|---|---|---|---|---|---|---|---|---|---|",
);
for (const r of rows)
  console.log(
    `| ${r.phone} | ${r.seats} | ${r.mid?.screens} | ${r.mid?.pinnedIdlePct}% | ${r.mid?.pinnedPct}% | ${r.mid?.districtsBankScreens ?? "n/a"} | ${r.mid?.fiveOpponentsScreens ?? "n/a"} | ${r.perTurn.scrolls} | ${r.mid?.hscroll ? "yes" : "no"} | ${r.mid?.clipped ? "yes" : "no"} |`,
  );
