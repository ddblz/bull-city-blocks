// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setOf, stubBrowser, table } from "./test-dom";
import type { View } from "./types";
import { YourRow } from "./YourRow";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const row = (myTurn: boolean, changed: string[] = []) => {
  const { view } = table(() => {});
  return render(
    <YourRow
      player={view.viewer}
      view={view}
      extra={() => null}
      myTurn={myTurn}
      changed={changed}
    />,
  );
};

describe("your row shows the turn on the plate (#237)", () => {
  it("my plate shows Your turn and the row has no turn outline (#237)", () => {
    const { container } = row(true);
    expect(container.querySelector(".plate.is-turn")?.textContent).toBe("You");
    expect(container.querySelector(".turn-pill")?.textContent).toBe("Your turn");
    expect(container.querySelector(".your-row")?.className).toBe("your-row");
  });

  it("no pill and no highlight when it is not my turn (#237)", () => {
    const { container } = row(false);
    expect(container.querySelector(".turn-pill")).toBeNull();
    expect(container.querySelector(".plate.is-turn")).toBeNull();
  });

  it("a change in my sets does not outline the whole row (#237)", () => {
    const { container } = row(false, ["p1:bank"]);
    expect(container.querySelector(".your-row.is-changed")).toBeNull();
  });
});

/** `n` sets of real districts, two cards each, on my own table. */
function manySets(n: number): View {
  const probe = table(({ s, p3 }) => {
    p3.bank = [...s.deck];
    s.deck = [];
  }).view;
  const by = new Map<string, string[]>();
  for (const [id, c] of Object.entries(probe.cards)) {
    if (c.kind === "property" && c.district)
      by.set(c.district, [...(by.get(c.district) ?? []), id]);
  }
  const picks = [...by.entries()].filter(([, ids]) => ids.length >= 2).slice(0, n);
  return table(({ me, take }) => {
    me.tableau = picks.map(([d, ids]) => setOf(d, take(ids.slice(0, 2))));
  }).view;
}

const renderWide = (n: number, width: number) => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
  const view = manySets(n);
  return render(<YourRow player={view.viewer} view={view} extra={() => null} />);
};

describe("your sets compress before they scroll (#247)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("compressed class applied when sets exceed row width (#247)", () => {
    const { container } = renderWide(8, 390);
    const piles = container.querySelector(".piles") as HTMLElement;
    expect(piles.className).toContain("is-compressed");
    expect(piles.style.getPropertyValue("--set-overlap")).toMatch(/^\d+px$/);
  });

  it("not compressed when the sets fit the row (#247)", () => {
    const { container } = renderWide(3, 1280);
    expect(container.querySelector(".piles.is-compressed")).toBeNull();
  });

  it("every compressed set is still a labelled button (#247)", () => {
    const { container } = renderWide(8, 390);
    const buttons = container.querySelectorAll(".piles .pile");
    expect(buttons).toHaveLength(8);
    for (const b of buttons) expect(b.getAttribute("aria-label")).toMatch(/Show the cards/);
  });
});
