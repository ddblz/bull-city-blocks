// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DISTRICT_COLORS } from "./district-colors";
import { baseGuide } from "./how-to-play";
import { Landing } from "./Landing";

vi.mock("./connection", () => ({ createRoom: vi.fn(async () => "newroom1") }));

beforeEach(() => {
  location.hash = "";
});
afterEach(cleanup);

const text = (c: HTMLElement) => c.textContent ?? "";
const click = (c: HTMLElement, label: string) =>
  fireEvent.click(
    [...c.querySelectorAll("button")].find((b) => b.textContent === label) as Element,
  );

it("Create a room goes to the new room (#131)", async () => {
  const { container } = render(<Landing />);
  click(container, "Create a room");
  await waitFor(() => expect(location.hash).toBe("#/room/newroom1"));
});

it("a bad code shows the error (#131)", () => {
  const { container } = render(<Landing />);
  fireEvent.change(container.querySelector("input") as Element, {
    target: { value: "not a room" },
  });
  click(container, "Join a room");
  expect(container.querySelector(".error")?.textContent).toMatch(/doesn't look like a room/);
  expect(location.hash).toBe("");
});

it("a valid link joins the room, and the field has a label (#131)", () => {
  const { container, getByLabelText } = render(<Landing />);
  fireEvent.change(getByLabelText("Paste a room link or code"), {
    target: { value: "https://play.example.app/#/room/abc123" },
  });
  click(container, "Join a room");
  expect(location.hash).toBe("#/room/abc123");
});

it("the steps show the ruleset numbers (#131)", () => {
  const g = baseGuide();
  const { container } = render(<Landing />);
  const steps = text(container.querySelector(".steps") as HTMLElement);
  expect(steps).toContain(`Draw ${g.draw} cards`);
  expect(steps).toContain(`up to ${g.plays} plays`);
  expect(steps).toContain(`Finish ${g.districtsToWin} districts`);
  expect(text(container.querySelector(".ways") as HTMLElement)).toContain(
    `${g.players.min} to ${g.players.max} players`,
  );
});

it("the sample table uses the content's districts, sizes and colours (#131)", () => {
  const g = baseGuide();
  const { container } = render(<Landing />);
  const hayti = container.querySelector('[data-district="hayti"]') as HTMLElement;
  const size = g.districts.find((d) => d.id === "hayti")?.setSize;
  expect(text(hayti)).toContain(`Hayti2 of ${size}`);
  expect((hayti.firstElementChild as HTMLElement).style.background).not.toBe("");
  const trinity = container.querySelector('[data-district="trinity-park"]') as HTMLElement;
  expect(text(trinity)).toContain("FULL");
  expect(Object.keys(DISTRICT_COLORS)).toContain("trinity-park");
});

it("keeps the How to play link", () => {
  const { container } = render(<Landing />);
  expect(container.querySelector('a[href="#/how-to-play"]')).not.toBeNull();
});
