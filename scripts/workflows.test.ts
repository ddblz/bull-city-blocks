import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const dir = new URL("../.github/", import.meta.url);

describe("workflows supply chain", () => {
  it("third-party actions are pinned to a commit SHA", () => {
    const files = readdirSync(new URL("workflows/", dir)).filter((f) => f.endsWith(".yml"));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const text = readFileSync(new URL(`workflows/${file}`, dir), "utf8");
      for (const m of text.matchAll(/^\s*-?\s*uses:\s*(\S+)(.*)$/gm)) {
        const ref = m[1] ?? "";
        const rest = m[2] ?? "";
        if (ref.startsWith("actions/") || ref.startsWith("./")) continue;
        expect(ref, `${file}: ${ref}`).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/);
        expect(rest, `${file}: ${ref} needs a version comment`).toMatch(/#\s*v\d/);
      }
    }
  });

  it("dependabot.yml covers only github-actions", () => {
    const text = readFileSync(new URL("dependabot.yml", dir), "utf8");
    const ecosystems = [...text.matchAll(/package-ecosystem:\s*(\S+)/g)].map((m) => m[1]);
    expect(ecosystems).toEqual(["github-actions"]);
  });
});
