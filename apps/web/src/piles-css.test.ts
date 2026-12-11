import { expect, it } from "vitest";

import css from "./piles.css?raw";

it("reduced motion has no pulse, only the static ring (#222)", () => {
  expect(css).toMatch(
    /prefers-reduced-motion: reduce\)\s*\{\s*\.pile--ready \.pile__back\s*\{\s*animation: none/,
  );
  expect(css).toMatch(/\.pile--ready \.pile__back\s*\{[^}]*outline:/);
});
