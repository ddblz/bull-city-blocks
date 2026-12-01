// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Districts } from "./Districts";
import { setOf, stubBrowser, table } from "./test-dom";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

/** p1 holds a full Transit (4 properties) with a Landmark, and an East Durham set with a wild. */
const board = () =>
  table(({ me, take }) => {
    me.tableau = [
      setOf(
        "transit",
        take(["durham-station:1:1", "amtrak-station:1:1", "godurham:1:1", "durham-freeway:1:1"]),
        { landmark: take(["golden-belt:1:1"])[0] as string },
      ),
      setOf("east-durham", take(["angier-ave:1:1", "wild-east-durham-hayti:1:1"])),
    ];
    me.bank = take(["cash-1:1:1", "cash-5:1:1"]);
  });

const renderBoard = () => {
  const { view } = board();
  const me = view.players.find((p) => p.id === "p1");
  if (!me) throw new Error("no p1");
  return render(
    <Districts
      player={me}
      view={view}
      extra={(id) => (id.startsWith("wild") ? <button type="button">Move</button> : null)}
    />,
  );
};

describe("Districts on a wide screen (#91, #94)", () => {
  it("§3.5 a district with 4 properties and a Landmark renders as one stack of 5 tiles", () => {
    const { container } = renderBoard();
    const sets = container.querySelectorAll(".set-card");
    expect(sets).toHaveLength(2);
    const transit = sets[0] as Element;
    expect(transit.classList.contains("is-stacked")).toBe(true);
    const tiles = [...transit.querySelectorAll(".stack-tile__name")].map((e) => e.textContent);
    expect(tiles).toEqual([
      "Durham Station",
      "Amtrak Station",
      "GoDurham",
      "Durham Freeway",
      "Golden Belt",
    ]);
    // a stack, not a row of full cards
    expect(transit.querySelector(".card-face")).toBeNull();
  });

  it("§4.2 a wild's Move button sits inside its own tile", () => {
    const { container } = renderBoard();
    const tiles = [...container.querySelectorAll(".stack-tile")];
    const wild = tiles.find((t) => t.textContent?.includes("Wild"));
    expect(wild?.querySelector("button")?.textContent).toBe("Move");
    expect(tiles.filter((t) => t.querySelector("button"))).toHaveLength(1);
  });

  it("the bank is a grid of tiles with its total", () => {
    const { container, getByText } = renderBoard();
    expect(getByText("Your bank ($6)")).toBeTruthy();
    expect(container.querySelectorAll(".bank-tiles .stack-tile")).toHaveLength(2);
    expect(container.querySelector(".bank-tiles")?.textContent).toContain("Cash");
  });

  it("on a phone the sets are tap-to-open stacks instead of tiles", () => {
    stubBrowser(true);
    const { container } = renderBoard();
    expect(container.querySelectorAll(".stack-tile")).toHaveLength(0);
    expect(container.querySelectorAll("button.stack").length).toBeGreaterThan(0);
  });
});
