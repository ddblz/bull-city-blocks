// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MapBackground, MapLegend } from "./MapBackground";
import { LEGEND, PANEL_BACKGROUND, SCENE_BACKGROUND } from "./map-background";

afterEach(cleanup);

const IDS = LEGEND.map((l) => l.id);

describe("MapBackground (#244)", () => {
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

  it("legend names every feature and has an accessible name", () => {
    const { getByRole } = render(<MapLegend />);
    const list = getByRole("list", { name: "Map key: roads, creeks and trails" });
    for (const l of LEGEND) expect(list.textContent).toContain(l.name);
  });
});
