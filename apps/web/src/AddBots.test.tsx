// @vitest-environment jsdom
import type { ClientMessage } from "@bull-city-blocks/room";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AddBots } from "./AddBots";

afterEach(cleanup);

describe("lobby add-bot control (#98)", () => {
  const setup = (disabled = false) => {
    const sent: ClientMessage[] = [];
    const view = render(<AddBots disabled={disabled} send={(m) => sent.push(m)} />);
    const button = (text: string) =>
      [...view.container.querySelectorAll("button")].find(
        (b) => b.textContent === text,
      ) as HTMLButtonElement;
    return { sent, button, ...view };
  };

  it("adds an adjustable bot at the chosen skill, 5 by default", () => {
    const { sent, button, container } = setup();
    fireEvent.click(button("Add adjustable bot"));
    fireEvent.change(container.querySelector("select") as HTMLSelectElement, {
      target: { value: "8" },
    });
    fireEvent.click(button("Add adjustable bot"));
    expect(sent).toEqual([
      { type: "addBot", bot: "adjustable", skill: 5 },
      { type: "addBot", bot: "adjustable", skill: 8 },
    ]);
  });

  it("still adds greedy and random bots without a skill, and disables all when the room is full", () => {
    const { sent, button } = setup();
    fireEvent.click(button("Add greedy bot"));
    fireEvent.click(button("Add random bot"));
    expect(sent).toEqual([
      { type: "addBot", bot: "greedy" },
      { type: "addBot", bot: "random" },
    ]);
    cleanup();
    const full = setup(true);
    expect([...full.container.querySelectorAll("button")].every((b) => b.disabled)).toBe(true);
  });
});
