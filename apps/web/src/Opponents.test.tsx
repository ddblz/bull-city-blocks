// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Opponents } from "./Opponents";
import { setOf, stubBrowser, table } from "./test-dom";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const nameOf = (id: string) => `Player ${id.slice(1)}`;

/** p2 has a complete Hayti with a Landmark, an unfinished Duke, and $4 in the bank. */
const render2 = () => {
  const { view } = table(({ p2, take }) => {
    p2.tableau = [
      setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"]), {
        landmark: take(["carolina-theatre:1:1"])[0] as string,
      }),
      setOf("duke", take(["erwin-rd:1:1"])),
    ];
    p2.bank = take(["cash-1:1:1", "cash-3:1:1"]);
  });
  return render(<Opponents view={view} nameOf={nameOf} awaited={null} />);
};
const chip = (c: HTMLElement, text: string) =>
  [...c.querySelectorAll<HTMLButtonElement>(".chip-button")].find((b) =>
    b.textContent?.includes(text),
  ) as HTMLButtonElement;
const opened = (c: HTMLElement) =>
  [...c.querySelectorAll(".tray__open")].map((e) => e.getAttribute("aria-label"));

describe("opponent trays (#89, #94)", () => {
  it("nothing is open until you tap, and there is no single 'Their cards' dropdown", () => {
    const { container } = render2();
    expect(opened(container)).toEqual([]);
    expect(container.querySelector("details")).toBeNull();
    expect(chip(container, "Hayti FULL")).toBeTruthy();
    expect(chip(container, "Duke 1/3")).toBeTruthy();
    expect(chip(container, "Bank $4")).toBeTruthy();
  });

  it("tapping a set opens only that set's cards, with its Landmark and rent", () => {
    const { container } = render2();
    fireEvent.click(chip(container, "Hayti FULL"));
    expect(opened(container)).toEqual(["Hayti, FULL"]);
    const section = container.querySelector(".tray__open") as Element;
    expect(section.querySelectorAll(".card-face")).toHaveLength(4);
    expect(section.textContent).toContain("Carolina Theatre");
    expect(section.querySelector("h4")?.textContent).toContain("+$3 Landmark");
    expect(chip(container, "Hayti FULL").getAttribute("aria-expanded")).toBe("true");
    expect(chip(container, "Duke 1/3").getAttribute("aria-expanded")).toBe("false");
  });

  it("the bank opens on its own tap, independently of the sets", () => {
    const { container } = render2();
    fireEvent.click(chip(container, "Hayti FULL"));
    fireEvent.click(chip(container, "Bank $4"));
    expect(opened(container)).toEqual(["Hayti, FULL", "Bank"]);
    fireEvent.click(chip(container, "Hayti FULL"));
    expect(opened(container)).toEqual(["Bank"]);
    fireEvent.click(chip(container, "Bank $4"));
    expect(opened(container)).toEqual([]);
  });
});

describe("the tray uses the shared block component (#100)", () => {
  it("a wild in a tray's block is labelled with the district it stands in", () => {
    const { view } = table(({ p2, take }) => {
      p2.tableau = [setOf("duke", take(["erwin-rd:1:1", "wild-downtown-duke:1:1"]))];
    });
    const { container } = render(<Opponents view={view} nameOf={nameOf} awaited={null} />);
    fireEvent.click(chip(container, "Duke 2/3"));
    const section = container.querySelector(".tray__open.block") as Element;
    expect(section.textContent).toContain("Wild in Duke");
    expect(section.textContent).toContain("Duke 2/3");
  });
});

describe("an opponent's turn (#237)", () => {
  it("an opponent's plate shows their move in the same style, with no tray box (#237)", () => {
    const { view } = table(() => {});
    const { container } = render(<Opponents view={view} nameOf={nameOf} awaited="p2" />);
    expect(container.querySelector(".tray")?.className).toBe("tray");
    expect(container.querySelector(".tray__head .plate.is-turn")).not.toBeNull();
    expect(container.querySelector(".turn-pill")?.textContent).toBe("their move");
  });
});

describe("opponent change feedback (#237)", () => {
  it("a change in their sets does not outline the whole tray (#237)", () => {
    const { view } = table(() => {});
    const { container } = render(
      <Opponents view={view} nameOf={nameOf} awaited={null} changed={["p2:sets", "p2:bank"]} />,
    );
    expect(container.querySelector(".tray.is-changed")).toBeNull();
  });
});
