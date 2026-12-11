// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BuildsMap } from "./BuildsMap";
import { setOf, stubBrowser, table } from "./test-dom";

vi.mock("./card-art", () => ({
  artUrl: (id: string) => (id === "golden-belt" ? undefined : `/art/${id}.svg`),
}));

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const view = () =>
  table(({ me, p2, take }) => {
    me.tableau = [
      setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"]), {
        landmark: take(["bennett-place:1:1"])[0] as string,
        icon: take(["hayti-gateway:1:1"])[0] as string,
      }),
    ];
    p2.tableau = [
      setOf("east-durham", take(["angier-ave:1:1"]), {
        landmark: take(["golden-belt:1:1"])[0] as string,
      }),
    ];
  }).view;

const show = () => render(<BuildsMap view={view()} winner="p1" nameOf={(p) => p.toUpperCase()} />);

describe("BuildsMap (#179)", () => {
  it("game over shows the map and both lists", () => {
    const { container, getByText } = show();
    expect(container.querySelectorAll(".build")).toHaveLength(3);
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

  it("a tap names the card and its builder", () => {
    const { getAllByLabelText, container } = show();
    fireEvent.click(getAllByLabelText("Built by P2 on East Durham")[0] as Element);
    expect(container.querySelector(".picked")?.textContent).toBe(
      "Golden Belt: Built by P2 on East Durham",
    );
  });

  it("card with no art falls back", () => {
    const { container } = show();
    expect(container.querySelectorAll(".build image")).toHaveLength(2);
    expect(container.querySelectorAll(".build .plain")).toHaveLength(1);
  });

  it("reduced motion skips the pop-in", () => {
    stubBrowser(true); // the stub answers every media query, including prefers-reduced-motion
    const { container } = show();
    expect(container.querySelector(".builds-map")?.hasAttribute("data-still")).toBe(true);
  });

  it("a stalled game has no winning builds", () => {
    const { queryByText } = render(<BuildsMap view={view()} winner={null} nameOf={(p) => p} />);
    expect(queryByText("The winning builds")).toBeNull();
  });
});
