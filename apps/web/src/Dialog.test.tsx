// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "./Dialog";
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
