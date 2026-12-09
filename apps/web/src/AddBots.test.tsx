// @vitest-environment jsdom
import type { ClientMessage } from "@bull-city-blocks/room";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { AddBots } from "./AddBots";

afterEach(cleanup);

it("the lobby adds an adjustable bot at the chosen skill (5 by default), and greedy without one (#98)", () => {
  const sent: ClientMessage[] = [];
  const { container } = render(<AddBots disabled={false} send={(m) => sent.push(m)} />);
  const click = (text: string) =>
    fireEvent.click(
      [...container.querySelectorAll("button")].find((b) => b.textContent === text) as Element,
    );
  click("Add adjustable bot");
  fireEvent.change(container.querySelector("select") as Element, { target: { value: "8" } });
  click("Add adjustable bot");
  click("Add greedy bot");
  expect(sent).toEqual([
    { type: "addBot", bot: "adjustable", skill: 5 },
    { type: "addBot", bot: "adjustable", skill: 8 },
    { type: "addBot", bot: "greedy" },
  ]);
});
