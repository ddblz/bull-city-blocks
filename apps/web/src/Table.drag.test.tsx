// @vitest-environment jsdom
import type { ClientMessage, LobbyView } from "@bull-city-blocks/room";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LAPTOP_QUERY } from "./layout-mode";
import { Table } from "./Table";
import { setOf, stubBrowser, table } from "./test-dom";

afterEach(cleanup);
beforeEach(() => {
  stubBrowser(false);
  // A laptop, so the table is laid out with seats and drop targets.
  const stub = window.matchMedia;
  window.matchMedia = ((q: string) => ({ ...stub(q), matches: q === LAPTOP_QUERY })) as never;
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

const buyoutTable: Stage = ({ me, p2, p3, take }) => {
  me.hand = take(["buyout:1:1", "swap-meet:1:1"]);
  me.tableau = [
    setOf("brightleaf", take(["main-st:1:1"])),
    setOf("rtp", take(["research-triangle-park:1:1"])),
  ];
  p2.tableau = [
    setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"])),
    setOf("duke", take(["erwin-rd:1:1"])),
  ];
  p3.tableau = [setOf("transit", take(["durham-station:1:1"]))];
};

describe("dragging a card (#119)", () => {
  it("dragging lights only legal targets", () => {
    const t = setup(buyoutTable);
    t.dragOver("buyout:1:1", null);
    const state = (id: string) => t.drop(id).getAttribute("data-drop-state");
    expect(state("set:p2:erwin-rd:1:1")).toBe("valid");
    expect(state("set:p3:durham-station:1:1")).toBe("valid");
    expect(state("set:p2:fayetteville-st:1:1")).toBe("idle"); // complete: not a target
    expect(state("player:p2")).toBe("idle");
    expect(state("area:play")).toBe("idle");
    expect(t.container.querySelector(".ghost, .drag-ghost")).not.toBeNull();
  });

  it("dropping a Buyout on an incomplete set plays it", () => {
    const t = setup(buyoutTable);
    const b = t.dragOver("buyout:1:1", t.drop("set:p2:erwin-rd:1:1"));
    t.release(b);
    expect(t.sent).toEqual([
      {
        type: "intent",
        move: {
          type: "playAction",
          player: "p1",
          card: "buyout:1:1",
          target: "p2",
          take: "erwin-rd:1:1",
        },
      },
    ]);
  });

  it("a swap meet drop asks for the card to give", () => {
    const t = setup(buyoutTable);
    const b = t.dragOver("swap-meet:1:1", t.drop("set:p2:erwin-rd:1:1"));
    t.release(b);
    expect(t.sent).toEqual([]);
    const prompt = t.container.querySelector(".drop-prompt") as HTMLElement;
    expect(prompt.textContent).toContain("Give which of yours?");
    fireEvent.click(prompt.querySelector("button.tile__button:not([disabled])") as HTMLElement);
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0]).toMatchObject({
      move: { type: "playAction", card: "swap-meet:1:1", target: "p2", take: "erwin-rd:1:1" },
    });
  });

  it("releasing on felt cancels and sends nothing", () => {
    const t = setup(buyoutTable);
    const b = t.dragOver("buyout:1:1", t.container.querySelector(".table"));
    t.release(b);
    expect(t.sent).toEqual([]);
    expect(t.container.querySelector(".drag-ghost")).toBeNull();
  });

  it("Esc cancels the drag", () => {
    const t = setup(buyoutTable);
    const b = t.dragOver("buyout:1:1", t.drop("set:p2:erwin-rd:1:1"));
    fireEvent.keyDown(window, { key: "Escape" });
    t.release(b);
    expect(t.sent).toEqual([]);
    expect(t.container.querySelector(".drag-ghost")).toBeNull();
  });

  it("a click without moving still selects the card", () => {
    const t = setup(buyoutTable);
    const b = t.hand("buyout:1:1");
    fireEvent.pointerDown(b, { pointerType: "mouse", button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(b, { pointerType: "mouse", clientX: 12, clientY: 11 });
    fireEvent.pointerUp(b, { pointerType: "mouse", clientX: 12, clientY: 11 });
    fireEvent.click(b);
    expect(b.getAttribute("aria-pressed")).toBe("true");
    // ...and the targets are lit, so tapping one plays it.
    fireEvent.click(t.drop("set:p2:erwin-rd:1:1"));
    expect(t.sent).toHaveLength(1);
  });

  it("a drag does not select the card when it ends", () => {
    const t = setup(buyoutTable);
    const b = t.dragOver("buyout:1:1", null);
    t.release(b);
    fireEvent.click(b);
    expect(t.hand("buyout:1:1").getAttribute("aria-pressed")).toBe("false");
  });
});
