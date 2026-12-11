// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AA, contrast } from "./contrast";
import { MapBackground, MapLegend } from "./MapBackground";
import { type Feature, LEGEND, PANEL_BACKGROUND, SCENE_BACKGROUND, SHIELD } from "./map-background";
import { PINS, TILES } from "./map-data";
import { AREAS } from "./map-scene";

afterEach(cleanup);

const IDS = [
  "nc-147",
  "i-85",
  "us-15-501",
  "downtown-loop",
  "eno-river",
  "ellerbe-creek",
  "ellerbe-creek-trail",
  "american-tobacco-trail",
];

/** Points along a feature's path, in the frame it is drawn in (measured in a real SVG path). */
function sample(f: Feature): [number, number][] {
  const ns = "http://www.w3.org/2000/svg";
  const path = document.createElementNS(ns, "path") as SVGPathElement;
  path.setAttribute("d", f.d);
  const out: [number, number][] = [];
  const len = path.getTotalLength?.();
  if (typeof len !== "number" || Number.isNaN(len)) return coords(f);
  for (let i = 0; i <= 200; i++) {
    const p = path.getPointAtLength((len * i) / 200);
    out.push([p.x + (f.shift?.[0] ?? 0), p.y + (f.shift?.[1] ?? 0)]);
  }
  return out;
}
/** jsdom can't measure paths: fall back to the path's own corner and curve points. */
function coords(f: Feature): [number, number][] {
  const n = (f.d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const pts: [number, number][] = [];
  for (let i = 0; i + 1 < n.length; i += 2)
    pts.push([(n[i] as number) + (f.shift?.[0] ?? 0), (n[i + 1] as number) + (f.shift?.[1] ?? 0)]);
  return pts;
}

describe("map background (#244)", () => {
  it("both frames draw all eight features, in the legend's order", () => {
    expect(LEGEND.map((l) => l.id)).toEqual(IDS);
    for (const frame of [PANEL_BACKGROUND, SCENE_BACKGROUND])
      expect(frame.map((f) => f.id)).toEqual(IDS);
  });

  it("each feature renders with its test id and is hidden from assistive tech", () => {
    for (const frame of [PANEL_BACKGROUND, SCENE_BACKGROUND]) {
      const { container, getByTestId } = render(
        <svg>
          <title>test</title>
          <MapBackground features={frame} />
        </svg>,
      );
      for (const id of IDS) expect(getByTestId(`map-bg-${id}`)).toBeTruthy();
      expect(container.querySelector(".map-bg")?.getAttribute("aria-hidden")).toBe("true");
      cleanup();
    }
  });

  it("highways are thick warm lines with a shield; water is blue; trails are dashed green", () => {
    const { getByTestId, container } = render(
      <svg>
        <title>test</title>
        <MapBackground features={PANEL_BACKGROUND} />
      </svg>,
    );
    for (const id of ["nc-147", "i-85", "us-15-501"])
      expect(getByTestId(`map-bg-${id}`).getAttribute("class")).toBe("bg-highway");
    expect(getByTestId("map-bg-downtown-loop").getAttribute("class")).toBe("bg-loop");
    for (const id of ["eno-river", "ellerbe-creek"])
      expect(getByTestId(`map-bg-${id}`).getAttribute("class")).toBe("bg-water");
    for (const id of ["ellerbe-creek-trail", "american-tobacco-trail"])
      expect(getByTestId(`map-bg-${id}`).getAttribute("class")).toBe("bg-trail");
    expect([...container.querySelectorAll(".bg-shield text")].map((t) => t.textContent)).toEqual([
      "147",
      "85",
      "15",
    ]);
  });

  it("shield numbers read at 4.5:1 or better", () => {
    expect(contrast(SHIELD.ink, SHIELD.fill)).toBeGreaterThanOrEqual(AA);
  });

  it("legend names every feature and has an accessible name", () => {
    const { getByRole } = render(<MapLegend />);
    const list = getByRole("list", { name: "Map key: roads, creeks and trails" });
    for (const l of LEGEND) expect(list.textContent).toContain(l.name);
  });

  it("no road, creek or trail runs through a district tile or a pin (in-game panel)", () => {
    for (const f of PANEL_BACKGROUND)
      for (const [x, y] of sample(f)) {
        for (const t of TILES)
          expect(
            x < t.x - 3 || x > t.x + t.w + 3 || y < t.y - 3 || y > t.y + t.h + 3,
            `${f.id} at ${x},${y} is inside ${t.id}`,
          ).toBe(true);
        for (const p of PINS)
          expect(Math.hypot(x - p.x, y - p.y), `${f.id} near ${p.card}`).toBeGreaterThan(24);
      }
  });

  it("the end-of-game scene's lines stay out of the districts too (except behind the east ones)", () => {
    for (const f of SCENE_BACKGROUND)
      for (const [x, y] of sample(f))
        for (const a of AREAS) {
          if (f.id === "nc-147" && (a.id === "rtp" || a.id === "hayti")) continue;
          if (f.id === "us-15-501" && a.id === "forest-hills") continue;
          expect(
            x < a.x - 2 || x > a.x + a.w + 2 || y < a.y - 2 || y > a.y + a.h + 2,
            `${f.id} at ${x},${y} is inside ${a.id}`,
          ).toBe(true);
        }
  });
});

/** The first and last point of a sampled path. */
const ends = (p: [number, number][]): [[number, number], [number, number]] => [
  p[0] as [number, number],
  p[p.length - 1] as [number, number],
];

describe("§geography: the background sits where Durham does (#244)", () => {
  const mid = (id: string) => {
    const t = TILES.find((x) => x.id === id);
    if (!t) throw new Error(id);
    return { x: t.x + t.w / 2, y: t.y + t.h / 2 };
  };
  const pts = (id: string) => sample(PANEL_BACKGROUND.find((f) => f.id === id) as Feature);
  const down = mid("downtown");

  it("I-85 runs across the north, above Downtown, rising toward the north-east", () => {
    const p = pts("i-85");
    expect(Math.max(...p.map(([, y]) => y))).toBeLessThan(down.y);
    const [first, last] = ends(p);
    expect(last[0]).toBeGreaterThan(first[0]);
    expect(last[1]).toBeLessThan(first[1]);
  });

  it("NC 147 runs from the south-east up to the west edge of Downtown", () => {
    const p = pts("nc-147");
    const [from, to] = ends(p);
    expect(from[0]).toBeGreaterThan(down.x);
    expect(from[1]).toBeGreaterThan(down.y);
    expect(to[0]).toBeLessThan(down.x);
    expect(Math.abs(to[1] - down.y)).toBeLessThan(60);
  });

  it("US 15-501 runs south-west to north-east, west and south of Downtown", () => {
    const p = pts("us-15-501");
    const [from, to] = ends(p);
    expect(from[0]).toBeLessThan(down.x);
    expect(from[1]).toBeGreaterThan(down.y);
    expect(to[0]).toBeGreaterThan(from[0]);
    expect(to[1]).toBeLessThan(from[1]);
  });

  it("the Eno River is in the north-west; Ellerbe Creek is in the north and flows east", () => {
    const eno = pts("eno-river");
    expect(Math.max(...eno.map(([x]) => x))).toBeLessThan(down.x);
    expect(Math.max(...eno.map(([, y]) => y))).toBeLessThan(down.y);
    const creek = pts("ellerbe-creek");
    expect(creek[creek.length - 1]?.[0]).toBeGreaterThan(creek[0]?.[0] ?? 0);
    expect(Math.max(...creek.map(([, y]) => y))).toBeLessThan(down.y);
  });

  it("the American Tobacco Trail runs north to south below Downtown, toward the south-east", () => {
    const p = pts("american-tobacco-trail");
    const [from, to] = ends(p);
    expect(from[1]).toBeGreaterThan(down.y);
    expect(to[1]).toBeGreaterThan(from[1]);
    expect(to[0]).toBeGreaterThan(from[0]);
  });

  it("the downtown loop rings the Downtown tile", () => {
    const t = TILES.find((x) => x.id === "downtown") as (typeof TILES)[number];
    const p = pts("downtown-loop");
    expect(Math.min(...p.map(([x]) => x))).toBeLessThan(t.x);
    expect(Math.max(...p.map(([x]) => x))).toBeGreaterThan(t.x + t.w);
    expect(Math.min(...p.map(([, y]) => y))).toBeLessThan(t.y);
    expect(Math.max(...p.map(([, y]) => y))).toBeGreaterThan(t.y + t.h);
  });
});
