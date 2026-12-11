// @vitest-environment jsdom
import type { ClientMessage, LobbyView } from "@bull-city-blocks/room";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TABLE_QUERY } from "./layout-mode";
import { Table } from "./Table";
import { setOf, stubBrowser, table } from "./test-dom";
import { DWELL_MS, LONG_PRESS_MS, TOUCH_LIFT } from "./touch-drag";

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
  /** Re-render with the room's next state: `patch` edits a copy of the game message. */
  const update = (patch: (game: Record<string, unknown>) => Record<string, unknown>) => {
    const next = { ...(state as object), game: patch({ ...(state as { game: object }).game }) };
    out.rerender(
      <Table state={next as never} send={(m) => sent.push(m)} room="R" link="" changes={[]} />,
    );
  };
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
  return { ...out, sent, hand, drop, dragOver, release, update, moves };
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

/** Two complete sets to take, so the target is a real question. */
const takeoverTable: Stage = ({ me, p2, p3, take }) => {
  me.hand = take(["hostile-takeover:1:1"]);
  p2.tableau = [setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"]))];
  p3.tableau = [setOf("old-west-durham", take(["ninth-st:1:1", "hillsborough-rd:1:1"]))];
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
    expect(state("area:play")).toBe("valid"); // #197: the middle plays it, then asks for a target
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
    const prompt = t.container.querySelector(".action-prompt") as HTMLElement;
    expect(prompt.textContent).toContain("pick one of yours to give");
    fireEvent.click(prompt.querySelector("button.tile__button:not([disabled])") as HTMLElement);
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0]).toMatchObject({
      move: { type: "playAction", card: "swap-meet:1:1", target: "p2", take: "erwin-rd:1:1" },
    });
  });

  it("swap meet shows its step and keeps the first pick; cancel sends nothing (#151)", () => {
    const t = setup(buyoutTable);
    const b = t.dragOver("swap-meet:1:1", t.drop("set:p2:erwin-rd:1:1"));
    t.release(b);
    const prompt = t.container.querySelector(".action-prompt") as HTMLElement;
    expect(prompt.textContent).toContain("Step 2 of 2: pick one of yours to give");
    expect(prompt.querySelector(".you-take")?.textContent).toContain("Erwin Rd");
    // A pickable card's accessible name is the outcome in words; a blocked one says why.
    expect(
      prompt.querySelector("button.tile__button:not([disabled])")?.getAttribute("aria-label"),
    ).toMatch(/^Give /);
    fireEvent.click(
      [...prompt.querySelectorAll("button")].find((x) => x.matches(".sheet__x")) as HTMLElement,
    );
    expect(t.container.querySelector(".action-prompt")).toBeNull();
    expect(t.sent).toEqual([]);
  });

  it("Esc at the step clears the prompt and sends nothing (#151)", () => {
    const t = setup(buyoutTable);
    t.release(t.dragOver("swap-meet:1:1", t.drop("set:p2:erwin-rd:1:1")));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(t.container.querySelector(".action-prompt")).toBeNull();
    expect(t.sent).toEqual([]);
  });

  it("drop takeover in the middle opens the target prompt (#197)", () => {
    const t = setup(takeoverTable);
    t.release(t.dragOver("hostile-takeover:1:1", t.drop("area:play")));
    expect(t.sent).toEqual([]);
    expect(t.container.querySelector(".action-prompt")).not.toBeNull();
    fireEvent.click(
      [...t.container.querySelectorAll(".action-prompt button")].find(
        (b) => b.textContent?.startsWith("Play on Player 2") ?? false,
      ) as HTMLElement,
    );
    // Picking the player only highlights them (#245); Confirm plays.
    expect(t.sent).toEqual([]);
    fireEvent.click(
      [...t.container.querySelectorAll(".action-prompt button")].find(
        (b) => b.textContent === "Confirm",
      ) as HTMLElement,
    );
    // The same move the direct drop on that set makes.
    expect(t.sent).toEqual([
      {
        type: "intent",
        move: {
          type: "playAction",
          player: "p1",
          card: "hostile-takeover:1:1",
          target: "p2",
          district: "hayti",
        },
      },
    ]);
  });

  it("a no-target action dropped in the middle plays at once (#197)", () => {
    const t = setup(({ me, take }) => {
      me.hand = take(["walk-off-win:1:1"]);
    });
    t.release(t.dragOver("walk-off-win:1:1", t.drop("area:play")));
    expect(t.sent).toHaveLength(1);
    expect(t.container.querySelector(".action-prompt")).toBeNull();
  });

  it("cancel and Esc after a middle drop return the card and light nothing (#197)", () => {
    const t = setup(buyoutTable);
    t.release(t.dragOver("buyout:1:1", t.drop("area:play")));
    expect(t.container.querySelector(".action-prompt")).not.toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(t.container.querySelector(".action-prompt")).toBeNull();
    expect(t.sent).toEqual([]);
    expect(
      t.container.querySelector("[data-drop-state=valid], [data-drop-state=hover]"),
    ).toBeNull();
  });

  it("swap meet in the middle asks for a target, then what to give (#197)", () => {
    const t = setup((x) => {
      buyoutTable(x);
      x.p2.tableau.push(setOf("walltown", x.take(["onslow-st:1:1"])));
    });
    t.release(t.dragOver("swap-meet:1:1", t.drop("area:play")));
    const prompt = () => t.container.querySelector(".action-prompt") as HTMLElement;
    expect(prompt().textContent).toContain("Which player?");
    fireEvent.click(
      [...prompt().querySelectorAll("button")].find(
        (b) => b.textContent?.startsWith("Play on Player 2") ?? false,
      ) as HTMLElement,
    );
    expect(prompt().textContent).toContain("Step 1 of 2");
    fireEvent.click(prompt().querySelector("button.tile__button:not([disabled])") as HTMLElement);
    expect(t.sent).toEqual([]);
    expect(prompt().textContent).toContain("Step 2 of 2");
    fireEvent.click(prompt().querySelector("button.tile__button:not([disabled])") as HTMLElement);
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0]).toMatchObject({ move: { type: "playAction", card: "swap-meet:1:1" } });
  });

  it("§4.6 dropping a rent card in the middle plays it, then asks which set (#235)", () => {
    const t = setup(({ me, take }) => {
      me.hand = take(["rent-brightleaf-american-tobacco:1:1"]);
      me.tableau = [
        setOf("brightleaf", take(["main-st:1:1"])),
        setOf("american-tobacco", take(["blackwell-st:1:1"])),
      ];
    });
    t.release(t.dragOver("rent-brightleaf-american-tobacco:1:1", t.drop("area:play")));
    expect(t.sent).toEqual([]);
    expect(t.container.querySelector(".action-prompt")).not.toBeNull();
  });

  it("§4.6 a rent drop with one legal set plays at once (#235)", () => {
    const t = setup(({ me, take }) => {
      me.hand = take(["rent-brightleaf-american-tobacco:1:1"]);
      me.tableau = [setOf("brightleaf", take(["main-st:1:1"]))];
    });
    t.release(t.dragOver("rent-brightleaf-american-tobacco:1:1", t.drop("area:play")));
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0]).toMatchObject({ move: { type: "playRent", district: "brightleaf" } });
    expect(t.container.querySelector(".action-prompt")).toBeNull();
  });

  it("a rent drop with no legal set says why and sends nothing (#235)", () => {
    const t = setup(({ me, take }) => {
      me.hand = take(["rent-brightleaf-american-tobacco:1:1"]);
    });
    t.release(t.dragOver("rent-brightleaf-american-tobacco:1:1", t.drop("area:play")));
    expect(t.sent).toEqual([]);
    expect(t.container.querySelector(".drop-notice")?.textContent).toMatch(/Brightleaf/);
  });

  it("a drop in the Draw phase says to draw first (#235)", () => {
    const t = setup(({ me, take }) => {
      me.hand = take(["rent-brightleaf-american-tobacco:1:1"]);
    });
    t.update((g) => ({
      ...g,
      awaiting: { seat: 0, kind: "draw" },
      legal: [{ type: "draw", player: "p1" }],
    }));
    t.release(t.dragOver("rent-brightleaf-american-tobacco:1:1", t.drop("area:play")));
    expect(t.sent).toEqual([]);
    expect(t.container.querySelector(".drop-notice")?.textContent).toBe("Draw first");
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

describe("touch dragging (#121)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const touch = (x: number, y: number, id = 1) => ({
    pointerType: "touch",
    pointerId: id,
    isPrimary: id === 1,
    clientX: x,
    clientY: y,
  });
  const at = (el: HTMLElement, left: number, top: number, w = 100, h = 100) => {
    el.getBoundingClientRect = () =>
      ({ left, top, right: left + w, bottom: top + h, width: w, height: h }) as DOMRect;
  };
  /** A finger down on a card, held for the long press. */
  const hold = (t: ReturnType<typeof setup>, card: string) => {
    const b = t.hand(card);
    fireEvent.pointerDown(b, touch(500, 700));
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    return b;
  };

  it("a long press starts a drag, with the card above the fingertip", () => {
    const t = setup(buyoutTable);
    hold(t, "buyout:1:1");
    const ghost = t.container.querySelector(".drag-ghost") as HTMLElement;
    expect(ghost.style.top).toBe(`${700 - TOUCH_LIFT}px`);
    expect(ghost.style.left).toBe("500px");
  });

  it("scrolling the hand by touch does not start a drag", () => {
    const t = setup(buyoutTable);
    const b = t.hand("buyout:1:1");
    fireEvent.pointerDown(b, touch(500, 700));
    fireEvent.pointerMove(b, touch(560, 700)); // a swipe before the long press
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS * 2);
    });
    expect(t.container.querySelector(".drag-ghost")).toBeNull();
    fireEvent.pointerUp(b, touch(560, 700));
    expect(t.sent).toEqual([]);
  });

  it("a release before the dwell time does not commit; after it, it does", () => {
    const t = setup(buyoutTable);
    const zone = t.drop("set:p2:erwin-rd:1:1");
    // The card's centre (finger y - 56) is in the zone; the finger is below it.
    at(zone, 450, 600 - TOUCH_LIFT, 100, 100);
    const b = hold(t, "buyout:1:1");
    fireEvent.pointerMove(b, touch(500, 700));
    act(() => {
      vi.advanceTimersByTime(DWELL_MS - 1);
    });
    fireEvent.pointerUp(b, touch(500, 700));
    expect(t.sent).toEqual([]);

    const b2 = hold(t, "buyout:1:1");
    fireEvent.pointerMove(b2, touch(500, 700));
    act(() => {
      vi.advanceTimersByTime(DWELL_MS);
    });
    fireEvent.pointerUp(b2, touch(500, 700));
    expect(t.sent).toHaveLength(1);
  });

  it("a long-press rent drag in the middle opens the prompt (#235)", () => {
    const t = setup(({ me, take }) => {
      me.hand = take(["rent-brightleaf-american-tobacco:1:1"]);
      me.tableau = [
        setOf("brightleaf", take(["main-st:1:1"])),
        setOf("american-tobacco", take(["blackwell-st:1:1"])),
      ];
    });
    at(t.drop("area:play"), 450, 600 - TOUCH_LIFT, 100, 100);
    const b = hold(t, "rent-brightleaf-american-tobacco:1:1");
    fireEvent.pointerMove(b, touch(500, 700));
    act(() => {
      vi.advanceTimersByTime(DWELL_MS);
    });
    fireEvent.pointerUp(b, touch(500, 700));
    expect(t.sent).toEqual([]);
    expect(t.container.querySelector(".action-prompt")).not.toBeNull();
  });

  it("the hit test uses the card's centre, not the fingertip", () => {
    const t = setup(buyoutTable);
    const zone = t.drop("set:p2:erwin-rd:1:1");
    at(zone, 450, 400, 100, 100); // the fingertip at y 700 is far below; the card is at 644
    at(t.drop("set:p3:durham-station:1:1"), 450, 700, 100, 100); // under the fingertip
    const b = hold(t, "buyout:1:1");
    fireEvent.pointerMove(b, touch(500, 480 + TOUCH_LIFT));
    expect(zone.getAttribute("data-drop-state")).toBe("hover");
    expect(t.drop("set:p3:durham-station:1:1").getAttribute("data-drop-state")).toBe("valid");
  });

  /** A touchmove on the page, and whether a listener cancelled it. */
  const touchMove = () => {
    const e = new Event("touchmove", { cancelable: true, bubbles: true });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  };

  it("touch drag blocks page scroll once lifted", () => {
    const t = setup(buyoutTable);
    const b = t.hand("buyout:1:1");
    fireEvent.pointerDown(b, touch(500, 700));
    // the listener is there from the first touch, before the long press (WebKit needs that)
    expect(touchMove()).toBe(false); // not lifted yet: the page may still scroll
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    expect(touchMove()).toBe(true);
    fireEvent.pointerUp(b, touch(500, 700));
    expect(touchMove()).toBe(false); // released: scrolling is free again
  });

  it("swipe before the long press does not drag", () => {
    const t = setup(buyoutTable);
    const b = t.hand("buyout:1:1");
    fireEvent.pointerDown(b, touch(500, 700));
    fireEvent.pointerMove(b, touch(500, 640));
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    expect(t.container.querySelector(".drag-ghost")).toBeNull();
    expect(touchMove()).toBe(false);
  });

  it("a second finger is ignored", () => {
    const t = setup(buyoutTable);
    const b = hold(t, "buyout:1:1");
    fireEvent.pointerDown(t.hand("swap-meet:1:1"), touch(200, 700, 2));
    fireEvent.pointerUp(t.hand("swap-meet:1:1"), touch(200, 700, 2));
    expect(t.container.querySelector(".drag-ghost")).not.toBeNull();
    fireEvent.pointerCancel(b, touch(500, 700));
    expect(t.container.querySelector(".drag-ghost")).toBeNull();
  });
});

describe("keyboard play (#121)", () => {
  const live = (t: ReturnType<typeof setup>) =>
    (t.container.querySelector("[role=status]") as HTMLElement).textContent;
  const key = (k: string) => fireEvent.keyDown(window, { key: k });

  it("select a card, arrow to a target, Enter commits, and the live region says so", () => {
    const t = setup(buyoutTable);
    const b = t.hand("buyout:1:1");
    fireEvent.click(b);
    fireEvent.keyDown(b, { key: "Enter" }); // a card with two outcomes opens the menu first
    fireEvent.click(t.container.querySelector("[role=menuitem]:last-child") as HTMLElement);
    expect(live(t)).toMatch(/Buyout: choose a target/);
    const lit = [...t.container.querySelectorAll("[data-drop-state=hover]")];
    expect(lit).toHaveLength(1);
    expect(lit[0]?.getAttribute("aria-label")).toMatch(/then choose a target/); // the middle, first
    key("ArrowRight");
    expect(live(t)).toMatch(/set: PLAY/);
    key("Enter");
    expect(t.sent).toHaveLength(1);
    expect(live(t)).toMatch(/^Played Buyout on /);
  });

  it("Esc cancels without playing", () => {
    const t = setup(buyoutTable);
    const b = t.hand("buyout:1:1");
    fireEvent.click(b);
    fireEvent.keyDown(b, { key: "Enter" });
    fireEvent.click(t.container.querySelector("[role=menuitem]:last-child") as HTMLElement);
    key("Escape");
    expect(t.sent).toEqual([]);
    expect(live(t)).toBe("Cancelled");
    expect(t.container.querySelector("[data-drop-state=hover]")).toBeNull();
  });

  it("every lit zone has an accessible name that includes its outcome", () => {
    const t = setup(buyoutTable);
    fireEvent.click(t.hand("buyout:1:1"));
    for (const z of t.container.querySelectorAll("[data-drop-state=valid]"))
      expect(z.getAttribute("aria-label")).toMatch(
        /: (PLAY · |BANK · |Play .*: then choose a target)/,
      );
  });
});

describe("highlights never outlive what they point at (#194)", () => {
  const lit = (t: ReturnType<typeof setup>) =>
    t.container.querySelector("[data-drop-state=valid], [data-drop-state=hover]");
  const notMine = (g: Record<string, unknown>) => ({
    ...g,
    legal: [],
    awaiting: { seat: 1, kind: "play" },
  });

  it("a drag is dropped when the turn passes, and does not come back with the turn", () => {
    const t = setup(buyoutTable);
    t.dragOver("buyout:1:1", t.drop("set:p2:erwin-rd:1:1"));
    t.update(notMine);
    expect(t.container.querySelector(".drag-ghost")).toBeNull();
    expect(lit(t)).toBeNull();
    t.update((g) => ({ ...g, legal: t.moves, awaiting: { seat: 0, kind: "play" } }));
    expect(t.container.querySelector(".drag-ghost")).toBeNull();
    expect(lit(t)).toBeNull();
    expect(t.container.querySelector("[data-dragging]")).toBeNull();
  });

  it("a drag ends when the window loses focus", () => {
    const t = setup(buyoutTable);
    t.dragOver("buyout:1:1", t.drop("set:p2:erwin-rd:1:1"));
    expect(lit(t)).not.toBeNull();
    fireEvent.blur(window);
    expect(t.container.querySelector(".drag-ghost")).toBeNull();
    expect(lit(t)).toBeNull();
  });

  it("a drag ends when the release never reaches the card", () => {
    const t = setup(buyoutTable);
    t.dragOver("buyout:1:1", t.drop("set:p2:erwin-rd:1:1"));
    fireEvent.pointerUp(document.body, { pointerType: "mouse", clientX: 80, clientY: 60 });
    expect(t.container.querySelector(".drag-ghost")).toBeNull();
    expect(lit(t)).toBeNull();
    // ...and the next press is not refused.
    t.dragOver("buyout:1:1", t.drop("set:p2:erwin-rd:1:1"));
    expect(lit(t)).not.toBeNull();
  });

  it("a drag ends when its card leaves the hand", () => {
    const t = setup(buyoutTable);
    t.dragOver("buyout:1:1", t.drop("set:p2:erwin-rd:1:1"));
    t.update((g) => {
      const view = g.view as { players: { id: string; hand?: string[] }[] };
      return {
        ...g,
        view: {
          ...view,
          players: view.players.map((p) =>
            p.id === "p1" ? { ...p, hand: (p.hand ?? []).filter((c) => c !== "buyout:1:1") } : p,
          ),
        },
      };
    });
    expect(t.container.querySelector(".drag-ghost")).toBeNull();
    expect(lit(t)).toBeNull();
  });

  it("a keyboard aim does not outlive the turn", () => {
    const t = setup(buyoutTable);
    fireEvent.click(t.hand("buyout:1:1"));
    fireEvent.keyDown(t.hand("buyout:1:1"), { key: "Enter" });
    fireEvent.click(t.container.querySelector("[role=menuitem]:last-child") as HTMLElement);
    expect(lit(t)).not.toBeNull();
    t.update(notMine);
    expect(lit(t)).toBeNull();
    t.update((g) => ({ ...g, legal: t.moves, awaiting: { seat: 0, kind: "play" } }));
    expect(lit(t)).toBeNull();
  });

  it("no card is selected or lit when a prompt opens for you", () => {
    const t = setup(buyoutTable);
    fireEvent.click(t.hand("buyout:1:1"));
    expect(lit(t)).not.toBeNull();
    t.update((g) => ({ ...g, awaiting: { seat: 0, kind: "respond" } }));
    expect(t.hand("buyout:1:1").getAttribute("aria-pressed")).toBe("false");
    expect(lit(t)).toBeNull();
  });

  it("no card is selected or lit when it is not your turn", () => {
    const t = setup(buyoutTable);
    fireEvent.click(t.hand("buyout:1:1"));
    t.update(notMine);
    expect(t.hand("buyout:1:1").getAttribute("aria-pressed")).toBe("false");
    expect(t.container.querySelector(".is-selected, .is-lifted")).toBeNull();
    expect(lit(t)).toBeNull();
  });

  it("a target prompt closes when the turn passes (#197)", () => {
    const t = setup(buyoutTable);
    t.release(t.dragOver("buyout:1:1", t.drop("area:play")));
    expect(t.container.querySelector(".action-prompt")).not.toBeNull();
    t.update(notMine);
    expect(t.container.querySelector(".action-prompt")).toBeNull();
  });
});
