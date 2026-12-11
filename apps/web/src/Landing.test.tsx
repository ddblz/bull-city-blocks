// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { artUrl } from "./card-art";
import { baseGuide, defaultGuide } from "./how-to-play";
import { Landing, Sticker } from "./Landing";
import { HERO_CARDS, landingCard, landingPicture } from "./landing-art";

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
  const g = defaultGuide();
  const { container } = render(<Landing />);
  const steps = text(container.querySelector(".steps") as HTMLElement);
  expect(steps).toContain(`Tap the draw pile to draw ${g.draw} cards`);
  expect(steps).toContain(`up to ${g.plays} plays`);
  expect(steps).toContain("Reach the total");
  expect(text(container.querySelector(".ways") as HTMLElement)).toContain(
    `${g.players.min} to ${g.players.max} players`,
  );
});

it("hero renders card art from the art registry (#183)", () => {
  const { container } = render(<Landing />);
  const srcs = [...container.querySelectorAll(".hero-hand img")].map((i) => i.getAttribute("src"));
  expect(srcs.length).toBeGreaterThanOrEqual(5);
  for (const id of HERO_CARDS.slice(0, 2)) expect(srcs).toContain(artUrl(id));
});

it("district strip lists all 14 districts (#183)", () => {
  const g = defaultGuide();
  const { container } = render(<Landing />);
  const tiles = [...container.querySelectorAll(".district-strip li")];
  expect(tiles).toHaveLength(14);
  for (const d of g.districts) {
    const li = container.querySelector(`.district-strip [data-district="${d.id}"]`);
    expect(li?.textContent).toBe(d.name);
    expect(li?.querySelector("img")?.getAttribute("src")).toBe(artUrl(d.id));
  }
  expect(text(container.querySelector(".strip-names") as HTMLElement)).toContain("Hayti");
});

it("decorative art is aria-hidden (#183)", () => {
  const { container } = render(<Landing />);
  expect(container.querySelector(".hero-hand")?.getAttribute("aria-hidden")).toBe("true");
  expect(container.querySelector(".district-strip")?.getAttribute("aria-hidden")).toBe("true");
  for (const img of container.querySelectorAll("img.sticker"))
    expect(img.getAttribute("alt")).toBe("");
  expect(container.querySelectorAll("img.sticker").length).toBe(7);
});

it("a card with no art file falls back without breaking the page (#183)", () => {
  expect(landingCard("no-such-card")).toBeUndefined();
  expect(landingPicture("no-such-card")).toBeUndefined();
  const { container } = render(<Sticker id="no-such-card" tilt={0} />);
  expect(container.querySelector("img")).toBeNull();
});

it("keeps the How to play link", () => {
  const { container } = render(<Landing />);
  expect(container.querySelector('a[href="#/how-to-play"]')).not.toBeNull();
});

it("combo-win pitch: the win rule is the total, not 3 districts (#251)", () => {
  const { container } = render(<Landing />);
  const t = text(container);
  expect(t).toContain("reach the total of districts and builds before anyone else");
  expect(text(container.querySelector(".steps") as HTMLElement)).toContain(defaultGuide().victory);
  expect(t).not.toMatch(/finish 3 (complete )?districts/i);
  expect(t).not.toContain("3 different complete districts");
});

it("classic pitch: Classic still says 3 complete districts (#251)", () => {
  const g = baseGuide();
  const { container } = render(<Landing guide={g} />);
  const t = text(container);
  expect(t).toContain("finish 3 complete districts before anyone else");
  expect(text(container.querySelector(".steps") as HTMLElement)).toContain("Finish 3 districts");
  expect(t).toContain(g.victory);
});
