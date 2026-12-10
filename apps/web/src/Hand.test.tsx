// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Hand } from "./Hand";
import { groupMoves } from "./move-groups";
import { stubBrowser, table } from "./test-dom";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const HAND = ["cash-1:1:1", "cash-3:1:1", "buyout:1:1", "fayetteville-st:1:1"];

function setup(selected: string | null = null) {
  const { view, moves } = table(({ me, take }) => {
    me.hand = take(HAND);
  });
  const selects: string[] = [];
  const out = render(
    <Hand
      ids={HAND}
      view={view}
      groups={groupMoves(moves)}
      selected={selected}
      open={null}
      onSelect={(id) => selects.push(id)}
      onPlay={() => {}}
      flowButton={() => null}
    />,
  );
  const buttons = () => [...out.container.querySelectorAll<HTMLButtonElement>(".card-select")];
  return { ...out, buttons, selects };
}

describe("the hand as a fan (#118)", () => {
  it("arrow keys move the selection", () => {
    const { buttons, container, selects } = setup();
    const fan = container.querySelector("ul") as HTMLElement;
    buttons()[0]?.focus();
    fireEvent.keyDown(fan, { key: "ArrowRight" });
    expect(document.activeElement).toBe(buttons()[1]);
    fireEvent.keyDown(fan, { key: "End" });
    expect(document.activeElement).toBe(buttons()[3]);
    fireEvent.keyDown(fan, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(buttons()[2]);
    expect(selects).toEqual([]); // moving does not select
    fireEvent.click(buttons()[2] as HTMLElement); // Enter on a button is a click
    expect(selects).toEqual(["buyout:1:1"]);
  });

  it("the selected card shows its full text", () => {
    const { container } = setup("buyout:1:1");
    const held = container.querySelector(".hand-held .card-face");
    expect(held).not.toBeNull();
    expect(held?.classList.contains("card-face--compact")).toBe(false);
    expect(held?.querySelectorAll(".card-face__line").length).toBeGreaterThan(0);
  });

  it("every card is placed by the fan and keeps its accessible name", () => {
    const { buttons, container } = setup();
    expect(container.querySelector(".hand-held")).toBeNull();
    const lis = [...container.querySelectorAll<HTMLElement>(".hand-fan li")];
    expect(lis).toHaveLength(4);
    for (const li of lis) expect(li.style.getPropertyValue("--x")).toMatch(/px$/);
    for (const b of buttons())
      expect(b.querySelector("[role=img]")?.getAttribute("aria-label")).toBeTruthy();
  });
});
