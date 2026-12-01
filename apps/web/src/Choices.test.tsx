// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Chooser } from "./Choices";
import { setOf, stubBrowser, table } from "./test-dom";
import type { Move } from "./types";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const nameOf = (id: string) => `Player ${id.slice(1)}`;

/** p1 holds a Buyout; p2 has a complete Hayti (with a Landmark), an unfinished Duke and $4; p3 has Transit 2/4. */
function buyout() {
  const t = table(({ me, p2, p3, take }) => {
    me.hand = take(["buyout:1:1"]);
    p2.tableau = [
      setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"]), {
        landmark: take(["carolina-theatre:1:1"])[0] as string,
      }),
      setOf("duke", take(["erwin-rd:1:1"])),
    ];
    p2.bank = take(["cash-1:1:1", "cash-3:1:1"]);
    p3.tableau = [setOf("transit", take(["durham-station:1:1", "godurham:1:1"]))];
  });
  const candidates = t.moves.filter((m) => m.type === "playAction" && m.card === "buyout:1:1");
  return { ...t, candidates };
}

const open = (onPlay: (m: Move) => void = () => {}) => {
  const { view, candidates } = buyout();
  return render(
    <Chooser
      card="buyout:1:1"
      candidates={candidates}
      view={view}
      nameOf={nameOf}
      onPlay={onPlay}
      onClose={() => {}}
    />,
  );
};
const buttons = (c: HTMLElement) => [...c.querySelectorAll("button")].map((b) => b.textContent);
const holdings = (c: HTMLElement) => c.querySelector(".holdings-list")?.textContent ?? "";

describe("the steal popup (#89, #94)", () => {
  it("§4.5 the Buyout popup shows each target's sets and bank", () => {
    const { container } = open();
    const text = holdings(container);
    expect(text).toContain("Player 2");
    expect(text).toContain("Hayti FULL"); // complete: Buyout can't take from it
    expect(text).toContain("Fayetteville St, Lawson St, Alston Ave, Carolina Theatre");
    expect(text).toContain("Duke 1/3: Erwin Rd");
    expect(text).toContain("Bank $4");
    expect(text).toContain("Player 3");
    expect(text).toContain("Transit 2/4");
    expect(container.querySelector(".holdings-list .is-full")?.textContent).toContain("Hayti");
  });

  it("the player step says how much each player has", () => {
    const { container } = open();
    expect(buttons(container)).toContain("Player 2 · 2 sets · $4 bank");
    expect(buttons(container)).toContain("Player 3 · 1 set · $0 bank");
  });

  it("choosing a player narrows the popup to that player", () => {
    const { container, getByText } = open();
    fireEvent.click(getByText("Player 3 · 1 set · $0 bank"));
    const text = holdings(container);
    expect(text).toContain("Player 3");
    expect(text).not.toContain("Player 2");
    expect(text).not.toContain("Hayti");
  });

  it("§4.5 the take step names whose set each card is in", () => {
    const { container, getByText } = open();
    fireEvent.click(getByText("Player 3 · 1 set · $0 bank"));
    expect(buttons(container).filter((b) => b?.includes("—"))).toEqual([
      "Durham Station · Transit · $2 — Player 3's Transit (2/4)",
      "GoDurham · Transit · $2 — Player 3's Transit (2/4)",
    ]);
  });

  it("§4.5 a complete set is never offered: with one takeable card left, Player 2 is played straight away", () => {
    const onPlay = vi.fn();
    const { getByText } = open(onPlay);
    fireEvent.click(getByText("Player 2 · 2 sets · $4 bank"));
    expect(onPlay).toHaveBeenCalledWith({
      type: "playAction",
      player: "p1",
      card: "buyout:1:1",
      target: "p2",
      take: "erwin-rd:1:1", // the Duke property, not anything from the complete Hayti
    });
  });

  it("finishing the choices plays the move for the card picked", () => {
    const onPlay = vi.fn();
    const { getByText } = open(onPlay);
    fireEvent.click(getByText("Player 3 · 1 set · $0 bank"));
    fireEvent.click(getByText(/Durham Station · Transit · \$2 — Player 3's Transit \(2\/4\)/));
    expect(onPlay).toHaveBeenCalledWith({
      type: "playAction",
      player: "p1",
      card: "buyout:1:1",
      target: "p3",
      take: "durham-station:1:1",
    });
  });
});
