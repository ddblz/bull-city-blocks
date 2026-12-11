import { expect, it } from "vitest";

import map from "./builds-map.css?raw";
import css from "./table.css?raw";

it("the locked-viewport rule is for the live table, not game over (#278)", () => {
  expect(css).toMatch(/\.page:has\(\.table\)\s*\{[^}]*overflow: hidden/);
  expect(css).not.toMatch(/game-over/);
});

it("the map svg is capped in dvh so the scene fits on arrival (#278)", () => {
  expect(map).toMatch(/\.builds-scroll svg\s*\{[^}]*max-height: calc\(100dvh/);
});
