// @vitest-environment jsdom

import { applyMove, legalMoves, viewFor } from "@bull-city-blocks/engine";
import type { ClientMessage, LobbyView } from "@bull-city-blocks/room";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TABLE_QUERY } from "./layout-mode";
import { Table } from "./Table";
import { setOf, stubBrowser, table } from "./test-dom";

afterEach(cleanup);
beforeEach(() => {
  stubBrowser(false);
  const stub = window.matchMedia;
  window.matchMedia = ((q: string) => ({ ...stub(q), matches: q === TABLE_QUERY })) as never;
});

function setup(opts: { phone?: boolean } = {}) {
  const {
    view,
    moves,
    state: game,
  } = table(({ me, p2, p3, take }) => {
    me.hand = take(["swap-meet:1:1"]);
    me.tableau = [
      setOf("brightleaf", take(["main-st:1:1"])),
      setOf("rtp", take(["research-triangle-park:1:1"])),
    ];
    p2.tableau = [setOf("duke", take(["erwin-rd:1:1"]))];
    p3.tableau = [setOf("transit", take(["durham-station:1:1"]))];
  });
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
  const ui = (st: unknown) => (
    <Table state={st as never} send={(m) => sent.push(m)} room="R" link="" changes={[]} />
  );
  if (opts.phone) stubBrowser(true);
  const out = render(ui(state));
  /** The server answers: apply the move for real and show p1 the new state. */
  const settle = (m: ClientMessage) => {
    if (m.type !== "intent") throw new Error("not a move");
    const next = applyMove(game, m.move as never);
    if (!next.ok) throw new Error(String(next.error));
    out.rerender(
      ui({
        ...(state as object),
        game: {
          type: "state",
          view: viewFor(next.value.state, "p1"),
          legal: legalMoves(next.value.state, "p1"),
          entries: [],
          awaiting: { seat: 0, kind: "play" },
          clockSeconds: null,
        },
      }),
    );
  };
  const q = (s: string) => out.container.querySelector(s);
  return { ...out, sent, q, view, settle };
}

/** Everything a half-finished move leaves on screen. */
const leftOpen = (c: HTMLElement) => ({
  dialog: c.querySelectorAll("dialog").length,
  prompt: c.querySelectorAll(".action-prompt").length,
  ghost: c.querySelectorAll(".drag-ghost").length,
  lit: c.querySelectorAll('[data-drop-state="valid"], [data-drop-state="hover"]').length,
});
const NONE = { dialog: 0, prompt: 0, ghost: 0, lit: 0 };

describe("a played move leaves nothing open (#149)", () => {
  it("§3 swap meet by drag clears the prompt", () => {
    const t = setup();
    const card = [
      ...t.container.querySelectorAll<HTMLButtonElement>(".card-select"),
    ][0] as HTMLElement;
    document.elementFromPoint = () => t.q('[data-drop-id="set:p2:erwin-rd:1:1"]');
    fireEvent.pointerDown(card, { pointerType: "mouse", button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(card, { pointerType: "mouse", clientX: 80, clientY: 60 });
    fireEvent.pointerUp(card, { pointerType: "mouse", clientX: 80, clientY: 60 });
    expect(t.q(".action-prompt")).not.toBeNull();
    fireEvent.click(t.q(".action-prompt button.tile__button:not([disabled])") as HTMLElement);
    expect(t.sent).toHaveLength(1);
    t.settle(t.sent[0] as ClientMessage);
    expect(leftOpen(t.container)).toEqual(NONE);
  });

  it("swap meet by Play button, answered step by step on the phone layout, closes the chooser", () => {
    const t = setup({ phone: true });
    const buttons = () => [...t.container.querySelectorAll<HTMLElement>("button:not([disabled])")];
    fireEvent.click(
      buttons().find((b) => b.textContent === "Play") ?? (t.q(".card-select") as HTMLElement),
    );
    if (!t.q("dialog") && !t.q(".action-prompt"))
      fireEvent.click(buttons().find((b) => b.textContent === "Play") as HTMLElement);
    for (let i = 0; i < 6 && (t.q("dialog") || t.q(".action-prompt")); i++) {
      const next = [
        ...t.container.querySelectorAll<HTMLElement>(
          "dialog button:not([disabled]), .action-prompt button:not([disabled])",
        ),
      ].find(
        (b) =>
          !/Start over|Show/.test(b.textContent ?? "") && !b.matches(".sheet__x, .block__head"),
      );
      fireEvent.click(next as HTMLElement);
    }
    expect(t.sent).toHaveLength(1);
    t.settle(t.sent[0] as ClientMessage);
    expect(leftOpen(t.container)).toEqual(NONE);
  });

  /** Drag the Swap Meet onto Player 2's set; the browser then sends the click that ends a press. */
  const dropAndClick = (t: ReturnType<typeof setup>) => {
    const card = t.q(".card-select") as HTMLElement;
    document.elementFromPoint = () => t.q('[data-drop-id="set:p2:erwin-rd:1:1"]');
    fireEvent.pointerDown(card, { pointerType: "mouse", button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(card, { pointerType: "mouse", clientX: 80, clientY: 60 });
    fireEvent.pointerUp(card, { pointerType: "mouse", clientX: 80, clientY: 60 });
    fireEvent.click(card);
  };

  it("the click that ends a drag does not select the card under the open prompt", () => {
    const t = setup();
    dropAndClick(t);
    expect(t.q(".action-prompt")).not.toBeNull();
    expect(t.q(".table")?.getAttribute("data-selected")).toBe("false");
    expect(leftOpen(t.container).lit).toBe(0);
  });

  it("drop prompt hides the card preview", () => {
    const t = setup();
    const card = t.q(".card-select") as HTMLElement;
    fireEvent.click(card);
    expect(t.q(".hand-held")).not.toBeNull();
    dropAndClick(t);
    expect(t.q(".action-prompt")).not.toBeNull();
    expect(t.q(".hand-held")).toBeNull();
    expect(t.q(".drag-ghost")).toBeNull();
    expect(t.q(".is-lifted")).toBeNull();
  });

  it("drop prompt is scrolled into view", () => {
    const calls: string[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      calls.push(this.className);
    };
    const t = setup();
    dropAndClick(t);
    expect(calls.some((c) => c.includes("action-prompt"))).toBe(true);
  });

  it("cancel clears the prompt", () => {
    const t = setup();
    dropAndClick(t);
    fireEvent.click(
      [...t.container.querySelectorAll(".action-prompt button")].find((b) =>
        b.matches(".sheet__x"),
      ) as HTMLElement,
    );
    expect(t.sent).toEqual([]);
    expect(leftOpen(t.container)).toEqual(NONE);
  });
});
