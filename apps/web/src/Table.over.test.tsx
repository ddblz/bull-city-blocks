// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { buildsView } from "./__fixtures__/builds-view";
import { Table } from "./Table";
import { stubBrowser } from "./test-dom";

afterEach(cleanup);
beforeEach(() => stubBrowser(false));

it("game over is not the locked live table (#278)", () => {
  const state = {
    status: "open",
    seat: 0,
    token: "t",
    host: true,
    lobby: {
      seats: [0, 1].map((seat) => ({ seat, name: `P${seat + 1}`, player: `p${seat + 1}` })),
      host: 0,
      ruleset: "base",
      overrides: {},
      clock: false,
      started: true,
    },
    game: null,
    log: [],
    recap: [],
    cards: {},
    over: { winner: 0, seed: "s", moves: [] },
    error: null,
  };
  const view = buildsView();
  const { container } = render(
    <Table
      state={
        {
          ...state,
          game: { type: "state", view, legal: [], entries: [], awaiting: null, clockSeconds: null },
        } as never
      }
      send={() => {}}
      room="R"
      link=""
      changes={[]}
    />,
  );
  expect(container.querySelector(".game-over")).toBeTruthy();
  expect(container.querySelector(".table")).toBeNull();
  expect(container.querySelector(".winner-banner")).toBeTruthy();
  expect(container.querySelector(".builds-map")).toBeTruthy();
});
