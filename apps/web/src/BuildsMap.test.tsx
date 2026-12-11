// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildsView } from "./__fixtures__/builds-view";
import { BuildsMap } from "./BuildsMap";
import { AREAS } from "./map-scene";
import { stubBrowser } from "./test-dom";

vi.mock("./card-art", () => ({
  artUrl: (id: string) => (id === "golden-belt" ? undefined : `/art/${id}.svg`),
}));

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const show = () =>
  render(<BuildsMap view={buildsView()} winner="p1" nameOf={(p) => p.toUpperCase()} />);

describe("BuildsMap (#179)", () => {
  it("game over shows the map and both lists", () => {
    const { container, getByText } = show();
    expect(container.querySelectorAll(".build")).toHaveLength(4);
    expect(container.querySelectorAll(".is-gold")).toHaveLength(2);
    expect(getByText("The winning builds")).toBeTruthy();
    expect(getByText("Everyone’s builds")).toBeTruthy();
    expect(container.querySelectorAll("ol.build-list li")).toHaveLength(2);
  });

  it("sticker name says who built it", () => {
    const { getAllByLabelText } = show();
    expect(getAllByLabelText("Built by P1 on Hayti")).toHaveLength(2);
    expect(getAllByLabelText("Built by P2 on East Durham")).toHaveLength(1);
  });

  it("Duke Gardens sticker sits in the Duke area, not East Durham (#278)", () => {
    const { getByLabelText } = show();
    const at = /translate\(([\d.]+) ([\d.]+)\)/.exec(
      getByLabelText("Built by P1 on Duke").parentElement?.getAttribute("transform") ?? "",
    );
    const [x, y] = [Number(at?.[1]), Number(at?.[2])];
    const inside = (id: string) => {
      const a = AREAS.find((r) => r.id === id) as (typeof AREAS)[number];
      return x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;
    };
    expect(inside("duke")).toBe(true);
    expect(inside("east-durham")).toBe(false);
  });

  it("a tap names the card and its builder", () => {
    const { getAllByLabelText, container } = show();
    fireEvent.click(getAllByLabelText("Built by P2 on East Durham")[0] as Element);
    expect(container.querySelector(".picked")?.textContent).toBe(
      "Golden Belt: Built by P2 on East Durham",
    );
  });

  it("card with no art falls back", () => {
    const { container } = show();
    expect(container.querySelectorAll(".build image")).toHaveLength(3);
    expect(container.querySelectorAll(".build .plain")).toHaveLength(1);
  });

  it("reduced motion skips the pop-in", () => {
    stubBrowser(true); // the stub answers every media query, including prefers-reduced-motion
    const { container } = show();
    expect(container.querySelector(".builds-map")?.hasAttribute("data-still")).toBe(true);
  });

  it("caption names districts and builds under total", () => {
    const view = buildsView();
    const caption = (require: "districts" | "builds" | "total") => {
      const v = { ...view, rules: { ...view.rules, win: { ...view.rules.win, require } } };
      const { container, unmount } = render(
        <BuildsMap view={v} winner="p1" nameOf={(p) => p.toUpperCase()} />,
      );
      const text = container.querySelector(".why")?.textContent;
      unmount();
      return text;
    };
    expect(caption("districts")).toMatch(/^P1’s complete districts: /);
    expect(caption("builds")).toMatch(/^P1’s complete districts: /);
    expect(caption("total")).toMatch(/^P1’s complete districts and builds: /);
  });

  it("#244 draws the eight background features behind the districts, with a legend", () => {
    const { container, getByTestId, getByRole } = show();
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
    const svg = container.querySelector("svg") as Element;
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
