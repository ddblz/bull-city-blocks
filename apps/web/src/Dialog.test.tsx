// @vitest-environment jsdom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "./Dialog";
import css from "./dialog.css?raw";
import { stubBrowser } from "./test-dom";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("#220 Dialog focus return", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it.each([
    [false, "after a pointer click"],
    [true, "after the keyboard"],
  ])("asks for a ring only if the opener had one: %s (%s)", (ring) => {
    stubBrowser();
    const host = document.createElement("div");
    document.body.append(host);
    const opener = document.createElement("button");
    host.append(opener);
    const focus = vi.spyOn(opener, "focus");
    const realMatches = opener.matches.bind(opener);
    opener.matches = ((q: string) =>
      q === ":focus-visible" ? ring : realMatches(q)) as typeof opener.matches;
    opener.focus();
    focus.mockClear();
    const mount = document.createElement("div");
    host.append(mount);
    const root = createRoot(mount);
    act(() => root.render(<Dialog label="x">hi</Dialog>));
    act(() => root.unmount());
    expect(focus).toHaveBeenCalledWith({ focusVisible: ring });
  });
});

describe("#238 Dialog close X", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  const mount = (ui: React.ReactElement) => {
    stubBrowser();
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    act(() => root.render(ui));
    return { host, root };
  };
  it("renders an X with aria-label Close when onClose is given", () => {
    const onClose = vi.fn();
    const { host } = mount(
      <Dialog label="x" onClose={onClose}>
        hi
      </Dialog>,
    );
    const x = host.querySelector<HTMLButtonElement>("button.sheet__x");
    expect(x?.getAttribute("aria-label")).toBe("Close");
    act(() => x?.click());
    expect(onClose).toHaveBeenCalledOnce();
  });
  it("no X without onClose", () => {
    const { host } = mount(<Dialog label="x">hi</Dialog>);
    expect(host.querySelector(".sheet__x")).toBeNull();
  });
  it("a must-answer box gets a Minimize X, never a Close", () => {
    const onMinimize = vi.fn();
    const { host } = mount(
      <Dialog label="x" onMinimize={onMinimize}>
        hi
      </Dialog>,
    );
    const x = host.querySelector<HTMLButtonElement>("button.sheet__x");
    expect(x?.getAttribute("aria-label")).toBe("Minimize");
    act(() => x?.click());
    expect(onMinimize).toHaveBeenCalledOnce();
  });
  it("Escape calls onClose", () => {
    const onClose = vi.fn();
    const { host } = mount(
      <Dialog label="x" onClose={onClose}>
        hi
      </Dialog>,
    );
    const d = host.querySelector("dialog") as HTMLElement;
    act(() => {
      d.dispatchEvent(new Event("cancel", { cancelable: true, bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledOnce();
  });
  it("focus returns to opener", () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const { root } = mount(<Dialog label="x">hi</Dialog>);
    act(() => root.unmount());
    expect(document.activeElement).toBe(opener);
  });
  it("renders the header outside the scrolling body", () => {
    const { host } = mount(
      <Dialog label="x" onClose={() => {}}>
        hi
      </Dialog>,
    );
    const body = host.querySelector(".sheet__body");
    expect(body?.contains(host.querySelector(".sheet__x"))).toBe(false);
  });
  it("CSS: the sheet clips, the body scrolls, the X is 44px", () => {
    expect(css).toMatch(/dialog\.sheet\[open\] \{[^}]*overflow: hidden/);
    expect(css).toMatch(/\.sheet__body \{[^}]*overflow-y: auto/);
    expect(css).toMatch(/\.sheet__x \{[^}]*min-width: 44px;[^}]*min-height: 44px/);
  });
});
