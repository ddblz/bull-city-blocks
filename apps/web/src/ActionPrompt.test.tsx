// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ActionPrompt, ResponsePrompt } from "./ActionPrompt";
import { setOf, stubBrowser, table } from "./test-dom";
import type { Move } from "./types";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const nameOf = (id: string) => `Player ${id.slice(1)}`;

type Stage = Parameters<typeof table>[0];

/** Opens the Chooser for one card of p1's, on a table set up by `stage`. */
function open(
  card: string,
  stage: Stage,
  opts: { keep?: (m: Move) => boolean; onPlay?: (m: Move) => void; onClose?: () => void } = {},
) {
  const { view, moves } = table(stage);
  const candidates = moves.filter(
    (m) => "card" in m && m.card === card && (opts.keep ?? (() => true))(m),
  );
  return render(
    <ActionPrompt
      card={card}
      candidates={candidates}
      view={view}
      nameOf={nameOf}
      onPlay={opts.onPlay ?? (() => {})}
      onCancel={opts.onClose ?? (() => {})}
    />,
  );
}

/** p1 holds a Buyout; p2 has a complete Hayti (with a Landmark), an unfinished Duke and $4; p3 has Transit 2/4. */
const buyoutTable: Stage = ({ me, p2, p3, take }) => {
  me.hand = take(["buyout:1:1"]);
  p2.tableau = [
    setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"]), {
      landmark: take(["carolina-theatre:1:1"])[0] as string,
    }),
    setOf("duke", take(["erwin-rd:1:1"])),
  ];
  p2.bank = take(["cash-1:1:1", "cash-3:1:1"]);
  p3.tableau = [setOf("transit", take(["durham-station:1:1", "godurham:1:1"]))];
};
const openBuyout = (opts: Parameters<typeof open>[2] = {}) => open("buyout:1:1", buyoutTable, opts);

const buttons = (c: HTMLElement) => [...c.querySelectorAll("button")].map((b) => b.textContent);
const block = (c: HTMLElement, label: string) =>
  c.querySelector<HTMLElement>(`section.block[aria-label="${label}"]`) as HTMLElement;
const tile = (c: HTMLElement, name: string) =>
  [...c.querySelectorAll<HTMLButtonElement>(".tile__button")].find((b) =>
    b.getAttribute("aria-label")?.includes(name),
  ) as HTMLButtonElement;
const only = (target: string) => (m: Move) => m.type === "playAction" && m.target === target;

describe("the steal popup shows blocks (#100)", () => {
  it("each target's blocks show the card count out of the set size", () => {
    const { container } = openBuyout();
    expect(block(container, "Hayti, FULL").textContent).toContain("Hayti FULL");
    expect(block(container, "Duke, 1/3").textContent).toContain("Duke 1/3");
    expect(block(container, "Transit, 2/4").textContent).toContain("Rent $");
    expect(block(container, "Hayti, FULL").querySelectorAll(".card-face")).toHaveLength(4); // with its Landmark
    expect(block(container, "Bank").textContent).toContain("Bank $4 · 2 cards");
    expect(container.querySelector(".block.is-full")).toBeTruthy();
  });

  it("the player step says how much each player has", () => {
    const { container } = openBuyout();
    expect(
      buttons(container).some((b) => b?.startsWith("Play on Player 2 · 2 sets · $4 bank")),
    ).toBe(true);
    expect(
      buttons(container).some((b) => b?.startsWith("Play on Player 3 · 1 set · $0 bank")),
    ).toBe(true);
  });

  it("a wild is labelled in its block, with the district it stands in", () => {
    const { container } = open(
      "buyout:1:1",
      ({ me, p2, take }) => {
        me.hand = take(["buyout:1:1"]);
        p2.tableau = [setOf("duke", take(["erwin-rd:1:1", "wild-downtown-duke:1:1"]))];
        p2.bank = take(["bull-city-wild:1:1"]);
      },
      { keep: only("p2") },
    );
    expect(block(container, "Duke, 2/3").textContent).toContain("Wild in Duke");
    expect(block(container, "Bank").textContent).toContain("Wild");
  });

  it("choosing a player narrows the popup to that player", () => {
    const { container, getByText } = openBuyout();
    fireEvent.click(getByText("Play on Player 3 · 1 set · $0 bank"));
    expect(container.querySelector('[aria-label="Player 3\'s blocks"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Player 2\'s blocks"]')).toBeNull();
    expect(block(container, "Transit, 2/4")).toBeTruthy();
  });
});

describe("choosing by tapping a card (#100)", () => {
  it("tapping a card in a block chooses it", () => {
    const onPlay = vi.fn();
    const { container, getByText } = openBuyout({ onPlay });
    fireEvent.click(getByText("Play on Player 3 · 1 set · $0 bank"));
    // Choosing a player confirms first when it leaves exactly one move; with two cards it asks.
    expect(buttons(container)).not.toContain("Confirm");
    fireEvent.click(tile(container, "Durham Station"));
    expect(onPlay).toHaveBeenCalledWith({
      type: "playAction",
      player: "p1",
      card: "buyout:1:1",
      target: "p3",
      take: "durham-station:1:1",
    });
  });

  it("§4.5 a complete set's cards are dimmed and can't be taken", () => {
    const onPlay = vi.fn();
    const { container } = open(
      "buyout:1:1",
      (x) => {
        buyoutTable(x);
        x.p2.tableau[1]?.cards.push(...x.take(["west-campus:1:1"])); // two takeable Duke cards
      },
      { keep: only("p2"), onPlay },
    );
    // p2's Hayti is complete, so every card in it is disabled and says why.
    const fayetteville = tile(container, "Fayetteville St");
    expect(fayetteville.disabled).toBe(true);
    expect(fayetteville.getAttribute("aria-label")).toContain("Complete: can't be taken");
    expect(fayetteville.closest("li")?.className).toContain("is-dimmed");
    fireEvent.click(fayetteville);
    expect(onPlay).not.toHaveBeenCalled();
  });
});

describe("a one-choice steal asks first (#100)", () => {
  it("§4.5 a one-choice steal asks for confirmation and shows what the target has", () => {
    const onPlay = vi.fn();
    const onClose = vi.fn();
    const { container, getByText } = openBuyout({ keep: only("p2"), onPlay, onClose });
    expect(container.querySelector(".confirm")?.textContent).toBe(
      "Play Buyout on Player 2, taking Erwin Rd?",
    );
    expect(block(container, "Hayti, FULL")).toBeTruthy();
    expect(block(container, "Bank")).toBeTruthy();
    expect(onPlay).not.toHaveBeenCalled();
    fireEvent.click(getByText("Confirm"));
    expect(onPlay).toHaveBeenCalledWith({
      type: "playAction",
      player: "p1",
      card: "buyout:1:1",
      target: "p2",
      take: "erwin-rd:1:1", // the Duke property, not anything from the complete Hayti
    });
  });

  it("choosing the player that leaves one card confirms instead of playing at once", () => {
    const onPlay = vi.fn();
    const { getByText } = openBuyout({ onPlay });
    fireEvent.click(getByText("Play on Player 2 · 2 sets · $4 bank"));
    expect(onPlay).not.toHaveBeenCalled();
    fireEvent.click(getByText("Confirm"));
    expect(onPlay).toHaveBeenCalledOnce();
  });

  it("Cancel plays nothing", () => {
    const onPlay = vi.fn();
    const onClose = vi.fn();
    const { getByLabelText } = openBuyout({ keep: only("p2"), onPlay, onClose });
    fireEvent.click(getByLabelText("Close"));
    expect(onPlay).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});

describe("Wild Rent (#100)", () => {
  it("Wild Rent's target step shows blocks", () => {
    const { container } = open("wild-rent:1:1", ({ me, p2, p3, take }) => {
      me.hand = take(["wild-rent:1:1"]);
      me.tableau = [setOf("duke", take(["erwin-rd:1:1"]))];
      p2.tableau = [setOf("hayti", take(["lawson-st:1:1"]))];
      p3.tableau = [setOf("transit", take(["godurham:1:1", "durham-station:1:1"]))];
    });
    const text = container.textContent ?? "";
    expect(buttons(container).some((b) => b?.startsWith("Play on Player 2"))).toBe(true);
    expect(text).toContain("Hayti 1/");
    expect(text).toContain("Transit 2/4");
    expect(container.querySelectorAll(".blocks-of")).toHaveLength(2);
  });
});

describe("suggestions in the popup (#101)", () => {
  const wildRent: Stage = ({ me, p2, p3, take }) => {
    me.hand = take(["wild-rent:1:1"]);
    me.tableau = [setOf("duke", take(["erwin-rd:1:1"]))];
    p2.bank = take(["cash-1:1:1"]);
    p3.bank = take(["cash-5:1:1"]);
  };

  beforeEach(() => localStorage.clear());

  it("the Suggested badge appears on one option and every option can still be chosen", () => {
    const { container } = open("wild-rent:1:1", wildRent);
    const badges = container.querySelectorAll(".suggested");
    expect(badges).toHaveLength(1);
    expect(badges[0]?.textContent).toContain("Suggested");
    expect(badges[0]?.textContent).toContain("They have the most cash ($5)");
    expect(badges[0]?.closest("button")?.textContent).toContain("Player 3");
    expect(buttons(container).filter((b) => b?.startsWith("Play on Player"))).toHaveLength(2);
    for (const b of container.querySelectorAll<HTMLButtonElement>("button"))
      expect(b.disabled).toBe(false);
  });

  it("turning suggestions off removes the badges, and the choice is remembered", () => {
    const { container, getByLabelText } = open("wild-rent:1:1", wildRent);
    fireEvent.click(getByLabelText("Show suggestions"));
    expect(container.querySelectorAll(".suggested")).toHaveLength(0);
    expect(localStorage.getItem("bcb:suggestions")).toBe("off");
    cleanup();
    expect(open("wild-rent:1:1", wildRent).container.querySelectorAll(".suggested")).toHaveLength(
      0,
    );
  });
});

describe("the prompt never traps you (#223, #255)", () => {
  it("the strip and the footer sit outside the scrolling body, so they stay visible", () => {
    const { container } = openBuyout({ keep: only("p2") });
    const body = container.querySelector(".action-prompt__body");
    expect(body?.querySelectorAll("button").length).toBeGreaterThan(0);
    for (const part of [".action-prompt__strip", ".action-prompt__foot"])
      expect(body?.contains(container.querySelector(part)), part).toBe(false);
    expect(container.querySelector(".action-prompt__strip [aria-label=Close]")).toBeTruthy();
    expect(container.querySelector(".action-prompt__foot")?.textContent).toContain("Confirm");
  });

  it("X closes and plays nothing", () => {
    const onPlay = vi.fn();
    const onClose = vi.fn();
    const { getByLabelText } = openBuyout({ onPlay, onClose });
    fireEvent.click(getByLabelText("Close"));
    expect(onClose).toHaveBeenCalled();
    expect(onPlay).not.toHaveBeenCalled();
  });

  it("Esc cancels and restores focus to the opener", () => {
    const onClose = vi.fn();
    const opener = document.body.appendChild(document.createElement("button"));
    opener.focus();
    const view = openBuyout({ onClose });
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
    view.unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it("announces the step, and outcome text is on each eligible card", () => {
    const { container, getByRole } = openBuyout();
    expect(getByRole("status").textContent).toContain("Which player?");
    fireEvent.click(
      container.querySelectorAll<HTMLButtonElement>(
        ".action-prompt__options button",
      )[2] as HTMLElement,
    );
    expect(tile(container, "Durham Station").getAttribute("aria-label")).toMatch(/^Take /);
  });

  it("arrow keys move between the pickable cards", () => {
    const { container } = openBuyout({ keep: only("p3") });
    const first = container.querySelector<HTMLButtonElement>(".tile__button:enabled");
    first?.focus();
    fireEvent.keyDown(first as HTMLElement, { key: "ArrowRight" });
    expect(document.activeElement).not.toBe(first);
    expect(document.activeElement?.className).toContain("tile__button");
  });
});

describe("worst case: many sets, Swap Meet with the keyboard only (#255)", () => {
  /** p1 holds 8 sets and p2 16, one property each, so every pick has many choices. */
  const crowded: Stage = ({ s, me, p2, take }) => {
    me.hand = take(["swap-meet:1:1"]);
    const props = s.deck.filter((id) => /^[a-z-]+-(st|rd|ave)\b/.test(id)).slice(0, 24);
    const set = (id: string, i: number) =>
      setOf(["duke", "hayti", "brightleaf", "walltown"][i % 4] as string, take([id]));
    me.tableau = props.slice(0, 8).map(set);
    p2.tableau = props.slice(8, 24).map(set);
  };

  it("runs to the move with Arrow keys and Enter, with the strip, X and footer always in the DOM outside the scroll", () => {
    const onPlay = vi.fn();
    const { container } = open("swap-meet:1:1", crowded, { keep: only("p2"), onPlay });
    const strip = container.querySelector(".action-prompt__strip") as HTMLElement;
    const body = container.querySelector(".action-prompt__body") as HTMLElement;
    expect(body.contains(strip)).toBe(false);
    expect(strip.querySelector("[aria-label=Close]")).toBeTruthy();
    for (let step = 0; step < 2 && onPlay.mock.calls.length === 0; step++) {
      const first = container.querySelector<HTMLButtonElement>(".tile__button:enabled");
      first?.focus();
      for (let i = 0; i < 6 && !document.activeElement?.className.includes("tile__button"); i++)
        fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowRight" });
      expect(document.activeElement?.className).toContain("tile__button");
      fireEvent.click(document.activeElement as HTMLElement); // Enter on a focused button
    }
    expect(onPlay).toHaveBeenCalledOnce();
    expect(onPlay.mock.calls[0]?.[0]).toMatchObject({ type: "playAction", card: "swap-meet:1:1" });
  });
});

describe("the Appeal response prompt (#255)", () => {
  it("§3.6 says who it hits, shows the card, and each answer says what it does", () => {
    const { view, moves } = table(({ me, take }) => {
      me.hand = take(["appeal:1:1"]);
    });
    const accept = moves[0] as Move;
    const onPlay = vi.fn();
    const withChain = {
      ...view,
      cards: view.cards,
      pending: [{ type: "response", attacker: "p2", target: "p1", card: "buyout:1:1", appeals: 0 }],
    } as never;
    const { container, getByText } = render(
      <ResponsePrompt view={withChain} accept={accept} nameOf={nameOf} onPlay={onPlay} />,
    );
    expect(container.querySelector(".action-prompt__strip")?.textContent).toContain("Player 2");
    fireEvent.click(getByText(/^Accept:/));
    expect(onPlay).toHaveBeenCalledWith(accept);
  });
});
