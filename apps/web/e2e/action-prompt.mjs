// Screenshots and geometry for #255 (not run in CI): every prompt in the one ActionPrompt style.
//   node apps/web/e2e/action-prompt.mjs <screenshot-dir>
// Starts its own Vite server on the fixture page (e2e/action-prompt.tsx). For each audit row it opens the
// prompt at 1280×800 and 390×844, checks the strip, X and footer are inside the viewport, and saves a PNG.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { createServer } = require("vite");
const out = process.argv[2] ?? ".";
const root = fileURLToPath(new URL("..", import.meta.url));
const server = await createServer({
  root,
  server: { port: 5198, strictPort: true },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch();
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? "ok" : "FAILED"} - ${what}`);
  if (!ok) failed++;
};
/** Rows: [name, fixture query, steps that open the prompt (and pick) before the shot]. */
const rows = [
  ["swap-step1", "scenario=swap&players=4", ["play"]],
  ["swap-step2", "scenario=swap&players=4", ["play", "pickTarget", "pick"]],
  ["buyout", "scenario=buyout&players=4", ["play"]],
  ["wild-rent", "scenario=wildrent&players=4", ["play"]],
  ["wild-district", "scenario=wild&players=3", ["play"]],
  ["payment", "scenario=pay&players=3", []],
  ["appeal", "scenario=appeal&players=3", []],
  ["discard", "scenario=discard&players=3", []],
  ["worst-swap-10p", "scenario=swap&players=10&sets=8", ["play"]],
  ["worst-pay-10p", "scenario=pay&players=10&sets=8", []],
];
for (const [width, height] of [
  [1280, 800],
  [390, 844],
]) {
  for (const [name, query, steps] of rows) {
    const page = await (
      await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" })
    ).newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`http://localhost:5198/e2e/action-prompt.html?${query}`);
    await page.locator(".table, .page").first().waitFor();
    const tag = `${width}×${height} ${name}`;
    for (const step of steps) {
      if (step === "play") {
        await page.locator(".card-select").first().click();
        const play = page.getByRole("button", { name: /^(Play|Play as…|Charge rent)$/ }).first();
        await play.click();
      } else if (step === "pickTarget") {
        await page
          .locator(".action-prompt__options button")
          .first()
          .click()
          .catch(() => {});
      } else if (step === "pick") {
        await page.locator(".action-prompt .tile__button:enabled").first().click();
      }
    }
    await page.waitForTimeout(150);
    const prompt = page.locator(".action-prompt");
    if (steps.length > 0 || name === "payment" || name === "appeal") {
      check((await prompt.count()) === 1, `${tag}: one prompt is open`);
      if ((await prompt.count()) === 1) {
        for (const part of [".action-prompt__strip", ".action-prompt__foot"]) {
          const el = prompt.locator(part);
          if ((await el.count()) === 0) continue;
          const b = await el.boundingBox();
          check(
            b && b.y >= 0 && b.y + b.height <= height + 1,
            `${tag}: ${part} is inside the viewport`,
          );
        }
        const x = await prompt.locator("[aria-label=Close], [aria-label=Minimize]").boundingBox();
        check(
          x && x.y >= 0 && x.y + x.height <= height + 1,
          `${tag}: the X is inside the viewport`,
        );
      }
    }
    check((await page.locator("dialog[open]").count()) === 0, `${tag}: no dialog is open`);
    check(errors.length === 0, `${tag}: no page errors ${errors.join(" | ")}`);
    await page.screenshot({ path: `${out}/${name}-${width}x${height}.png` });
    await page.close();
  }
}
await browser.close();
await server.close();
if (failed > 0) throw new Error(`${failed} checks failed`);
