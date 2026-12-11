// @vitest-environment jsdom
import { parseContent } from "@bull-city-blocks/engine";
import type { LobbyView } from "@bull-city-blocks/room";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import durham from "../../../content/durham.json" with { type: "json" };
import base from "../../../rulesets/base.json" with { type: "json" };
import buildsWin from "../../../rulesets/builds-win.json" with { type: "json" };
import combo from "../../../rulesets/combo-win.json" with { type: "json" };
import type { ClientEvent } from "./lobby-state";

const parsed = parseContent(durham);
if (!parsed.ok) throw new Error(parsed.error);

const { connect, handle } = vi.hoisted(() => {
  const handle = {
    dispatch: (_e: unknown) => {},
    send: vi.fn(),
  };
  return {
    handle,
    connect: vi.fn((_room: string, _name: string, dispatch: (e: unknown) => void) => {
      handle.dispatch = dispatch;
      return { send: handle.send, close: vi.fn() };
    }),
  };
});
vi.mock("./connection", () => ({
  connect,
  getContent: async () => parsed.value,
  listRulesets: async () => [base, buildsWin, combo],
  savedToken: () => null,
}));

import { RoomPage } from "./RoomPage";

const lobby = (over: Partial<LobbyView> = {}): LobbyView => ({
  seats: [
    { seat: 0, name: "Ana" },
    { seat: 1, name: "Ben" },
  ],
  host: 0,
  ruleset: "combo-win",
  overrides: {},
  clock: false,
  started: false,
  ...over,
});
const push = (e: ClientEvent) => act(() => handle.dispatch(e));
async function open(asHost: boolean, l: LobbyView = lobby()) {
  render(<RoomPage room="abc123" />);
  await act(async () => {});
  push({ type: "joined", seat: asHost ? 0 : 1, token: "t", host: asHost });
  push({ type: "lobby", lobby: l });
}

beforeEach(() => {
  localStorage.clear();
  handle.send.mockClear();
});
afterEach(cleanup);

it("the host sees the rules inside the lobby, with edit controls (#233)", async () => {
  await open(true);
  expect(screen.getByText("Seats (2/10)")).toBeTruthy();
  expect(screen.getByText("Game rules")).toBeTruthy();
  expect(screen.getByRole("button", { name: /^Selected\s*Combo win/ })).toBeTruthy();
  expect(screen.getByText("Your game")).toBeTruthy();
  expect(screen.getAllByRole("spinbutton").length).toBeGreaterThan(0);
  expect(screen.queryByRole("button", { name: "Change the rules" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Classic/ }));
  expect(handle.send).toHaveBeenCalledWith({ type: "configure", ruleset: "base", overrides: {} });
});

it("a guest sees the same panel read-only (#233)", async () => {
  await open(false);
  expect(screen.getByText("Game rules")).toBeTruthy();
  expect(screen.getByText("Your game")).toBeTruthy();
  expect(screen.getByText("Selected")).toBeTruthy();
  expect(screen.queryAllByRole("spinbutton")).toEqual([]);
  expect(screen.queryAllByRole("switch")).toEqual([]);
  expect(screen.queryByRole("button", { name: /^Classic/ })).toBeNull();
  expect(screen.queryByRole("button", { name: "Start game" })).toBeNull();
  expect(screen.getByText(/Waiting for the host/)).toBeTruthy();
});

it("the preset and summary follow the room as the lobby changes (#233)", async () => {
  await open(false);
  expect(screen.getByText("Selected").parentElement?.textContent).toContain("Combo win");
  push({ type: "lobby", lobby: lobby({ ruleset: "base", overrides: { "hand.limit": 9 } }) });
  expect(screen.getByText("Selected").parentElement?.textContent).toContain("Classic");
  expect(screen.getByText(/Hand limit: 9/)).toBeTruthy();
  expect(screen.getByText(/1 difference from Classic/)).toBeTruthy();
});

it("Start is disabled below 2 seats and works at 2 (#233)", async () => {
  await open(true, lobby({ seats: [{ seat: 0, name: "Ana" }] }));
  const start = screen.getByRole("button", { name: "Start game" }) as HTMLButtonElement;
  expect(start.disabled).toBe(true);
  push({ type: "lobby", lobby: lobby() });
  expect(start.disabled).toBe(false);
  fireEvent.click(start);
  expect(handle.send).toHaveBeenCalledWith({ type: "start" });
});

it("the rules panel goes away when the game starts (#233)", async () => {
  await open(true);
  expect(screen.getByText("Game rules")).toBeTruthy();
  push({ type: "lobby", lobby: lobby({ started: true }) });
  expect(screen.queryByText("Game rules")).toBeNull();
  expect(screen.queryByRole("button", { name: "Start game" })).toBeNull();
});
