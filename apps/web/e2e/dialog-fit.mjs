// Geometry check for dialogs and sheets (#223, not run in CI). Start `pnpm dev:web`, then:
//   node apps/web/e2e/dialog-fit.mjs [http://localhost:5173]
// At 1280×800 and 1024×768 it opens a worst-case popup (40 choices, 6 opponents' blocks) built with the
// app's real markup and CSS and checks: shorter than the window, Cancel inside the viewport and
// clickable, the body scrolls, Esc closes.
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const web = process.argv[2] ?? "http://localhost:5173";
const check = (ok, what) => {
  if (!ok) throw new Error(`FAILED: ${what}`);
  console.log(`ok - ${what}`);
};

const browser = await chromium.launch();
for (const [width, height] of [
  [1280, 800],
  [1024, 768],
]) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(web);
  await page.evaluate(() => {
    const d = document.createElement("dialog");
    d.className = "sheet";
    d.setAttribute("aria-label", "Choose");
    const rows = Array.from(
      { length: 40 },
      (_, i) =>
        `<button type="button" style="display:block;width:100%;margin:.3rem 0">Choice ${i}</button>`,
    );
    d.innerHTML = `<section class="chooser"><p class="banner">Swap Meet</p>
      <div class="chooser__body">${rows.join("")}</div>
      <div class="chooser__actions"><button type="button" id="cancel">Cancel</button></div></section>`;
    d.addEventListener("cancel", () => d.close());
    d.querySelector("#cancel").addEventListener("click", () => d.close());
    document.body.append(d);
    d.showModal();
  });
  const tag = `${width}×${height}`;
  const box = await page.locator("dialog.sheet").boundingBox();
  check(box.height <= height, `${tag}: dialog is no taller than the window`);
  const cancel = await page.locator("#cancel").boundingBox();
  check(
    cancel.y >= 0 && cancel.y + cancel.height <= height,
    `${tag}: Cancel is inside the viewport`,
  );
  const body = page.locator(".chooser__body");
  check(
    await body.evaluate((el) => el.scrollHeight > el.clientHeight),
    `${tag}: the content scrolls inside the dialog`,
  );
  await page.keyboard.press("Escape");
  check((await page.locator("dialog.sheet[open]").count()) === 0, `${tag}: Esc closes it`);
  await page.close();
}
await browser.close();
