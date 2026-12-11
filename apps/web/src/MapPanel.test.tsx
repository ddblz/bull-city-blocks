// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MapPanel } from "./MapPanel";
import { PINS } from "./map-data";
import { setOf, stubBrowser, table } from "./test-dom";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const board = () =>
  table(({ me, p2, take }) => {
    me.tableau = [
      setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"]), {
        landmark: take(["bennett-place:1:1"])[0] as string,
      }),
    ];
    p2.tableau = [setOf("east-durham", take(["angier-ave:1:1"]))];
  });

const open = () => {
  const { view } = board();
  return render(<MapPanel view={view} nameOf={(p) => p.toUpperCase()} onClose={() => {}} />);
};

describe("MapPanel (#163)", () => {
  it("every landmark and icon is pinned with a name label", () => {
    const { container } = open();
    expect(container.querySelectorAll(".pin")).toHaveLength(PINS.length);
    expect(container.textContent).toContain("Bennett Place");
    expect(container.textContent).toContain("DPAC");
  });

  it("lit pin for a built landmark", () => {
    const { container } = open();
    const lit = [...container.querySelectorAll(".pin.is-lit")].map((n) =>
      n.getAttribute("data-card"),
    );
    expect(lit).toEqual(["bennett-place"]);
  });

  it("holders still listed", () => {
    const { container } = open();
    const text = container.querySelector(".map-list")?.textContent ?? "";
    expect(text).toContain("Hayti: P1 complete");
    expect(text).toContain("East Durham: P2 1/3");
    expect(text).toContain("Walltown: nobody yet");
  });

  it("#244 draws the eight background features behind the districts, with a legend", () => {
    const { container, getByTestId, getByRole } = open();
    for (const id of [
      "nc-147",
      "i-85",
      "us-15-501",
      "downtown-loop",
      "eno-river",
      "ellerbe-creek",
      "ellerbe-creek-trail",
      "american-tobacco-trail",
    ])
      expect(getByTestId(`map-bg-${id}`)).toBeTruthy();
    const svg = container.querySelector("svg.durham-map") as Element;
    const layer = svg.querySelector(".map-bg") as Element;
    expect(layer.getAttribute("aria-hidden")).toBe("true");
    expect(
      svg.firstElementChild === layer ||
        svg.querySelector("title + g") === layer ||
        svg.querySelector(".scene")?.firstElementChild === layer,
    ).toBe(true);
    expect(getByRole("list", { name: /Map key/ }).textContent).toContain("American Tobacco Trail");
  });
});
