import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "packages/*/src/**/*.test.ts",
      "apps/*/src/**/*.test.{ts,tsx}",
      "scripts/**/*.test.ts",
    ],
    // Vitest empties CSS by default, even with `?raw`. contrast.test.ts reads the colour tokens; card-face.test.ts reads the family font sizes.
    css: {
      include: [
        /apps\/web\/src\/(tokens|drag|card-face|piles|dialog|stacked-holdings|table|builds-map)\.css/,
      ],
    },
  },
});
