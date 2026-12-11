import { describe, expect, it } from "vitest";
import durham from "../../../content/durham.json" with { type: "json" };
import { artUrl } from "./card-art";

/** Every file in content/art as text, by file name. */
const raw = import.meta.glob("../../../content/art/*", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;
const files = new Map(
  Object.entries(raw).map(([path, text]) => [path.split("/").pop() ?? path, text]),
);
const svgs = [...files].filter(([name]) => name.endsWith(".svg"));
const upgrades = durham.cards.filter((c) => c.kind === "landmark" || c.kind === "icon");

describe("card art (#164)", () => {
  it("every upgrade card has an art file", () => {
    expect(upgrades).toHaveLength(30);
    for (const c of upgrades) expect(artUrl(c.id), c.id).toBeTruthy();
  });

  it("a card with no art has no URL", () => {
    expect(artUrl("no-such-card")).toBeUndefined();
  });

  it("each art file is under 6 KB, has no <text>, and uses the 200x150 viewBox", () => {
    expect(svgs.length).toBeGreaterThanOrEqual(30);
    for (const [f, svg] of svgs) {
      expect(new TextEncoder().encode(svg).length, f).toBeLessThan(6 * 1024);
      expect(svg, f).not.toContain("<text");
      expect(svg, f).toContain('viewBox="0 0 200 150"');
    }
  });

  it("every art file belongs to a card, and STYLE.md lists each upgrade", () => {
    const ids = new Set([...durham.cards.map((c) => c.id), ...durham.districts.map((d) => d.id)]);
    for (const [f] of svgs) expect(ids.has(f.replace(/\.svg$/, "")), f).toBe(true);
    const style = files.get("STYLE.md") ?? "";
    for (const c of upgrades) expect(style, c.id).toContain(`\`${c.id}\``);
  });

  it("at most a third of the pictures have a sun", () => {
    const suns = upgrades.filter((c) =>
      /<circle[^>]*r="1[01]"[^>]*fill="#f4cf75"/.test(files.get(`${c.id}.svg`) ?? ""),
    );
    expect(suns.length).toBeLessThanOrEqual(10);
  });
});
