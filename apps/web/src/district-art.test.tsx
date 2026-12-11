// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import durham from "../../../content/durham.json" with { type: "json" };
import { CardFace } from "./CardFace";
import { artUrl } from "./card-art";
import { stubBrowser, table } from "./test-dom";
import type { Card } from "./types";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const raw = import.meta.glob("../../../content/art/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;
const svg = (id: string) => raw[`../../../content/art/${id}.svg`] ?? "";
const view = table(() => {}).view;
const face = (card: Card) =>
  render(<CardFace card={card} view={view} />).container.querySelector(".card-face");
const cards = durham.cards as unknown as Card[];

describe("district art (#165)", () => {
  it("every district has an art file", () => {
    expect(durham.districts).toHaveLength(14);
    for (const d of durham.districts) expect(artUrl(d.id), d.id).toBeTruthy();
  });

  it("each district picture is original: no text, no gradients, under 6 KB, and a district accent", () => {
    const accents = new Set<string>();
    for (const d of durham.districts) {
      const s = svg(d.id);
      expect(new TextEncoder().encode(s).length, d.id).toBeLessThan(6 * 1024);
      expect(s, d.id).not.toMatch(/<text|Gradient|<image|filter/);
      const m = s.match(
        /<rect x="-4" y="140" width="208" height="14" rx="0" fill="(#[0-9a-f]{6})"/i,
      );
      expect(m, d.id).toBeTruthy();
      accents.add((m?.[1] ?? "").toLowerCase());
    }
    expect(accents.size, "no two districts share an accent").toBe(14);
  });

  it("at most a third of the district pictures have a sun", () => {
    const suns = durham.districts.filter((d) =>
      /<circle[^>]*r="10"[^>]*fill="#f4cf75"/.test(svg(d.id)),
    );
    expect(suns.length).toBeLessThanOrEqual(4);
  });

  it("property card shows its district art", () => {
    const props = cards.filter((c) => c.kind === "property");
    expect(props).toHaveLength(40);
    for (const c of props) {
      const el = face(c);
      const img = el?.querySelector("img.card-face__art");
      expect(img?.getAttribute("src"), c.id).toBe(artUrl((c as { district: string }).district));
      expect(el?.textContent, c.id).toContain(c.name);
      cleanup();
    }
  });

  it("wild card shows pair art", () => {
    const wilds = cards.filter((c) => c.kind === "wild" && c.districts !== "any");
    expect(wilds).toHaveLength(7);
    for (const c of wilds) {
      const [a = "", b = ""] = (c as { districts: string[] }).districts;
      const imgs = [...(face(c)?.querySelectorAll(".card-face__art--pair img") ?? [])];
      expect(
        imgs.map((i) => i.getAttribute("src")),
        c.id,
      ).toEqual([artUrl(a), artUrl(b)]);
      cleanup();
    }
  });

  it("the any-colour wild keeps its icon", () => {
    const any = cards.find((c) => c.kind === "wild" && c.districts === "any") as Card;
    const el = face(any);
    expect(el?.querySelector(".card-face__icon")).toBeTruthy();
    expect(el?.querySelector(".card-face__art")).toBeNull();
  });
});
