import { describe, expect, it } from "vitest";
import css from "./drag.css?raw";

describe("#220 .sr-only", () => {
  const rule = /\.sr-only\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  it.each([
    "position: absolute",
    "width: 1px",
    "height: 1px",
    "margin: -1px",
    "padding: 0",
    "border: 0",
    "overflow: hidden",
    "clip: rect(0, 0, 0, 0)",
    "clip-path: inset(50%)",
    "white-space: nowrap",
  ])("hides visually with %s", (decl) => {
    expect(rule).toContain(decl);
  });
});
