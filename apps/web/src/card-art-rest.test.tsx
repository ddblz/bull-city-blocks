// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import durham from "../../../content/durham.json" with { type: "json" };
import { CardFace } from "./CardFace";
import { artUrl } from "./card-art";
import { table } from "./test-dom";

afterEach(cleanup);

const raw = import.meta.glob("../../../content/art/*", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;
const text = (name: string) => raw[`../../../content/art/${name}`] ?? "";
const rest = durham.cards.filter((c) => ["action", "rent", "cash"].includes(c.kind));
const style = text("STYLE.md");

describe("card art for actions, rent and cash (#166)", () => {
  it("every action, rent and cash card type has an art file", () => {
    expect(rest).toHaveLength(23);
    for (const c of rest) expect(artUrl(c.id), c.id).toBeTruthy();
  });

  it("each is small, text-free, drawn on the 200x150 box and listed in STYLE.md", () => {
    for (const c of rest) {
      const svg = text(`${c.id}.svg`);
      expect(new TextEncoder().encode(svg).length, c.id).toBeLessThan(6 * 1024);
      expect(svg, c.id).not.toContain("<text");
      expect(svg, c.id).toContain('viewBox="0 0 200 150"');
      expect(style, c.id).toContain(`\`${c.id}\``);
    }
  });

  it("no more than a third have a sun", () => {
    const suns = rest.filter((c) =>
      /<circle[^>]*r="1[01]"[^>]*fill="#f4cf75"/.test(text(`${c.id}.svg`)),
    );
    expect(suns.length).toBeLessThanOrEqual(7);
  });

  for (const [kind, id] of [
    ["action", "buyout"],
    ["rent", "rent-downtown-duke"],
    ["rent", "wild-rent"],
    ["cash", "cash-5"],
  ] as const) {
    it(`a ${kind} card (${id}) shows its art and keeps its kind class`, () => {
      const { view } = table(() => {});
      const card = durham.cards.find((c) => c.id === id);
      const { container } = render(<CardFace card={card as never} view={view} />);
      expect(container.querySelector(`.card-face--${kind}`)).not.toBeNull();
      expect(container.querySelector("img.card-face__art")?.getAttribute("src")).toBe(artUrl(id));
    });
  }
});
