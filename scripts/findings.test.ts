import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const root = new URL("../", import.meta.url);
const findings = readFileSync(new URL("docs/FINDINGS.md", root), "utf8");
const reportFiles = readdirSync(new URL("reports/", root)).filter((f) => f.endsWith(".md"));

const rows = findings
  .split("\n")
  .filter((line) => line.startsWith("| `"))
  .map((line) => line.split("|").map((cell) => cell.trim()));

describe("docs/FINDINGS.md", () => {
  it("every variant report has a row in FINDINGS.md", () => {
    const variants = reportFiles.filter((f) =>
      readFileSync(new URL(`reports/${f}`, root), "utf8").startsWith("# Variant report:"),
    );
    expect(variants.length).toBeGreaterThan(0);
    for (const file of variants) {
      const id = file.replace(/\.md$/, "");
      expect(
        rows.some((cells) => cells[1] === `\`${id}\``),
        `no row for ${id}`,
      ).toBe(true);
    }
  });

  it("every row links to an existing report", () => {
    expect(rows.length).toBeGreaterThan(0);
    for (const cells of rows) {
      const link = cells[cells.length - 2] ?? "";
      if (link === "pending") continue;
      const m = /\]\(\.\.\/reports\/([^)]+\.md)\)/.exec(link);
      expect(m, `row ${cells[1]} has no report link`).not.toBeNull();
      expect(reportFiles, `${m?.[1]} is missing`).toContain(m?.[1]);
    }
  });
});
