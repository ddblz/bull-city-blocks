// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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

  it("the discard pile shows the top card", () => {
    const view = staged(["cash-1:1:1", "cash-3:1:1"]);
    const { container } = render(<Piles view={view} beat={null} beatView={null} />);
    expect(container.querySelector(".pile--discard .card-face")?.textContent).toContain("3");
    fireEvent.click(screen.getByRole("button", { name: /Discard pile/ }));
    expect(container.querySelectorAll(".pile-list li")).toHaveLength(2);
  });

  it("an empty play area has a label, and a played card is laid in it", () => {
    const view = staged(["cash-3:1:1"]);
    const idle = render(<Piles view={view} beat={null} beatView={null} />);
    expect(screen.getByText("Played cards go here")).toBeTruthy();
    expect(idle.container.querySelector(".play-area")?.getAttribute("data-drop-state")).toBe(
      "idle",
    );
    idle.rerender(
      <Piles
        view={view}
        beat={{ kind: "play", card: "cash-3:1:1", caption: "Ben banked $3", ms: 1000 }}
        beatView={view}
      />,
    );
    expect(screen.getByText("Ben banked $3")).toBeTruthy();
    expect(idle.container.querySelector(".play-area .card-face")).toBeTruthy();
  });
});
