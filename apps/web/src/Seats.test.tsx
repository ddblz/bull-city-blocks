// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Seats } from "./Seats";
import { setOf, stubBrowser, table } from "./test-dom";
import { YourRow } from "./YourRow";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const nameOf = (id: string) => `Player ${id.slice(1)}`;

/** p2 has a full Hayti, a Duke with a wild, and $3; p1 has a Duke and $6. */
const board = () =>
  table(({ me, p2, take }) => {
    p2.tableau = [
      setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"])),
      setOf("duke", take(["erwin-rd:1:1", "wild-downtown-duke:1:1"])),
    ];
    p2.bank = take(["cash-1:1:1", "cash-3:1:1"]);
    me.tableau = [setOf("duke", take(["west-campus:1:1"]))];
    me.bank = take(["cash-1:1:1", "cash-5:1:1"]);
  });

describe("a seat (#116)", () => {
  it("opponent sets show have/size and FULL", () => {
    const { view } = board();
    const { container } = render(<Seats view={view} nameOf={nameOf} awaited={null} />);
    expect(screen.getByRole("button", { name: /^Hayti FULL/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Duke 2\/3/ })).toBeTruthy();
    expect(container.querySelector(".pile.is-full")).not.toBeNull();
  });

  it("a wild is marked", () => {
    const { view } = board();
    const { container } = render(<Seats view={view} nameOf={nameOf} awaited={null} />);
    expect(container.querySelector(".pile__wild")?.textContent).toBe("WILD");
  });

  it("tapping a set or the bank opens its cards", () => {
    const { view } = board();
    const { container } = render(<Seats view={view} nameOf={nameOf} awaited={null} />);
    fireEvent.click(screen.getByRole("button", { name: /^Hayti FULL/ }));
    expect(container.querySelector("dialog .block")?.getAttribute("aria-label")).toBe(
      "Hayti, FULL",
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: /^Bank \$3/ }));
    expect(container.querySelector("dialog .block--bank")).not.toBeNull();
  });
});

describe("an opponent's turn (#237)", () => {
  it("an opponent's plate shows their move in the same style (#237)", () => {
    const { view } = board();
    const { container } = render(<Seats view={view} nameOf={nameOf} awaited="p2" />);
    expect(container.querySelector(".table-seat__plate .plate.is-turn")).not.toBeNull();
    expect(container.querySelector(".turn-pill")?.textContent).toBe("their move");
  });
});

describe("opponents on a phone (#123)", () => {
  it("every set is a small stack with have/size, and FULL, without a tap", () => {
    const { view } = board();
    const { container } = render(<Seats view={view} nameOf={nameOf} awaited={null} flat />);
    const minis = [...container.querySelectorAll(".minis .mini")];
    expect(minis.map((m) => m.querySelector(".mini__label")?.textContent)).toEqual(["FULL", "2/3"]);
    expect(container.querySelectorAll(".mini.is-full")).toHaveLength(1);
  });

  it("the stacks stay when it is their move, and tapping one opens its cards", () => {
    const { view } = board();
    const { container } = render(<Seats view={view} nameOf={nameOf} awaited="p2" flat />);
    expect(container.querySelector(".table-seat.is-awaited .minis")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Duke 2\/3/ }));
    expect(container.querySelector("dialog .block")).not.toBeNull();
  });
});

describe("your row (#116)", () => {
  const row = () => {
    const { view } = board();
    return render(<YourRow player="p1" view={view} extra={() => null} />);
  };

  it("shows rent now and what a set still needs", () => {
    const { container } = row();
    expect(container.querySelector(".pile__caption")?.textContent).toBe(
      "rent now $3 · needs 2 more",
    );
  });

  it("the bank is at the right end and opens on tap", () => {
    const { container } = row();
    const parts = [...(container.querySelector(".your-row")?.children ?? [])];
    expect(parts.at(-1)?.classList.contains("bank-pile")).toBe(true);
    expect(parts.at(-1)?.textContent).toContain("$6");
    fireEvent.click(screen.getByRole("button", { name: /^Your bank \$6, 2 cards/ }));
    expect(container.querySelectorAll("dialog .card-face")).toHaveLength(2);
  });

  it("tapping a set opens its cards", () => {
    const { container } = row();
    fireEvent.click(screen.getByRole("button", { name: /^Duke 1\/3/ }));
    expect(container.querySelectorAll("dialog .card-face")).toHaveLength(1);
  });
});
