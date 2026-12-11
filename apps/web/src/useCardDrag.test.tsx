// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LONG_PRESS_MS } from "./touch-drag";
import { useCardDrag } from "./useCardDrag";

let renders = 0;
const targets = new Set(["a", "b"]);

/** A hand card and two drop zones; counts how often the table (this component) renders. */
function Harness() {
  renders++;
  const { drag, bind } = useCardDrag(
    true,
    () => targets,
    () => {},
  );
  return (
    <div>
      <button type="button" data-testid="card" {...bind?.("c1")} />
      <div data-drop-id="a" />
      <div data-drop-id="b" />
      {drag && <div className="drag-ghost" data-hover={drag.hover ?? ""} />}
    </div>
  );
}

const zone = (c: HTMLElement, id: string) =>
  c.querySelector(`[data-drop-id="${id}"]`) as HTMLElement;
const mouse = (x: number, y: number) => ({
  pointerType: "mouse",
  button: 0,
  clientX: x,
  clientY: y,
});
const touch = (x: number, y: number) => ({
  pointerType: "touch",
  pointerId: 1,
  isPrimary: true,
  clientX: x,
  clientY: y,
});

beforeEach(() => {
  renders = 0;
  vi.stubGlobal("requestAnimationFrame", (f: () => void) => setTimeout(f, 0) as never);
  vi.stubGlobal("cancelAnimationFrame", (n: number) => clearTimeout(n));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("smooth dragging (#150)", () => {
  it("moving over one target renders once", () => {
    const { getByTestId, container } = render(<Harness />);
    const card = getByTestId("card");
    document.elementFromPoint = () => zone(container, "a");
    fireEvent.pointerDown(card, mouse(0, 0));
    fireEvent.pointerMove(card, mouse(20, 20)); // starts the drag: one render
    const started = renders;
    for (let i = 0; i < 50; i++) fireEvent.pointerMove(card, mouse(30 + i, 20));
    expect(renders).toBe(started);
  });

  it("the ghost follows by transform, not by re-render", async () => {
    vi.useFakeTimers();
    const { getByTestId, container } = render(<Harness />);
    const card = getByTestId("card");
    document.elementFromPoint = () => zone(container, "a");
    fireEvent.pointerDown(card, mouse(0, 0));
    fireEvent.pointerMove(card, mouse(20, 20));
    fireEvent.pointerMove(card, mouse(120, 90));
    act(() => vi.runAllTimers());
    const ghost = container.querySelector<HTMLElement>(".drag-ghost");
    expect(ghost?.style.transform).toContain("translate(100px, 70px)");
  });

  it("hover change updates the hovered target", () => {
    const { getByTestId, container } = render(<Harness />);
    const card = getByTestId("card");
    document.elementFromPoint = () => zone(container, "a");
    fireEvent.pointerDown(card, mouse(0, 0));
    fireEvent.pointerMove(card, mouse(20, 20));
    expect(container.querySelector(".drag-ghost")?.getAttribute("data-hover")).toBe("a");
    const before = renders;
    document.elementFromPoint = () => zone(container, "b");
    fireEvent.pointerMove(card, mouse(40, 20));
    expect(renders).toBe(before + 1);
    expect(container.querySelector(".drag-ghost")?.getAttribute("data-hover")).toBe("b");
  });

  describe("touch", () => {
    /** Counts every drop-zone measurement. */
    const spyRects = (container: HTMLElement) => {
      const spy = vi.fn(() => ({ left: 0, top: 0, right: 100, bottom: 100 }) as DOMRect);
      for (const el of container.querySelectorAll<HTMLElement>("[data-drop-id]"))
        el.getBoundingClientRect = spy;
      return spy;
    };
    const longPress = (card: HTMLElement) => {
      fireEvent.pointerDown(card, touch(50, 200));
      act(() => vi.advanceTimersByTime(LONG_PRESS_MS));
    };

    it("targets are measured once per drag", () => {
      vi.useFakeTimers();
      const { getByTestId, container } = render(<Harness />);
      const spy = spyRects(container);
      const card = getByTestId("card");
      longPress(card);
      for (let i = 0; i < 20; i++) fireEvent.pointerMove(card, touch(50 + i, 200));
      expect(spy).toHaveBeenCalledTimes(2); // the two zones, once
    });

    it("scroll during a drag re-measures", () => {
      vi.useFakeTimers();
      const { getByTestId, container } = render(<Harness />);
      const spy = spyRects(container);
      const card = getByTestId("card");
      longPress(card);
      fireEvent.pointerMove(card, touch(60, 200));
      expect(spy).toHaveBeenCalledTimes(2);
      fireEvent.scroll(window);
      fireEvent.pointerMove(card, touch(61, 200));
      fireEvent.pointerMove(card, touch(62, 200));
      expect(spy).toHaveBeenCalledTimes(4);
      fireEvent(window, new Event("resize"));
      fireEvent.pointerMove(card, touch(63, 200));
      expect(spy).toHaveBeenCalledTimes(6);
    });
  });
});

/** Like Harness, but the drop turns the hook off, as `Table` does when a prompt opens. */
function DropOffHarness({ onClick }: { onClick: () => void }) {
  const [on, setOn] = useState(true);
  const { bind } = useCardDrag(
    on,
    () => targets,
    () => setOn(false),
  );
  return (
    <div>
      <button type="button" data-testid="card" onClick={onClick} {...bind?.("c1")} />
      <div data-drop-id="a" />
    </div>
  );
}

describe("click after a drop (#156)", () => {
  it("§drag the click after a drop is swallowed even when disabled", () => {
    const onClick = vi.fn();
    const { getByTestId, container } = render(<DropOffHarness onClick={onClick} />);
    const card = getByTestId("card");
    document.elementFromPoint = () => zone(container, "a");
    fireEvent.pointerDown(card, mouse(0, 0));
    fireEvent.pointerMove(card, mouse(40, 40));
    fireEvent.pointerUp(card, mouse(40, 40));
    fireEvent.click(card);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("§drag a new press cannot start while disabled", () => {
    const onClick = vi.fn();
    const { getByTestId, container } = render(<DropOffHarness onClick={onClick} />);
    const card = getByTestId("card");
    document.elementFromPoint = () => zone(container, "a");
    fireEvent.pointerDown(card, mouse(0, 0));
    fireEvent.pointerMove(card, mouse(40, 40));
    fireEvent.pointerUp(card, mouse(40, 40));
    fireEvent.pointerDown(card, mouse(0, 0));
    fireEvent.pointerMove(card, mouse(40, 40));
    expect(container.querySelector(".drag-ghost")).toBeNull();
  });
});
