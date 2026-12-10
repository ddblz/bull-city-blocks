// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initialState } from "./lobby-state";
import { Table } from "./Table";
import { stubBrowser, table } from "./test-dom";
import type { HistoryEntry, StateMessage } from "./types";
import { savedSpeed } from "./usePlayback";

beforeEach(() => {
  stubBrowser(false);
  vi.useFakeTimers();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const lobby = {
  seats: [0, 1, 2].map((seat) => ({
    seat,
    name: ["Ana", "Ben", "Cy"][seat] ?? "",
    player: `p${seat + 1}`,
  })),
  host: 0,
  ruleset: "base",
  overrides: {},
  clock: false,
  started: true,
};
const by = (seat: number, event: HistoryEntry["event"], seq: number): HistoryEntry => ({
  seq,
  turn: 1,
  round: 1,
  seat,
  event,
});
const message = (bank: string[], entries: HistoryEntry[]): StateMessage => {
  const { view, moves } = table(({ p2, take }) => {
    p2.bank = take(bank);
  });
  return {
    type: "state",
    view,
    legal: moves,
    entries,
    awaiting: { seat: 0, kind: "play" },
    clockSeconds: null,
  };
};
const show = (game: StateMessage) =>
  createElement(Table, {
    state: { ...initialState, seat: 0, lobby, game, cards: {} },
    send: () => {},
    room: "ABCD",
    link: "http://x/#/room/ABCD",
    changes: [],
  });
const bankChip = (c: HTMLElement) =>
  [...c.querySelectorAll(".tray .chip-button")].find((b) => b.textContent?.includes("Bank"));
/** The speed controls sit in a popover behind the top bar's speed icon (#115). */
const openSpeed = () => fireEvent.click(screen.getByRole("button", { name: "Playback speed" }));
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const banked = (card: string, seq = 0) => by(1, { type: "banked", player: "p2", card }, seq);

describe("laying down other players' cards (#99)", () => {
  it("the played card is shown face up with its caption before the board updates", () => {
    const { container, rerender } = render(show(message([], [])));
    rerender(show(message(["cash-3:1:1"], [banked("cash-3:1:1")])));
    expect(screen.getByText("Ben banked $3")).toBeTruthy();
    expect(container.querySelector(".laydown .card-face")).toBeTruthy();
    expect(bankChip(container)).toBeUndefined();
    wait(999);
    expect(screen.queryByText("Ben banked $3")).toBeTruthy();
    expect(bankChip(container)).toBeUndefined();
    wait(1000);
    expect(container.querySelector(".laydown")).toBeNull();
    // The bank changed, and stays highlighted until the next move.
    expect(bankChip(container)?.className).toContain("is-changed");
  });

  it("a second human's play is laid down exactly like a bot's", () => {
    expect(lobby.seats.some((s) => "bot" in s)).toBe(false);
    const { container, rerender } = render(show(message([], [])));
    rerender(
      show(
        message(["cash-1:1:1"], [by(2, { type: "banked", player: "p3", card: "cash-1:1:1" }, 0)]),
      ),
    );
    expect(container.querySelector(".laydown")?.textContent).toContain("Cy banked");
  });

  it("your own plays are not laid down", () => {
    const { container, rerender } = render(show(message([], [])));
    rerender(show(message([], [by(0, { type: "banked", player: "p1", card: "cash-1:1:1" }, 0)])));
    expect(container.querySelector(".laydown")).toBeNull();
  });

  it("the speed-up button skips to the end of the turn, and no move is offered while it plays", () => {
    const { container, rerender } = render(show(message([], [])));
    openSpeed();
    const skip = screen.getByRole("button", { name: "Speed up" }) as HTMLButtonElement;
    expect(skip.disabled).toBe(true);
    rerender(show(message(["cash-3:1:1"], [banked("cash-3:1:1")])));
    expect(skip.disabled).toBe(false);
    expect(container.querySelector(".hand button")).toBeNull();
    fireEvent.click(skip);
    expect(container.querySelector(".laydown")).toBeNull();
    expect(bankChip(container)).toBeTruthy();
    expect(skip.disabled).toBe(true);
  });

  it("Fast shows no delays and stays on until it is turned off", () => {
    const { container, rerender, unmount } = render(show(message([], [])));
    openSpeed();
    fireEvent.change(screen.getByLabelText("Speed"), { target: { value: "fast" } });
    rerender(show(message(["cash-3:1:1"], [banked("cash-3:1:1")])));
    expect(container.querySelector(".laydown")).toBeNull();
    expect(bankChip(container)).toBeTruthy();
    // Still on after a reload.
    unmount();
    const again = render(show(message([], [])));
    openSpeed();
    expect((screen.getByLabelText("Speed") as HTMLSelectElement).value).toBe("fast");
    fireEvent.change(screen.getByLabelText("Speed"), { target: { value: "normal" } });
    again.rerender(show(message(["cash-1:1:1"], [banked("cash-1:1:1")])));
    expect(again.container.querySelector(".laydown")).toBeTruthy();
  });

  it("works without browser storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(savedSpeed()).toBe("normal");
    render(show(message([], [])));
    openSpeed();
    fireEvent.change(screen.getByLabelText("Speed"), { target: { value: "fast" } });
    expect((screen.getByLabelText("Speed") as HTMLSelectElement).value).toBe("fast");
    vi.restoreAllMocks();
  });
});
