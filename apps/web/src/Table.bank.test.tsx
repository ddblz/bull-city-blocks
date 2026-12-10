// @vitest-environment jsdom
import type { ClientMessage, LobbyView } from "@bull-city-blocks/room";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BANK_ID } from "./drop-targets";
import { TABLE_QUERY } from "./layout-mode";
import { Table } from "./Table";
import { setOf, stubBrowser, table } from "./test-dom";

afterEach(cleanup);
beforeEach(() => {
  stubBrowser(false);
  // A laptop, so the table is laid out with seats and drop targets.
  const stub = window.matchMedia;
  window.matchMedia = ((q: string) => ({ ...stub(q), matches: q === TABLE_QUERY })) as never;
});

type Stage = Parameters<typeof table>[0];

function setup(stage: Stage) {
  const { view, moves } = table(stage);
  const lobby: LobbyView = {
    seats: ["p1", "p2", "p3"].map((player, seat) => ({ seat, name: `Player ${seat + 1}`, player })),
    host: 0,
    ruleset: "base",
    overrides: {},
    clock: false,
    started: true,
  };
  const sent: ClientMessage[] = [];
  const state = {
    status: "open",
    seat: 0,
    token: "t",
    host: true,
    lobby,
    game: {
      type: "state",
      view,
      legal: moves,
      entries: [],
      awaiting: { seat: 0, kind: "play" },
      clockSeconds: null,
    },
    log: [],
    recap: [],
    cards: {},
    over: null,
    error: null,
  } as never;
  const out = render(
    <Table state={state} send={(m) => sent.push(m)} room="R" link="" changes={[]} />,
  );
  const hand = (card: string) =>
    [...out.container.querySelectorAll<HTMLButtonElement>(".card-select")].find((b) =>
      b.querySelector(`[aria-label^="${view.cards[card]?.name}"]`),
    ) as HTMLButtonElement;
  const drop = (id: string) => out.container.querySelector(`[data-drop-id="${id}"]`) as HTMLElement;
  /** Press on a card and move far enough to start a drag, then over `over`. */
  const dragOver = (card: string, over: Element | null) => {
    document.elementFromPoint = () => over;
    const b = hand(card);
    fireEvent.pointerDown(b, { pointerType: "mouse", button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(b, { pointerType: "mouse", clientX: 80, clientY: 60 });
    return b;
  };
  const release = (b: Element) =>
    fireEvent.pointerUp(b, { pointerType: "mouse", clientX: 80, clientY: 60 });
  return { ...out, sent, hand, drop, dragOver, release };
}

const hands: Stage = ({ me, p2, take }) => {
  p2.tableau = [setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"]))];
  me.hand = take(["hostile-takeover:1:1", "walk-off-win:1:1", "main-st:1:1", "cash-1:1:1"]);
};

describe("play or bank (#120)", () => {
  const select = (t: ReturnType<typeof setup>, card: string) => fireEvent.click(t.hand(card));
  const lit = (t: ReturnType<typeof setup>, id: string) =>
    t.container.querySelector(`[data-drop-id="${id}"]`)?.getAttribute("data-drop-state");

  it("a card with two outcomes shows play and bank", () => {
    for (const card of ["hostile-takeover:1:1", "walk-off-win:1:1"]) {
      const t = setup(hands);
      t.dragOver(card, null);
      expect(t.container.querySelector("[data-outcome^='PLAY']")).not.toBeNull();
      expect(lit(t, BANK_ID)).toBe("valid");
      cleanup();
    }
  });

  it("a property shows no bank zone", () => {
    const t = setup(hands);
    t.dragOver("main-st:1:1", null);
    expect(lit(t, BANK_ID)).toBe("idle");
    expect(lit(t, "area:mine")).toBe("valid");
  });

  it("cash shows only the bank", () => {
    const t = setup(hands);
    t.dragOver("cash-1:1:1", null);
    expect(lit(t, BANK_ID)).toBe("valid");
    expect(lit(t, "area:play")).toBe("idle");
    expect(lit(t, "area:mine")).toBe("idle");
  });

  it("dropping on the bank sends bank", () => {
    const t = setup(hands);
    const b = t.dragOver("walk-off-win:1:1", t.drop(BANK_ID));
    t.release(b);
    expect(t.sent).toEqual([
      { type: "intent", move: { type: "bank", player: "p1", card: "walk-off-win:1:1" } },
    ]);
  });

  it("the outcome labels name the amount", () => {
    const t = setup(hands);
    t.dragOver("walk-off-win:1:1", null);
    expect(t.drop(BANK_ID).getAttribute("data-outcome")).toMatch(/^BANK · \+\$\d+, no effect$/);
    expect(t.drop("area:play").getAttribute("data-outcome")).toBe("PLAY · Draw 2 cards");
  });

  it("the buttons send the right move", () => {
    const t = setup(hands);
    select(t, "walk-off-win:1:1");
    const side = (c: string) =>
      t.container.querySelector(`.hand-held__side--${c} button`) as HTMLElement;
    expect(side("play").textContent).toBe("Play");
    expect(side("bank").textContent).toMatch(/^Bank \+\$\d+ · no effect$/);
    fireEvent.click(side("bank"));
    expect(t.sent[0]).toMatchObject({ move: { type: "bank", card: "walk-off-win:1:1" } });
  });

  it("the keyboard menu offers play and bank", () => {
    const t = setup(hands);
    select(t, "walk-off-win:1:1");
    fireEvent.keyDown(t.hand("walk-off-win:1:1"), { key: "Enter" });
    const items = [...t.container.querySelectorAll("[role=menuitem]")].map((x) => x.textContent);
    expect(items).toHaveLength(3); // ...and "Choose a target…" (#121)
    expect(items[0]).toBe("Play");
    expect(items[1]).toMatch(/^Bank \+\$\d+, no effect$/);
  });
});
