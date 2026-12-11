// @vitest-environment jsdom

import type { LobbyView } from "@bull-city-blocks/room";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Table } from "./Table";
import { setOf, stubBrowser, table } from "./test-dom";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

const lobby: LobbyView = {
  seats: ["p1", "p2", "p3"].map((player, seat) => ({ seat, name: `Player ${seat + 1}`, player })),
  host: 0,
  ruleset: "base",
  overrides: {},
  clock: false,
  started: true,
};

/** p1's table; `theirs` puts a set in front of p2, `turn` is whose move it is. */
function stage(opts: { theirs: boolean; mine: boolean }) {
  const { view, moves } = table(({ me, p2, take }) => {
    me.hand = take(["swap-meet:1:1"]);
    if (opts.theirs) p2.tableau = [setOf("duke", take(["erwin-rd:1:1"]))];
  });
  return {
    status: "open",
    seat: 0,
    token: "t",
    host: true,
    lobby,
    game: {
      type: "state",
      view,
      legal: opts.mine ? moves : [],
      entries: [],
      awaiting: { seat: opts.mine ? 0 : 1, kind: "play" },
      clockSeconds: null,
    },
    log: [],
    recap: [],
    cards: {},
    over: null,
    error: null,
  } as never;
}

const ui = (state: unknown) => (
  <Table state={state as never} send={() => {}} room="R" link="" changes={[]} />
);
const status = (c: HTMLElement) => c.querySelector<HTMLElement>('[role="status"].sr-only');

describe("the live region announces what changed (#248)", () => {
  it("YourRow announces turn change once", async () => {
    const mine = stage({ theirs: false, mine: true });
    const { container, rerender } = render(ui(mine));
    // the turn is said in the live region; the pill on the plate is not a second announcement
    expect(status(container)?.textContent).toBe("Your turn");
    expect(container.querySelector(".turn-pill")?.getAttribute("aria-live")).toBeNull();
    expect(container.querySelector(".turn-pill")?.closest("[aria-live]")).toBeNull();
    // the same turn shown again (a new state object, nothing changed) says nothing new
    const seen: string[] = [];
    const watch = new MutationObserver(() => seen.push(status(container)?.textContent ?? ""));
    const region = status(container) as HTMLElement;
    watch.observe(region, { childList: true, characterData: true, subtree: true });
    rerender(ui({ ...(mine as object) }));
    await Promise.resolve();
    watch.disconnect();
    expect(seen).toEqual([]);
    expect(container.querySelectorAll('[role="status"].sr-only')).toHaveLength(1);
  });

  it("Table live region stays quiet on opponent set change", async () => {
    const before = stage({ theirs: false, mine: true });
    const { container, rerender } = render(ui(before));
    const region = status(container) as HTMLElement;
    expect(region.textContent).toBe("Your turn");
    const seen: string[] = [];
    const watch = new MutationObserver(() => seen.push(region.textContent ?? ""));
    watch.observe(region, { childList: true, characterData: true, subtree: true });
    // an opponent's set changes while it is still my move: the region keeps its text, not a repeat
    rerender(ui(stage({ theirs: true, mine: true })));
    await Promise.resolve();
    watch.disconnect();
    expect(seen).toEqual([]);
    expect(status(container)).toBe(region);
    expect(container.querySelector(".turn-pill")?.textContent).toBe("Your turn");
  });
});
