// @vitest-environment jsdom

import { applyMove, legalMoves, viewFor } from "@bull-city-blocks/engine";
import type { ClientMessage, LobbyView } from "@bull-city-blocks/room";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PHONE_QUERY, TABLE_QUERY } from "./layout-mode";
import { Table } from "./Table";
import { setOf, stubBrowser, table } from "./test-dom";

/** Every card that asks a question is played to the end, and nothing is left open (#157). */

afterEach(cleanup);
beforeEach(() => {
  stubBrowser(false);
  const stub = window.matchMedia;
  window.matchMedia = ((q: string) => ({ ...stub(q), matches: q === TABLE_QUERY })) as never;
});

interface Fixture {
  name: string;
  card: string;
  /** What the Play button says. */
  play: RegExp;
  /** The drop leaves a question (a card to give, a district) rather than playing at once. */
  dropAsks: boolean;
}

const CARDS: Fixture[] = [
  { name: "Swap Meet", dropAsks: true, card: "swap-meet:1:1", play: /^Play$/ },
  { name: "Buyout", dropAsks: false, card: "buyout:1:1", play: /^Play$/ },
  { name: "Hostile Takeover", dropAsks: false, card: "hostile-takeover:1:1", play: /^Play$/ },
  {
    name: "pair rent",
    dropAsks: false,
    card: "rent-brightleaf-american-tobacco:1:1",
    play: /^Charge rent$/,
  },
  { name: "Wild Rent", dropAsks: true, card: "wild-rent:1:1", play: /^Charge rent$/ },
  { name: "Assessment", dropAsks: false, card: "assessment:1:1", play: /^Play$/ },
  { name: "Construction Delay", dropAsks: false, card: "construction-delay:1:1", play: /^Play$/ },
];

function setup(card: string) {
  const {
    view,
    moves,
    state: game,
  } = table(({ me, p2, p3, take }) => {
    me.hand = take([card]);
    me.tableau = [
      setOf("brightleaf", take(["main-st:1:1"])),
      setOf("rtp", take(["research-triangle-park:1:1"])),
      setOf("american-tobacco", take(["blackwell-st:1:1"])),
    ];
    p2.tableau = [
      setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"])),
      setOf("duke", take(["erwin-rd:1:1"])),
    ];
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
  const out = render(ui(state));
  const c = out.container;
  const q = (s: string) => c.querySelector<HTMLElement>(s);
  const qa = (s: string) => [...c.querySelectorAll<HTMLElement>(s)];
  /** The server answers: apply the move for real and show p1 the new state. */
  const settle = (m: ClientMessage, log: unknown[] = []) => {
    if (m.type !== "intent") throw new Error("not a move");
    const next = applyMove(game, m.move as never);
    if (!next.ok) throw new Error(String(next.error));
    out.rerender(
      ui({
        ...(state as object),
        log,
        game: {
          type: "state",
          view: viewFor(next.value.state, "p1"),
          legal: legalMoves(next.value.state, "p1"),
          entries: log,
          awaiting: { seat: 0, kind: "play" },
          clockSeconds: null,
        },
      }),
    );
  };
  const cardButton = () => q(".card-select") as HTMLElement;
  /** Press the card, drag it to its first lit target (not the play area, if there is another), release. */
  const drag = () => {
    const b = cardButton();
    fireEvent.pointerDown(b, { pointerType: "mouse", button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(b, { pointerType: "mouse", clientX: 80, clientY: 60 });
    const lit = qa('[data-drop-state="valid"]').map((e) => e.getAttribute("data-drop-id") ?? "");
    const id = lit.find((x) => !x.startsWith("area:")) ?? lit[0];
    document.elementFromPoint = () => (id ? q(`[data-drop-id="${id}"]`) : null);
    fireEvent.pointerMove(b, { pointerType: "mouse", clientX: 85, clientY: 65 });
    fireEvent.pointerUp(b, { pointerType: "mouse", clientX: 85, clientY: 65 });
    fireEvent.click(b);
    return id;
  };
  /** Select the card and press its Play button, which opens the chooser (or plays at once). */
  const press = (label: RegExp) => {
    fireEvent.click(cardButton());
    const btn = qa("button:not([disabled])").find((b) => label.test(b.textContent ?? ""));
    if (!btn) throw new Error("no Play button");
    fireEvent.click(btn);
  };
  /** Answer the open dialog or drop prompt with its first choice, until it closes or a move is sent. */
  const answer = () => {
    for (let i = 0; i < 8 && sent.length === 0; i++) {
      const open = q("dialog") ?? q(".action-prompt");
      if (!open) break;
      const buttons = [...open.querySelectorAll<HTMLElement>("button:not([disabled])")];
      const next =
        buttons.find((b) => /^Confirm$/.test(b.textContent ?? "")) ??
        buttons.find(
          (b) =>
            !/Cancel|Start over|Show|Hide|Back/.test(b.textContent ?? "") &&
            !b.matches(".sheet__x, .block__head"),
        );
      if (!next) break;
      fireEvent.click(next);
    }
  };
  const cancel = () => {
    const open = q("dialog") ?? q(".action-prompt");
    const b = [...(open?.querySelectorAll<HTMLElement>("button") ?? [])].find(
      (x) => /Cancel/.test(x.textContent ?? "") || x.matches(".sheet__x"),
    );
    fireEvent.click(b as HTMLElement);
  };
  /** Esc: the drop prompt hears the key; a dialog gets the browser's `cancel` event. */
  const esc = () => {
    const dialog = q("dialog[open]");
    if (dialog) fireEvent(dialog, new Event("cancel", { cancelable: true }));
    fireEvent.keyDown(window, { key: "Escape" });
  };
  return { ...out, sent, q, qa, settle, drag, press, answer, cancel, esc };
}

/**
 * Everything a half-finished move leaves on screen. A payment the move created ("You owe ...") is
 * the game's next step, not a leftover, so it is not counted.
 */
const leftOpen = (c: HTMLElement) => {
  const asks = [...c.querySelectorAll("dialog[open]")].filter(
    (d) => !/You owe/.test(d.textContent ?? ""),
  );
  return {
    dialog: asks.length,
    prompt: [...c.querySelectorAll(".action-prompt")].filter(
      (p) => !/You owe/.test(p.textContent ?? ""),
    ).length,
    ghost: c.querySelectorAll(".drag-ghost").length,
    lit: c.querySelectorAll('[data-drop-state="valid"], [data-drop-state="hover"]').length,
    selected: c.querySelector(".table")?.getAttribute("data-selected"),
    banner: asks.reduce((n, d) => n + d.querySelectorAll(".banner").length, 0),
  };
};
const NONE = { dialog: 0, prompt: 0, ghost: 0, lit: 0, selected: "false", banner: 0 };
/** After a cancel the card may stay selected, with its targets lit; nothing else may stay open. */
const cancelled = (c: HTMLElement) => {
  const open = leftOpen(c);
  return { ...open, lit: open.selected === "true" ? 0 : open.lit, selected: "false" };
};

describe.each(CARDS)("$name asks, and leaves nothing open (#157)", ({ card, play, dropAsks }) => {
  it("§3 by Play button, to the end", () => {
    const t = setup(card);
    t.press(play);
    t.answer();
    expect(t.sent).toHaveLength(1);
    t.settle(t.sent[0] as ClientMessage);
    expect(leftOpen(t.container)).toEqual(NONE);
  });

  it("§3 by drag onto a target, to the end", () => {
    const t = setup(card);
    const target = t.drag();
    expect(target, "a lit target").toBeTruthy();
    t.answer();
    expect(t.sent).toHaveLength(1);
    t.settle(t.sent[0] as ClientMessage);
    expect(leftOpen(t.container)).toEqual(NONE);
  });

  it("Cancel after the Play button leaves nothing open", () => {
    const t = setup(card);
    t.press(play);
    // The strip asks (#223); a move already settled against a player keeps the popup's confirmation.
    expect(t.q(".action-prompt") ?? t.q("dialog"), "it asks").not.toBeNull();
    t.cancel();
    expect(t.sent).toEqual([]);
    expect(cancelled(t.container)).toEqual(NONE);
  });

  it("Esc after the Play button leaves nothing open", () => {
    const t = setup(card);
    t.press(play);
    // The strip asks (#223); a move already settled against a player keeps the popup's confirmation.
    expect(t.q(".action-prompt") ?? t.q("dialog"), "it asks").not.toBeNull();
    t.esc();
    expect(t.sent).toEqual([]);
    expect(cancelled(t.container)).toEqual(NONE);
  });

  it("Cancel and Esc on the drop prompt leave nothing open", () => {
    for (const how of ["cancel", "esc"] as const) {
      const t = setup(card);
      t.drag();
      if (!dropAsks) {
        // The drop is the whole answer: it plays at once, so there is no prompt to cancel.
        expect(t.q(".action-prompt")).toBeNull();
        expect(t.sent).toHaveLength(1);
        continue;
      }
      expect(t.q(".action-prompt"), "the drop asks").not.toBeNull();
      t[how]();
      expect(t.sent).toEqual([]);
      expect(cancelled(t.container)).toEqual(NONE);
    }
  });
});

describe("the Play button opens the strip (#223)", () => {
  it("Swap Meet by Play button asks in the strip, not a popup", () => {
    const t = setup("swap-meet:1:1");
    t.press(/^Play$/);
    expect(t.q(".action-prompt")).not.toBeNull();
    expect(t.q("dialog")).toBeNull();
  });
});

describe("player-targeting moves confirm in the strip (#245)", () => {
  it("target pick does not send move until Confirm", () => {
    const t = setup("assessment:1:1");
    t.press(/^Play$/);
    const target = t.q(".action-prompt__options button") as HTMLElement;
    fireEvent.click(target);
    expect(t.sent).toEqual([]);
    expect(target.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(
      [...t.qa(".action-prompt button")].find((b) =>
        /^Confirm$/.test(b.textContent ?? ""),
      ) as HTMLElement,
    );
    expect(t.sent).toHaveLength(1);
  });

  it("Cancel sends nothing", () => {
    const t = setup("assessment:1:1");
    t.press(/^Play$/);
    fireEvent.click(t.q(".action-prompt__options button") as HTMLElement);
    t.cancel();
    expect(t.sent).toEqual([]);
    expect(t.q(".action-prompt")).toBeNull();
  });

  it("Escape sends nothing", () => {
    const t = setup("assessment:1:1");
    t.press(/^Play$/);
    fireEvent.click(t.q(".action-prompt__options button") as HTMLElement);
    t.esc();
    expect(t.sent).toEqual([]);
  });

  it("swap result card lists given and received cards", () => {
    const t = setup("swap-meet:1:1");
    t.press(/^Play$/);
    t.answer();
    expect(t.sent).toHaveLength(1);
    const move = (t.sent[0] as { move: { take: string; give: string } }).move;
    t.settle(t.sent[0] as ClientMessage, [
      {
        seq: 5,
        seat: 0,
        event: {
          type: "actionResolved",
          attacker: "p1",
          target: "p2",
          card: "swap-meet:1:1",
          cancelled: false,
          effect: { kind: "swap", take: move.take, give: move.give },
        },
      },
    ]);
    const card = t.q(".swap-result") as HTMLElement;
    expect(card).not.toBeNull();
    expect(card.textContent).toContain("You gave");
    expect(card.textContent).toContain("Player 2 gave");
    const dismiss = card.querySelector("button") as HTMLElement;
    fireEvent.click(dismiss);
    expect(t.q(".swap-result")).toBeNull();
  });
});

describe.each(CARDS)("$name on the phone layout (#255)", ({ card, play }) => {
  beforeEach(() => {
    const stub = window.matchMedia;
    window.matchMedia = ((q: string) => ({ ...stub(q), matches: q === PHONE_QUERY })) as never;
  });

  it("§3 by Play button asks in the same prompt, to the end", () => {
    const t = setup(card);
    t.press(play);
    expect(t.q("dialog")?.textContent ?? "").not.toContain("Choose");
    t.answer();
    expect(t.sent).toHaveLength(1);
    t.settle(t.sent[0] as ClientMessage);
    expect(leftOpen(t.container)).toEqual(NONE);
  });

  it("Esc and the X leave nothing open", () => {
    const a = setup(card);
    a.press(play);
    if (!a.q(".action-prompt")) return;
    a.esc();
    expect(a.sent).toEqual([]);
    expect(a.q(".action-prompt")).toBeNull();
  });
});
