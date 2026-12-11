// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DropContext } from "./drop-context";
import { Piles } from "./Piles";
import { stubBrowser, table } from "./test-dom";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const staged = (discard: string[] = []) =>
  table(({ s, take }) => {
    s.discard = take(discard);
  }).view;

describe("piles and play area (#117)", () => {
  it("the draw pile shows the deck count", () => {
    const view = staged();
    const { container } = render(<Piles view={view} beat={null} beatView={null} />);
    expect(container.querySelector(".pile--draw")?.textContent).toContain(`${view.deckCount}`);
  });

  it("draw pile is a button with the label while your draw is waiting (#222)", () => {
    const view = staged();
    const move = { type: "draw", player: view.viewer } as const;
    const sent: unknown[] = [];
    render(
      <Piles view={view} beat={null} beatView={null} draw={move} onDraw={(m) => sent.push(m)} />,
    );
    const button = screen.getByRole("button", { name: /Tap to draw/ });
    expect(button.textContent).toContain("Tap to draw");
    fireEvent.click(button);
    expect(sent).toEqual([move]);
  });

  it("the discard pile shows the top card", () => {
    const view = staged(["cash-1:1:1", "cash-3:1:1"]);
    const { container } = render(<Piles view={view} beat={null} beatView={null} />);
    expect(container.querySelector(".pile--discard .card-face")?.textContent).toContain("3");
    fireEvent.click(screen.getByRole("button", { name: /Discard pile/ }));
    expect(container.querySelectorAll(".pile-list li")).toHaveLength(2);
  });

  it("idle play area has no label", () => {
    const view = staged();
    const { container } = render(<Piles view={view} beat={null} beatView={null} />);
    expect(screen.queryByText("Played cards go here")).toBeNull();
    const area = container.querySelector(".play-area");
    expect(area?.textContent).toBe("");
    expect(area?.getAttribute("data-drop-state")).toBe("idle");
    expect(area?.hasAttribute("data-outcome")).toBe(false);
  });

  it("dragging lights the play area with its outcome words", () => {
    const view = staged();
    const info = {
      targets: new Set(["area:play"]),
      suggested: [],
      hover: null,
      dragging: false,
      labels: { "area:play": "Play Rent: charge everyone" },
      names: { "area:play": "Play area" },
    };
    const { container } = render(
      <DropContext.Provider value={info}>
        <Piles view={view} beat={null} beatView={null} />
      </DropContext.Provider>,
    );
    const area = container.querySelector(".play-area");
    expect(area?.getAttribute("data-drop-state")).toBe("valid");
    expect(area?.getAttribute("data-outcome")).toBe("Play Rent: charge everyone");
  });

  it("enlarged play area while dragging, normal when idle (#193)", () => {
    const view = staged();
    const info = (dragging: boolean) => ({
      targets: new Set(["area:play"]),
      suggested: [],
      hover: null,
      dragging,
      labels: {},
      names: {},
    });
    const show = (dragging: boolean) =>
      render(
        <DropContext.Provider value={info(dragging)}>
          <Piles view={view} beat={null} beatView={null} />
        </DropContext.Provider>,
      ).container;
    expect(show(false).querySelector(".drop-reach")).toBeNull();
    cleanup();
    expect(show(true).querySelector(".play-area > .drop-reach")).toBeTruthy();
  });

  it("a played card shows its caption", () => {
    const view = staged(["cash-3:1:1"]);
    const { container, rerender } = render(<Piles view={view} beat={null} beatView={null} />);
    rerender(
      <Piles
        view={view}
        beat={{ kind: "play", card: "cash-3:1:1", caption: "Ben banked $3", ms: 1000 }}
        beatView={view}
      />,
    );
    expect(screen.getByText("Ben banked $3")).toBeTruthy();
    expect(container.querySelector(".play-area .card-face")).toBeTruthy();
  });
});
