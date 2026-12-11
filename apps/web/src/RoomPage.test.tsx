// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { connect } = vi.hoisted(() => ({
  connect: vi.fn((_room: string, _name: string) => ({ send: vi.fn(), close: vi.fn() })),
}));
vi.mock("./connection", () => ({
  connect,
  getContent: async () => null,
  listRulesets: async () => [],
  savedToken: () => null,
}));

import { rememberName } from "./player-name";
import { RoomPage } from "./RoomPage";

beforeEach(() => {
  localStorage.clear();
  connect.mockClear();
});
afterEach(cleanup);

it("lobby opens without a name screen (#218)", () => {
  render(<RoomPage room="abc123" />);
  expect(screen.queryByText("Join the game")).toBeNull();
  expect(screen.getByText("Room abc123")).toBeTruthy();
  expect(connect).toHaveBeenCalledTimes(1);
});

it("remembered name is used (#218)", () => {
  rememberName("Ana");
  render(<RoomPage room="abc123" />);
  expect(connect.mock.calls[0]?.[1]).toBe("Ana");
});

it("with no remembered name it joins with none, so the room says Guest N (#218)", () => {
  render(<RoomPage room="abc123" />);
  expect(connect.mock.calls[0]?.[1]).toBe("");
});
